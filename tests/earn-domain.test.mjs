import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyAction,emptyState,earnFor,autoPaidOn,autoRemaining,earnDecision,pendingGameAwards,GAME_CHAPTERS,AUTO_SENDER} from '../dist/supabase/functions/_shared/domain.js';
import {LEARNING_CONTENT_VERSION,getLearningLesson} from '../dist/supabase/functions/_shared/learning-content.js';

const now='2026-12-01T03:00:00.000Z';
const actors={admin:{id:'dad',name:'아빠',role:'admin'},child:{id:'kid',name:'연준이',role:'child'},giver:{id:'gran',name:'할머니',role:'giver'}};
let seq=0;
const ctx=(role='admin',time=now)=>({actor:actors[role],now:time,newId:()=>`id-${++seq}`,random:()=>0.1});
const act=(s,a,role='admin',time=now)=>applyAction(s,a,ctx(role,time));
const code=(run,expected)=>assert.throws(run,e=>e.code===expected,expected);
const base={gameMenu:true,chapterStars:2,gameMode:'instant',learningMode:'confirm',dailyCap:5};
const configured=(over={},s=emptyState())=>act(s,{type:'earn/save-settings',settings:{...base,...over},version:earnFor(s).version}).state;
const clear=(s,n,time=now)=>act(s,{type:'game/chapter-clear',chapterId:`chapter-${String(n).padStart(2,'0')}`},'child',time);
const consistent=s=>assert.equal(s.balance,s.ledger.reduce((n,l)=>n+l.delta,0));

test('defaults pay nothing: a family that never opened the settings gets no stars and no child-facing change',()=>{
  const s=emptyState();
  assert.deepEqual(earnFor(s),{gameMenu:false,chapterStars:0,gameMode:'confirm',learningMode:'confirm',dailyCap:5,version:0});
  const r=clear(s,1);
  assert.deepEqual(r.result.earn,{status:'none',stars:0});
  assert.equal(r.state.balance,0);assert.equal(r.state.praises.length,0);assert.equal(r.state.ledger.length,0);
  assert.deepEqual(pendingGameAwards(r.state),[]);
  // Raising the stars later never pays for a chapter that was already judged.
  const later=clear(configured({},r.state),1);
  assert.deepEqual(later.result.earn,{status:'none',stars:0});assert.equal(later.state.balance,0);
  // ...and only the star count alone is not enough to auto-pay: the default mode still waits for a guardian.
  const onlyStars=clear(configured({gameMode:'confirm'}),1);
  assert.equal(onlyStars.result.earn.status,'pending');assert.equal(onlyStars.state.balance,0);
});

test('decision table: none / pending by mode / paid within cap / pending over cap',()=>{
  const s=configured({dailyCap:3});
  assert.equal(earnDecision(s,0,'instant',now),'none');
  assert.equal(earnDecision(s,2,'confirm',now),'pending');
  assert.equal(earnDecision(s,3,'instant',now),'paid');
  assert.equal(earnDecision(s,4,'instant',now),'pending');
});

test('instant game stars become a letter and a praise ledger line, once per chapter',()=>{
  let r=clear(configured(),3);
  assert.deepEqual(r.result.earn,{status:'paid',stars:2});
  const s=r.state,p=s.praises[0];
  assert.equal(s.balance,2);assert.equal(s.lifetimeEarned,2);consistent(s);
  assert.equal(p.category,'게임 모험');assert.equal(p.auto,true);assert.equal(p.actorName,AUTO_SENDER);assert.equal(p.gameChapterId,'chapter-03');
  assert.ok(p.reason.includes('3장')&&p.reason.includes(GAME_CHAPTERS[2]));
  assert.equal(s.ledger[0].kind,'praise');assert.equal(s.ledger[0].refId,p.id);assert.equal(r.result.praiseId,p.id);
  r=clear(s,3);
  assert.deepEqual(r.result.earn,{status:'paid',stars:2});assert.equal(r.state.balance,2);assert.equal(r.state.praises.length,1);assert.equal(r.state.gameAwards.length,1);
});

