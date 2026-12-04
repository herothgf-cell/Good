import test from 'node:test';
import assert from 'node:assert/strict';
import {decide,fingerprint,progress,completed,noticeText,GameCloud,SAVE_KEY,MARK_KEY,BACKUP_KEY,STARS_KEY} from '../dist/src/game-sync.js';

const FAMILY='a0000000-0000-4000-8000-000000000001';
const save=(done,xp,flags=0)=>JSON.stringify({v:3,seed:1,chapter:'c1',xp,completedChapters:Array.from({length:done},(_,i)=>'c'+i),states:{c1:{flags:Array(flags).fill('f')}}});
const mark=(text,revision,familyId=FAMILY)=>({familyId,revision,hash:fingerprint(text)});
const remote=(text,revision)=>({save:JSON.parse(text),revision});

test('progress orders saves by completed chapters, then xp, then flags; invalid text has none',()=>{
  assert.deepEqual(progress(save(2,30,4)),[2,30,4]);
  assert.equal(progress('not json'),null);assert.equal(progress('[1]'),null);assert.equal(progress(null),null);
});

test('decide covers every reconciliation case',()=>{
  const a=save(1,10),b=save(2,5),c=save(1,12);
  assert.deepEqual(decide(null,null,null,FAMILY),{type:'none'});
  assert.deepEqual(decide(a,null,null,FAMILY),{type:'push',expected:0,backupRemote:false},'first upload of existing device progress');
  assert.deepEqual(decide(null,null,remote(b,3),FAMILY),{type:'pull',backupLocal:false},'new device receives cloud progress');
  assert.deepEqual(decide(a,mark(a,3),remote(a,3),FAMILY),{type:'none'},'nothing changed');
  assert.deepEqual(decide(a,mark(a,3),remote(b,4),FAMILY),{type:'pull',backupLocal:false},'only cloud changed');
  assert.deepEqual(decide(c,mark(a,3),remote(a,3),FAMILY),{type:'push',expected:3,backupRemote:false},'only device changed');
  assert.deepEqual(decide(c,mark(a,3),remote(b,4),FAMILY),{type:'pull',backupLocal:true},'both changed: further cloud wins, device kept as backup');
  assert.deepEqual(decide(b,mark(a,3),remote(c,4),FAMILY),{type:'push',expected:4,backupRemote:true},'both changed: further device wins, cloud kept as backup');
  assert.deepEqual(decide(a,null,remote(b,2),FAMILY),{type:'pull',backupLocal:true},'first link with both present');
  assert.deepEqual(decide(a,null,remote(a,2),FAMILY),{type:'push',expected:2,backupRemote:true},'tie keeps the device save');
  assert.deepEqual(decide(a,mark(a,2,'other-family'),remote(b,2),FAMILY),{type:'pull',backupLocal:true},'a mark from another family is ignored');
  assert.deepEqual(decide('broken',null,remote(b,2),FAMILY),{type:'pull',backupLocal:true},'unreadable device save never overwrites the cloud');
  assert.deepEqual(decide('broken',null,null,FAMILY),{type:'none'},'unreadable device save is never uploaded');
});

function memory(initial={}){const m=new Map(Object.entries(initial));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>void m.set(k,String(v)),removeItem:k=>void m.delete(k),m};}
function fakeAuth({role='child',row=null,fail=false,noSession=false}={}){
  const server={row,puts:0,gets:0};
  return {server,async validSession(){if(noSession)throw new Error('AUTH');return {user:{id:'u1'}};},
    async api(path,body){
      if(fail)throw new Error('network');
      if(path.includes('family_members'))return role?[{family_id:FAMILY,role}]:[];
      if(path.endsWith('/rpc/game_save_get')){server.gets++;return server.row?structuredClone(server.row):null;}
      if(path.endsWith('/rpc/game_save_put')){server.puts++;if(role!=='child')throw new Error('forbidden');const current=server.row?.revision??0;
        if(body.p_expected_revision!==current)return {conflict:true,revision:current};
        server.row={save:structuredClone(body.p_save),revision:current+1};return {revision:current+1};}
      throw new Error('unexpected '+path);
    }};
}

