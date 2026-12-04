// 모모의 블록 섬: 퀘스트 별은 서버만 정한다. 게임의 퀘스트·타자 단계와 서버 목록이 같은지도 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,applyAction,ISLAND_QUESTS,ISLAND_QUESTS_PER_DAY,pendingGameAwards,gameAwardTitle,AUTO_SENDER} from '../dist/supabase/functions/_shared/domain.js';
import {QUESTS} from '../games/island/js/quests.js';
import {LESSONS} from '../games/island/js/hangul.js';

const now='2026-12-05T03:00:00.000Z';
let n=0;
const ctx=(role,time=now)=>({actor:{id:role,name:role==='child'?'연준이':'아빠',role},now:time,newId:()=>`id-${++n}`,random:()=>.5});
const act=(s,action,role='child',time=now)=>applyAction(s,action,ctx(role,time));
const start=(earn={})=>{const s=emptyState();return act(s,{type:'earn/save-settings',settings:{gameMenu:true,chapterStars:1,gameMode:'instant',learningMode:'confirm',dailyCap:5,...earn},version:0},'admin').state;};
const clear=(s,questId,time=now)=>act(s,{type:'game/quest-clear',questId},'child',time);
const code=(fn,expected)=>assert.throws(fn,e=>e.code===expected);

test('the server list is the quests and typing stages of the published game',()=>{
  const game=Object.fromEntries([...QUESTS.map(q=>[q.id,q.title]),...LESSONS.map(l=>[`island-${l.id}`,`타자 공방 · ${l.title}`])]);
  assert.deepEqual(ISLAND_QUESTS,game);
});
test('nothing is paid until a guardian sets game stars',()=>{
  const r=clear(emptyState(),'island-q01');
  assert.deepEqual(r.result.earn,{status:'none',stars:0});assert.equal(r.state.balance,0);
});
test('a quest pays once, as a praise letter, and a resend changes nothing',()=>{
  const a=clear(start(),'island-q01');
  assert.deepEqual(a.result.earn,{status:'paid',stars:1});assert.equal(a.state.balance,1);
  const p=a.state.praises.at(-1);
  assert.equal(p.auto,true);assert.equal(p.actorName,AUTO_SENDER);assert.equal(p.gameChapterId,'island-q01');assert.match(p.reason,/모모의 블록 섬 「나무를 캐자」/);
  const b=clear(a.state,'island-q01');
  assert.equal(b.state.balance,1);assert.equal(b.state.praises.length,a.state.praises.length);assert.equal(b.result.earn.status,'paid');
});
test('quests over the daily number wait for a guardian, and a new day pays again',()=>{
  let s=start({dailyCap:20});
  for(let i=1;i<=ISLAND_QUESTS_PER_DAY;i++)s=clear(s,`island-q0${i}`).state;
  assert.equal(s.balance,ISLAND_QUESTS_PER_DAY);
  const over=clear(s,'island-q04');
  assert.deepEqual(over.result.earn,{status:'pending',stars:1});assert.equal(over.state.balance,s.balance);
  const [award]=pendingGameAwards(over.state);
  assert.equal(gameAwardTitle(award),'블록 섬 「다리를 놓자」');
  const confirmed=act(over.state,{type:'earn/confirm',awardId:award.id},'admin');
  assert.equal(confirmed.state.balance,s.balance+1);
  const tomorrow=clear(confirmed.state,'island-t01','2026-12-06T03:00:00.000Z');
  assert.deepEqual(tomorrow.result.earn,{status:'paid',stars:1});
});
test('confirm mode and the shared daily cap behave like chapters',()=>{
  assert.equal(clear(start({gameMode:'confirm'}),'island-q01').result.earn.status,'pending');
  let s=start({chapterStars:3,dailyCap:5});
  s=clear(s,'island-q01').state;
  assert.equal(clear(s,'island-q02').result.earn.status,'pending','3 more stars would pass the cap of 5');
});
test('only a child reports, and only quests the game has',()=>{
  const s=start();
  code(()=>clear(s,'island-q07'),'INVALID_INPUT');
  for(const bad of ['island-q00','island-t08','chapter-01','toString','__proto__','',null,3,{id:'island-q01'}])code(()=>clear(s,bad),'INVALID_INPUT');
  code(()=>act(s,{type:'game/quest-clear',questId:'island-q01'},'admin'),'FORBIDDEN');
  code(()=>act(s,{type:'game/quest-clear',questId:'island-q01'},'giver'),'FORBIDDEN');
});
test('chapters of the adventure keep their own titles',()=>{
  assert.equal(gameAwardTitle({chapterId:'chapter-03'}),'모험 3장 「하늘 창고」');
});
