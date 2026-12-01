// Phase 1-B: keeps the MazeMath save (a localStorage value the game owns) in step with the family's
// cloud copy. The game itself is unchanged and every failure here must leave it playable (fail-open).
import {AuthClient,validateConfig,type Config,type StoragePort} from './auth.ts';

export const GAME='mazemath';
export const SAVE_KEY='mazemath.instant.v1';
export const MARK_KEY='mazemath.cloud.v1';
export const BACKUP_KEY='mazemath.instant.cloud-backup';
export interface Mark {familyId:string;revision:number;hash:string}
export interface Remote {save:unknown;revision:number}
export type Decision={type:'none'}|{type:'push';expected:number;backupRemote:boolean}|{type:'pull';backupLocal:boolean};
export type SyncStatus='skipped'|'unchanged'|'pushed'|'pulled'|'conflict';
/** The subset of AuthClient this module needs; lets tests supply a fake server. */
export interface CloudPort {validSession():Promise<{user:{id:string}}>;api(path:string,body?:unknown):Promise<any>}

export function fingerprint(text:string):string {
  let h=0x811c9dc5;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}
  return (h>>>0).toString(16)+':'+text.length;
}
function parseSave(text:string|null):Record<string,any>|null {
  if(typeof text!=='string'||text.length>300000)return null;
  try{const raw=JSON.parse(text);return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:null;}catch{return null;}
}
/** Completed chapters, then XP, then achieved flags. Null when the text is not a usable save. */
export function progress(text:string|null):[number,number,number]|null {
  const raw=parseSave(text);if(!raw)return null;
  const done=Array.isArray(raw.completedChapters)?new Set(raw.completedChapters).size:0;
  const xp=Number.isFinite(raw.xp)?Number(raw.xp):Number.isFinite(raw.campaignXp)?Number(raw.campaignXp):0;
  let flags=0;if(raw.states&&typeof raw.states==='object')for(const st of Object.values(raw.states as Record<string,any>))if(Array.isArray(st?.flags))flags+=st.flags.length;
  return [done,xp,flags];
}
function ahead(a:[number,number,number],b:[number,number,number]):boolean {
  for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]!>b[i]!;}return false;
}
export function decide(local:string|null,rawMark:Mark|null,remote:Remote|null,familyId:string):Decision {
  const mine=progress(local);const mark=rawMark&&rawMark.familyId===familyId?rawMark:null;
  if(!remote)return mine?{type:'push',expected:0,backupRemote:false}:{type:'none'};
  if(local===null)return {type:'pull',backupLocal:false};
  if(mark){
    const localChanged=fingerprint(local)!==mark.hash,remoteChanged=remote.revision!==mark.revision;
    if(!localChanged)return remoteChanged?{type:'pull',backupLocal:false}:{type:'none'};
    if(!remoteChanged)return mine?{type:'push',expected:remote.revision,backupRemote:false}:{type:'none'};
  }
  // Both sides moved, or this device was never linked: keep the further adventure, back up the other.
  if(!mine)return {type:'pull',backupLocal:true};
  const theirs=progress(JSON.stringify(remote.save));
  return theirs&&ahead(theirs,mine)?{type:'pull',backupLocal:true}:{type:'push',expected:remote.revision,backupRemote:true};
}