test('over the daily cap the stars wait for a guardian; the cap follows the Korean day and ignores confirmed stars',()=>{
  let s=configured({dailyCap:5});
  s=clear(s,1).state;s=clear(s,2).state;
  assert.equal(autoPaidOn(s,'2026-12-01'),4);assert.equal(autoRemaining(s,now),1);
  const third=clear(s,3);
  assert.deepEqual(third.result.earn,{status:'pending',stars:2});
  s=third.state;assert.equal(s.balance,4);assert.equal(pendingGameAwards(s).length,1);
  const award=pendingGameAwards(s)[0];
  code(()=>act(s,{type:'earn/confirm',awardId:award.id},'child'),'FORBIDDEN');
  code(()=>act(s,{type:'earn/confirm',awardId:award.id},'giver'),'FORBIDDEN');
  const confirmed=act(s,{type:'earn/confirm',awardId:award.id});
  s=confirmed.state;assert.equal(s.balance,6);consistent(s);
  const letter=s.praises.find(p=>p.id===confirmed.result.praiseId);
  assert.equal(letter.actorName,'아빠');assert.equal(letter.auto,undefined);
  assert.equal(autoPaidOn(s,'2026-12-01'),4,'guardian-confirmed stars are outside the automatic cap');
  code(()=>act(s,{type:'earn/confirm',awardId:award.id}),'INVALID_STATE');
  // 14:59 UTC is still Dec 1 in Korea; 15:00 UTC is Dec 2 and the cap is fresh.
  assert.equal(clear(s,4,'2026-12-01T14:59:00.000Z').result.earn.status,'pending');
  assert.equal(clear(s,4,'2026-12-01T15:00:00.000Z').result.earn.status,'paid');
});

test('confirm mode never pays by itself; a guardian can also close a record without stars',()=>{
  let s=clear(configured({gameMode:'confirm'}),5).state;
  assert.equal(s.balance,0);
  const award=pendingGameAwards(s)[0];
  s=act(s,{type:'earn/dismiss',awardId:award.id}).state;
  assert.equal(s.balance,0);assert.equal(pendingGameAwards(s).length,0);
  code(()=>act(s,{type:'earn/dismiss',awardId:award.id}),'INVALID_STATE');
  code(()=>act(s,{type:'earn/confirm',awardId:'missing'}),'NOT_FOUND');
  assert.deepEqual(clear(s,5).result.earn,{status:'none',stars:2},'a dismissed chapter is not offered again');
});

test('reversing an automatic letter returns the stars and frees the daily cap',()=>{
  let s=configured({dailyCap:2});
  const paid=clear(s,1);s=paid.state;
  assert.equal(autoRemaining(s,now),0);
  s=act(s,{type:'praise/reverse',id:paid.result.praiseId,reason:'잘못 지급'}).state;
  assert.equal(s.balance,0);assert.equal(s.lifetimeEarned,0);assert.equal(autoRemaining(s,now),2);consistent(s);
  assert.equal(clear(s,1).state.balance,0,'the chapter itself still counts only once');
});

test('only a child reports chapters, and only the fifteen real ones',()=>{
  const s=configured();
  code(()=>act(s,{type:'game/chapter-clear',chapterId:'chapter-01'},'admin'),'FORBIDDEN');
  code(()=>act(s,{type:'game/chapter-clear',chapterId:'chapter-01'},'giver'),'FORBIDDEN');
  for(const bad of ['chapter-00','chapter-16','chapter-1','chapter-001','CHAPTER-01','',null,7,{stars:99}])
    code(()=>act(s,{type:'game/chapter-clear',chapterId:bad},'child'),'INVALID_INPUT');
  // Extra fields from a tampered client are ignored: the star count is the guardian's setting.
  assert.equal(act(s,{type:'game/chapter-clear',chapterId:'chapter-15',stars:99},'child').state.balance,2);
  assert.equal(GAME_CHAPTERS.length,15);
});

