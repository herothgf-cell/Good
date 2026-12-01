import test from 'node:test';
import assert from 'node:assert/strict';
import {decide,fingerprint,progress,GameCloud,SAVE_KEY,MARK_KEY,BACKUP_KEY} from '../dist/src/game-sync.js';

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