test('child device uploads existing progress once, then a second device receives it',async()=>{
  const a=save(3,40);const auth=fakeAuth();const first=memory({[SAVE_KEY]:a});
  assert.equal(await new GameCloud(auth,first).sync(),'pushed');
  assert.equal(auth.server.row.revision,1);assert.equal(first.getItem(SAVE_KEY),a,'device save untouched by an upload');
  assert.equal(await new GameCloud(auth,first).sync(),'unchanged');assert.equal(auth.server.puts,1);
  const second=memory();assert.equal(await new GameCloud(auth,second).sync(),'pulled');
  assert.deepEqual(JSON.parse(second.getItem(SAVE_KEY)),JSON.parse(a));
  assert.equal(JSON.parse(second.getItem(MARK_KEY)).revision,1);
});

test('conflict keeps the losing save as a backup on the device',async()=>{
  const less=save(1,5),more=save(4,90);
  const auth=fakeAuth({row:remote(more,7)});const device=memory({[SAVE_KEY]:less});
  assert.equal(await new GameCloud(auth,device).sync(),'pulled');
  assert.deepEqual(JSON.parse(device.getItem(SAVE_KEY)),JSON.parse(more));assert.equal(device.getItem(BACKUP_KEY),less);
  const auth2=fakeAuth({row:remote(less,7)});const device2=memory({[SAVE_KEY]:more});
  assert.equal(await new GameCloud(auth2,device2).sync(),'pushed');
  assert.deepEqual(auth2.server.row.save,JSON.parse(more));assert.deepEqual(JSON.parse(device2.getItem(BACKUP_KEY)),JSON.parse(less));
});

test('guardian, giver, no family, no session and network failure never read or write game saves',async()=>{
  const a=save(2,20);
  for(const options of [{role:'admin'},{role:'giver'},{role:null},{noSession:true},{fail:true}]){
    const auth=fakeAuth({...options,row:remote(save(9,99),5)});const device=memory({[SAVE_KEY]:a});const cloud=new GameCloud(auth,device);
    assert.equal(await cloud.sync(),'skipped');assert.equal(await cloud.pushIfChanged(),'skipped');
    assert.equal(device.getItem(SAVE_KEY),a);assert.equal(device.getItem(MARK_KEY),null);assert.equal(auth.server.puts,0);assert.equal(auth.server.gets,0);
  }
});

test('play-time upload happens only after a reconciled launch, only on change, and stops on conflict',async()=>{
  const a=save(1,1),b=save(1,2),c=save(1,3);
  const auth=fakeAuth();const device=memory({[SAVE_KEY]:a});const cloud=new GameCloud(auth,device);
  assert.equal(await cloud.pushIfChanged(),'skipped','no upload before the launcher reconciled this device');
  await cloud.sync();assert.equal(await cloud.pushIfChanged(),'unchanged');
  device.setItem(SAVE_KEY,b);assert.equal(await cloud.pushIfChanged(),'pushed');assert.deepEqual(auth.server.row.save,JSON.parse(b));assert.equal(auth.server.row.revision,2);
  auth.server.row={save:JSON.parse(save(5,5)),revision:3}; // another device uploaded meanwhile
  device.setItem(SAVE_KEY,c);assert.equal(await cloud.pushIfChanged(),'conflict');
  assert.equal(auth.server.row.revision,3,'stale device did not overwrite');
  const puts=auth.server.puts;assert.equal(await cloud.pushIfChanged(),'conflict');assert.equal(auth.server.puts,puts,'no further uploads until the next launch');
  device.setItem(SAVE_KEY,'broken');assert.equal(await new GameCloud(fakeAuth(),device).pushIfChanged(),'skipped');
});