test('the chapter list is the one in the published game',()=>{
  const game=readFileSync('games/mazemath/index.html','utf8');
  const titles=[...game.matchAll(/^chapter\((\d+),'([^']+)'/gm)].map(m=>[Number(m[1]),m[2]]);
  assert.deepEqual(titles,GAME_CHAPTERS.map((title,i)=>[i+1,title]));
  assert.ok(game.includes("id:'chapter-'+String(n).padStart(2,'0')"),'chapter id format the server validates');
});

test('settings: guardian only, validated, version-checked',()=>{
  const s=emptyState();
  code(()=>act(s,{type:'earn/save-settings',settings:base,version:0},'child'),'FORBIDDEN');
  code(()=>act(s,{type:'earn/save-settings',settings:base,version:0},'giver'),'FORBIDDEN');
  for(const bad of [{chapterStars:6},{chapterStars:-1},{chapterStars:1.5},{dailyCap:0},{dailyCap:21},{gameMode:'auto'},{learningMode:''},{gameMenu:'yes'}])
    code(()=>act(s,{type:'earn/save-settings',settings:{...base,...bad},version:0}),'INVALID_INPUT');
  code(()=>act(s,{type:'earn/save-settings',settings:null,version:0}),'INVALID_INPUT');
  const saved=configured({},s);
  assert.deepEqual(earnFor(saved),{...base,version:1});
  code(()=>act(saved,{type:'earn/save-settings',settings:base,version:0}),'QUOTE_CHANGED');
  assert.equal(act(saved,{type:'earn/save-settings',settings:{...base,gameMenu:false},version:1}).state.earn.version,2);
});

// ---- learning ----
const answers=id=>getLearningLesson(id).questions.map(q=>({questionId:q.id,optionId:q.answerId,attempts:1,help:'none'}));
function published(earn,stars=1){
  let s=configured(earn);
  s=act(s,{type:'learning/save-draft',settings:{lessonIds:['english-colors'],dailyLimit:4,starsPerSession:stars},version:0}).state;
  s=act(s,{type:'learning/complete-preview',lessonId:'english-colors',runId:crypto.randomUUID(),contentVersion:LEARNING_CONTENT_VERSION,answers:answers('english-colors')}).state;
  return act(s,{type:'learning/publish',draftVersion:1,publicationSequence:0,contentVersion:LEARNING_CONTENT_VERSION}).state;
}
const finish=(s,runId=crypto.randomUUID())=>act(s,{type:'learning/complete',lessonId:'english-colors',runId,publicationVersion:1,contentVersion:LEARNING_CONTENT_VERSION,answers:answers('english-colors')},'child');

test('learning keeps "guardian confirms" by default: nothing is paid at completion',()=>{
  const id=crypto.randomUUID();let r=finish(published({learningMode:'confirm'}),id);
  assert.equal(r.state.balance,0);assert.equal(r.result.praiseId,undefined);
  assert.equal(r.state.learning.runs[0].praiseId,undefined);
  r=act(r.state,{type:'learning/praise',runId:id});
  assert.equal(r.state.balance,1);assert.equal(r.state.praises[0].auto,undefined);assert.equal(r.state.praises[0].actorName,'아빠');
});

test('learning "right away": paid in the completion itself, never twice, and shares the daily cap with the game',()=>{
  const id=crypto.randomUUID();let s=published({learningMode:'instant',dailyCap:3});
  let r=finish(s,id);s=r.state;
  assert.equal(s.balance,1);consistent(s);
  const p=s.praises[0];
  assert.equal(p.category,'학습 노력');assert.equal(p.auto,true);assert.equal(p.actorName,AUTO_SENDER);assert.equal(p.learningRunId,id);
  assert.equal(r.result.praiseId,p.id);assert.equal(s.learning.runs[0].praiseId,p.id);
  assert.equal(finish(s,id).state.balance,1,'same run resent');
  r=act(s,{type:'learning/praise',runId:id});
  assert.equal(r.state.balance,1,'guardian cannot pay the same run again');assert.equal(r.result.praiseId,p.id);
  s=clear(s,1).state;assert.equal(s.balance,3);
  // Cap reached (1 learning + 2 game): the next run waits for the guardian exactly like confirm mode.
  const waiting=crypto.randomUUID();s=finish(s,waiting).state;
  assert.equal(s.balance,3);assert.equal(s.learning.runs.at(-1).praiseId,undefined);
  s=act(s,{type:'learning/praise',runId:waiting}).state;
  assert.equal(s.balance,4);assert.equal(autoPaidOn(s,'2026-12-01'),3);
});

test('learning with zero stars stays a plain completion in every mode',()=>{
  const r=finish(published({learningMode:'instant'},0));
  assert.equal(r.state.balance,0);assert.equal(r.state.praises.length,0);
});