export class GameCloud {
  private family:string|null|undefined;private stopped=false;
  constructor(private cloud:CloudPort,private storage:StoragePort){}
  private mark():Mark|null {
    try{const m=JSON.parse(this.storage.getItem(MARK_KEY)??'null');return m&&typeof m.familyId==='string'&&Number.isSafeInteger(m.revision)&&typeof m.hash==='string'?m:null;}catch{return null;}
  }
  /** Only a child-role member syncs, so a guardian trying the game never overwrites the child's adventure. */
  private async childFamily():Promise<string|null> {
    if(this.family!==undefined)return this.family;
    const session=await this.cloud.validSession();
    const rows=await this.cloud.api(`/rest/v1/family_members?user_id=eq.${encodeURIComponent(session.user.id)}&select=family_id,role`);
    const family:string|null=rows?.[0]?.role==='child'&&typeof rows[0].family_id==='string'?rows[0].family_id:null;
    this.family=family;return family;
  }
  private async put(familyId:string,expected:number,text:string):Promise<SyncStatus> {
    const save=parseSave(text);if(!save)return 'skipped';
    const result=await this.cloud.api('/rest/v1/rpc/game_save_put',{p_game:GAME,p_expected_revision:expected,p_save:save});
    if(result?.conflict||!Number.isSafeInteger(result?.revision))return 'conflict';
    this.storage.setItem(MARK_KEY,JSON.stringify({familyId,revision:result.revision,hash:fingerprint(text)} satisfies Mark));
    return 'pushed';
  }
  /** Reconcile once, before the game starts. Never throws. */
  async sync():Promise<SyncStatus> {
    try{
      const familyId=await this.childFamily();if(!familyId)return 'skipped';
      const row=await this.cloud.api('/rest/v1/rpc/game_save_get',{p_game:GAME});
      const remote:Remote|null=row&&Number.isSafeInteger(row.revision)&&row.save&&typeof row.save==='object'?{save:row.save,revision:row.revision}:null;
      const local=this.storage.getItem(SAVE_KEY);const decision=decide(local,this.mark(),remote,familyId);
      if(decision.type==='none')return 'unchanged';
      if(decision.type==='pull'){
        const text=JSON.stringify(remote!.save);
        if(decision.backupLocal&&local!==null)this.storage.setItem(BACKUP_KEY,local);
        this.storage.setItem(SAVE_KEY,text);
        this.storage.setItem(MARK_KEY,JSON.stringify({familyId,revision:remote!.revision,hash:fingerprint(text)} satisfies Mark));
        return 'pulled';
      }
      if(decision.backupRemote&&remote)this.storage.setItem(BACKUP_KEY,JSON.stringify(remote.save));
      return await this.put(familyId,decision.expected,local!);
    }catch{return 'skipped';}
  }
  /** Upload during play. Requires a mark from a reconciled launch, and stops at the first conflict. */
  async pushIfChanged():Promise<SyncStatus> {
    if(this.stopped)return 'conflict';
    try{
      const mark=this.mark();if(!mark)return 'skipped';
      const familyId=await this.childFamily();if(!familyId||familyId!==mark.familyId)return 'skipped';
      const local=this.storage.getItem(SAVE_KEY);if(local===null)return 'skipped';
      if(fingerprint(local)===mark.hash)return 'unchanged';
      const status=await this.put(familyId,mark.revision,local);
      if(status==='conflict')this.stopped=true;
      return status;
    }catch{return 'skipped';}
  }
}

function connect(win:Window):GameCloud|null {
  try{
    const config=(win as any).PRAISE_CONFIG as Config|undefined;
    if(!config||!validateConfig(config))return null;
    return new GameCloud(new AuthClient(config,win.localStorage),win.localStorage);
  }catch{return null;}
}
/** Launcher entry: reconcile for at most `limit` ms, then always continue to the game. */
export async function launch(win:Window,limit=4000):Promise<void> {
  const cloud=connect(win);
  if(cloud)await Promise.race([cloud.sync(),new Promise(resolve=>win.setTimeout(resolve,limit))]);
  win.location.replace('play.html'+win.location.search+win.location.hash);
}
/** Game page entry: upload changed progress periodically and when the page is left. */
export function watch(win:Window,every=15000):void {
  const cloud=connect(win);if(!cloud)return;
  let busy=false;const run=()=>{if(busy)return;busy=true;void cloud.pushIfChanged().finally(()=>{busy=false;});};
  win.setInterval(run,every);
  win.document.addEventListener('visibilitychange',()=>{if(win.document.visibilityState==='hidden')run();});
  win.addEventListener('pagehide',run);
}