// ---- Phase 1-C: chapter-clear events ----
const chapters=(...n)=>JSON.stringify({v:3,seed:1,xp:0,completedChapters:n.map(i=>`chapter-${String(i).padStart(2,'0')}`),states:{}});
function starServer({role='child',answer=()=>({status:'paid',stars:2})}={}){
  const sent=[];let down=false;
  return {sent,set down(v){down=v;},async validSession(){return {user:{id:'u1'}};},
    async api(path,body){
      if(path.includes('family_members'))return role?[{family_id:FAMILY,role}]:[];
      if(path==='/functions/v1/family-action'){if(down)throw new Error('network');sent.push(body);return {state:{},revision:1,result:{message:'',earn:answer(body.action.chapterId)}};}
      throw new Error('unexpected '+path);
    }};
}
let n=0;const ids=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;

test('completed lists only real chapter ids from a readable save',()=>{
  assert.deepEqual(completed(chapters(1,3)),['chapter-01','chapter-03']);
  assert.deepEqual(completed(JSON.stringify({completedChapters:['chapter-01','chapter-01','x',5,null]})),['chapter-01']);
  assert.deepEqual(completed('broken'),[]);assert.deepEqual(completed(null),[]);
});

test('first run on a device marks earlier chapters as seen without sending them; later clears are sent once',async()=>{
  const server=starServer();const device=memory({[SAVE_KEY]:chapters(1,2,3)});let time=0;
  const cloud=new GameCloud(server,device,ids,()=>time);
  assert.deepEqual(await cloud.reportChapters(completed(device.getItem(SAVE_KEY))),[]);
  assert.equal(server.sent.length,0,'chapters finished before the star link never earn stars');
  assert.deepEqual(JSON.parse(device.getItem(STARS_KEY)),{familyId:FAMILY,seen:['chapter-01','chapter-02','chapter-03']});
  device.setItem(SAVE_KEY,chapters(1,2,3,4));
  assert.deepEqual(await cloud.reportChapters([]),[{status:'paid',stars:2}]);
  assert.equal(server.sent.length,1);
  assert.deepEqual(server.sent[0].action,{type:'game/chapter-clear',chapterId:'chapter-04'},'the event carries no star count');
  assert.equal(server.sent[0].familyId,FAMILY);assert.match(server.sent[0].requestId,/^[0-9a-f-]{36}$/);
  assert.deepEqual(await cloud.reportChapters([]),[]);assert.equal(server.sent.length,1);
  // A new page load (new GameCloud) on the same device does not resend either.
  assert.deepEqual(await new GameCloud(server,device,ids,()=>time).reportChapters(completed(device.getItem(SAVE_KEY))),[]);
  assert.equal(server.sent.length,1);
});

test('a chapter cleared right after the page opened is still new, even on a first run',async()=>{
  const server=starServer();const device=memory({[SAVE_KEY]:chapters(1)});
  const baseline=completed(device.getItem(SAVE_KEY));
  device.setItem(SAVE_KEY,chapters(1,2)); // cleared before the first report could run
  assert.deepEqual(await new GameCloud(server,device,ids).reportChapters(baseline),[{status:'paid',stars:2}]);
  assert.deepEqual(server.sent.map(s=>s.action.chapterId),['chapter-02']);
});

test('only paid and pending answers become notices; "none" stays silent',async()=>{
  const server=starServer({answer:id=>id==='chapter-02'?{status:'pending',stars:2}:id==='chapter-03'?{status:'none',stars:0}:{status:'paid',stars:1}});
  const device=memory({[SAVE_KEY]:chapters()});const cloud=new GameCloud(server,device,ids);
  await cloud.reportChapters([]);device.setItem(SAVE_KEY,chapters(1,2,3));
  const notices=await cloud.reportChapters([]);
  assert.deepEqual(notices,[{status:'paid',stars:1},{status:'pending',stars:2}]);
  assert.equal(noticeText(notices[0]),'⭐ 별 1개를 받았어요!');assert.ok(noticeText(notices[1]).includes('보호자'));
  assert.equal(JSON.parse(device.getItem(STARS_KEY)).seen.length,3);
});

test('a failed send is kept for later, retried after a pause, and given up after three failures per page',async()=>{
  const server=starServer();const device=memory({[SAVE_KEY]:chapters()});let time=0;
  const cloud=new GameCloud(server,device,ids,()=>time);
  await cloud.reportChapters([]);device.setItem(SAVE_KEY,chapters(1,2));
  server.down=true;
  assert.deepEqual(await cloud.reportChapters([]),[]);
  assert.deepEqual(JSON.parse(device.getItem(STARS_KEY)).seen,[],'nothing is marked as sent');
  server.down=false;
  assert.deepEqual(await cloud.reportChapters([]),[],'paused for a minute after a failure');assert.equal(server.sent.length,0);
  time=60001;
  assert.equal((await cloud.reportChapters([])).length,2);assert.equal(server.sent.length,2);
  // Edge function not redeployed yet: every send is refused. The game must not keep hammering.
  const refused=starServer();refused.down=true;const d2=memory({[SAVE_KEY]:chapters(),[STARS_KEY]:JSON.stringify({familyId:FAMILY,seen:[]})});
  const c2=new GameCloud(refused,d2,ids,()=>time);d2.setItem(SAVE_KEY,chapters(1));
  for(let i=0;i<3;i++){await c2.reportChapters([]);time+=60001;}
  refused.down=false;assert.deepEqual(await c2.reportChapters([]),[]);assert.equal(refused.sent.length,0);
  assert.equal((await new GameCloud(refused,d2,ids,()=>time).reportChapters(['chapter-01'])).length,1,'the next launch tries again and the earlier baseline is not re-applied');
});

test('guardians and unlinked devices send no game events',async()=>{
  for(const role of ['admin','giver',null]){
    const server=starServer({role});const device=memory({[SAVE_KEY]:chapters(1)});
    assert.deepEqual(await new GameCloud(server,device,ids).reportChapters([]),[]);
    assert.equal(server.sent.length,0);assert.equal(device.getItem(STARS_KEY),null);
  }
});

test('a star record from another family is not trusted',async()=>{
  const server=starServer();const device=memory({[SAVE_KEY]:chapters(1,2),[STARS_KEY]:JSON.stringify({familyId:'other',seen:[]})});
  assert.deepEqual(await new GameCloud(server,device,ids).reportChapters(['chapter-01','chapter-02']),[]);
  assert.equal(server.sent.length,0);assert.equal(JSON.parse(device.getItem(STARS_KEY)).familyId,FAMILY);
});

test('a brand-new child device with an empty cloud uploads its very first play without reopening the game',async()=>{
  const auth=fakeAuth();const device=memory();const cloud=new GameCloud(auth,device);
  assert.equal(await cloud.sync(),'unchanged');
  assert.deepEqual(JSON.parse(device.getItem(MARK_KEY)),{familyId:FAMILY,revision:0,hash:'none'},'linked before any save exists');
  assert.equal(await cloud.pushIfChanged(),'skipped','nothing to upload until the game saves');
  const first=save(2,20);device.setItem(SAVE_KEY,first);
  assert.equal(await cloud.pushIfChanged(),'pushed');
  assert.deepEqual(auth.server.row,{save:JSON.parse(first),revision:1});
  assert.equal(await cloud.pushIfChanged(),'unchanged');
  // If another device filled the cloud first, the stale link never overwrites it.
  const other=fakeAuth({row:remote(save(5,50),3)});const fresh=memory();const late=new GameCloud(other,fresh);
  fresh.setItem(MARK_KEY,JSON.stringify({familyId:FAMILY,revision:0,hash:'none'}));fresh.setItem(SAVE_KEY,save(1,1));
  assert.equal(await late.pushIfChanged(),'conflict');assert.equal(other.server.row.revision,3);
  // Guardians and an unreadable device save still never link or upload.
  for(const [options,initial] of [[{role:'admin'},{}],[{},{[SAVE_KEY]:'broken'}]]){
    const a=fakeAuth(options);const d=memory(initial);await new GameCloud(a,d).sync();
    assert.equal(d.getItem(MARK_KEY),null);assert.equal(a.server.puts,0);
  }
});
