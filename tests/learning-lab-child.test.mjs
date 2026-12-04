import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,demoState} from '../dist/supabase/functions/_shared/domain.js';
import * as lab from '../dist/supabase/functions/_shared/learning-lab.js';
import * as content from '../dist/supabase/functions/_shared/learning-lab-content.js';
import {tabsFor,canVisit} from '../dist/src/experience.js';
const now='2026-12-04T04:00:00.000Z';
const uuid=n=>`a0000000-0000-4000-8000-${n.toString().padStart(12,'0')}`;
const ctx=(role='admin',id='dad',time=now)=>({actor:{id,name:id,role},now:time,newId:()=>crypto.randomUUID(),random:()=>.1});
const run=(state,action,context=ctx())=>applyAction(state,action,context);
const fails=(fn,code)=>assert.throws(fn,error=>error.code===code);
const open=(state,child={},version=0)=>run(state,{type:'learning-lab/save-child',child:{enabled:true,lessonIds:['english-phonics','math-calculation'],dailyLimit:2,starsPerSession:1,...child},version}).state;
const earn=(state,learningMode='instant',dailyCap=5)=>run(state,{type:'earn/save-settings',settings:{gameMenu:false,chapterStars:0,gameMode:'confirm',learningMode,dailyCap},version:state.earn?.version??0}).state;
function done(state,n=1,lessonId='math-calculation',seed=17){
 const current=lab.learningLabFor(state),lesson=content.buildLabLesson(lessonId,current.settings,seed);
 const answers=lesson.steps.map(step=>step.kind==='practice'?{stepId:step.id,attempts:1,help:'none',practiced:true}:{stepId:step.id,value:step.answer,attempts:1,help:'none'});
 return {type:'learning-lab/complete-child',runId:uuid(n),lessonId,contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,childVersion:lab.labChildFor(state).version,settings:current.settings,seed,answers};
}
const kid=(time=now)=>ctx('child','tablet',time);

test('nothing is open to the child until a guardian saves it, and only a guardian can',()=>{
 const state=demoState(now);
 assert.deepEqual(lab.labChildLessons(state),[]);
 assert.deepEqual(tabsFor('child',state),['home','earn','shop','inventory']);
 fails(()=>run(state,done(state),kid()),'LEARNING_UNPUBLISHED');
 for(const role of ['child','giver'])fails(()=>run(state,{type:'learning-lab/save-child',child:{enabled:true,lessonIds:['math-calculation'],dailyLimit:1,starsPerSession:1},version:0},ctx(role)),'FORBIDDEN');
 fails(()=>open(state,{lessonIds:['english-words']}),'INVALID_INPUT');
 fails(()=>open(state,{lessonIds:[]}),'INVALID_INPUT');
 fails(()=>open(state,{},3),'QUOTE_CHANGED');
 const opened=open(state);
 assert.deepEqual(lab.labChildLessons(opened),['english-phonics','math-calculation']);
 assert.deepEqual(tabsFor('child',opened),['home','learning','shop']);
 assert.equal(canVisit('child','inventory',opened),true);
 assert.equal(canVisit('child','learning',opened),true);
 assert.deepEqual(lab.labChildLessons(open(opened,{enabled:false},1)),[]);
});
test('the child finishes an opened activity once; resends change nothing',()=>{
 const state=earn(open(demoState(now))),action=done(state);
 fails(()=>run(state,action,ctx('admin')),'FORBIDDEN');
 const first=run(state,action,kid());
 assert.deepEqual(first.result.earn,{status:'paid',stars:1});
 assert.equal(first.state.balance,state.balance+1);
 const record=first.state.learningLab.runs[0];
 assert.equal(record.mode,'child');assert.equal(record.star,'paid');
 assert.equal(first.state.praises.at(-1).learningRunId,record.id);assert.equal(first.state.praises.at(-1).auto,true);
 assert.ok(Object.keys(first.state.learningLab.progress).length>0);
 assert.deepEqual(first.state.learningLab.previewProgress,state.learningLab?.previewProgress??{});
 const again=run(first.state,action,kid());
 assert.equal(again.state.balance,first.state.balance);assert.equal(again.state.learningLab.runs.length,1);
 fails(()=>run(first.state,{...action,answers:action.answers.map((x,i)=>i?x:{...x,attempts:2})},kid()),'IDEMPOTENCY');
 fails(()=>run(state,done(state,2,'math-clock'),kid()),'QUOTE_CHANGED');
 fails(()=>run(state,{...done(state,3),lessonId:'english-conversation'},kid()),'INVALID_INPUT');
});
test('stars follow the daily count and the family earn settings; extra practice stays free',()=>{
 let state=earn(open(demoState(now),{dailyLimit:1}));
 state=run(state,done(state,1),kid()).state;
 const second=run(state,done(state,2,'math-calculation',18),kid());
 assert.deepEqual(second.result.earn,{status:'none',stars:0});assert.equal(second.state.balance,state.balance);
 const tomorrow=run(second.state,done(second.state,3,'math-calculation',19),kid('2026-12-05T04:00:00.000Z'));
 assert.equal(tomorrow.result.earn.status,'paid');
 // "confirm" mode: the run waits, a guardian pays or closes it exactly once.
 let waiting=open(demoState(now));
 const pending=run(waiting,done(waiting,4),kid());
 assert.deepEqual(pending.result.earn,{status:'pending',stars:1});assert.equal(pending.state.balance,waiting.balance);
 assert.equal(lab.pendingLabRuns(pending.state).length,1);
 fails(()=>run(pending.state,{type:'learning-lab/confirm-child',runId:uuid(4),give:true},kid()),'FORBIDDEN');
 const paid=run(pending.state,{type:'learning-lab/confirm-child',runId:uuid(4),give:true});
 assert.equal(paid.state.balance,waiting.balance+1);assert.equal(paid.state.learningLab.runs[0].star,'paid');assert.equal(paid.state.praises.at(-1).auto,undefined);
 fails(()=>run(paid.state,{type:'learning-lab/confirm-child',runId:uuid(4),give:true}),'INVALID_STATE');
 const closed=run(pending.state,{type:'learning-lab/confirm-child',runId:uuid(4),give:false});
 assert.equal(closed.state.balance,waiting.balance);assert.equal(lab.pendingLabRuns(closed.state).length,0);
});
test('a guardian change to level or openness stops a stale child run',()=>{
 const state=open(demoState(now)),action=done(state);
 const current=lab.learningLabFor(state);
 const releveled=run(state,{type:'learning-lab/save-settings',settings:{...current.settings,addition:'regroup'},version:current.settingsVersion}).state;
 fails(()=>run(releveled,action,kid()),'QUOTE_CHANGED');
 fails(()=>run(open(state,{lessonIds:['english-phonics']},1),action,kid()),'QUOTE_CHANGED');
});
test('phonics audio is reservable by the child only while phonics is open',()=>{
 const reading={type:'learning-lab/reserve-reading',turnId:uuid(9)};
 fails(()=>run(demoState(now),reading,kid()),'FORBIDDEN');
 fails(()=>run(open(demoState(now),{lessonIds:['math-calculation']}),reading,kid()),'FORBIDDEN');
 assert.equal(run(open(demoState(now)),reading,kid()).state.learningLab.speechUsage.requests,1);
 fails(()=>run(open(demoState(now)),{type:'learning-lab/reserve-coach-turn',sessionId:uuid(1),turnId:uuid(2)},kid()),'FORBIDDEN');
 fails(()=>run(open(demoState(now)),reading,ctx('giver')),'FORBIDDEN');
});
test('once a guardian saves the star rule table it alone decides learning stars; before that the opening numbers stay',()=>{
 const rules=(state,r)=>run(state,{type:'earn/save-rules',rules:r,version:state.earn?.version??0}).state;
 // Opening says 3 stars, 1 run a day. No rule table yet: those numbers apply.
 let state=earn(open(demoState(now),{starsPerSession:3,dailyLimit:1}),'instant',20);
 assert.deepEqual(run(state,done(state,1),kid()).result.earn,{status:'paid',stars:3});
 // Rule table saved with math 2 stars and English off: the opening numbers no longer count.
 state=rules(state,{'math-set':{on:true,stars:2}});
 let step=run(state,done(state,1),kid());assert.deepEqual(step.result.earn,{status:'paid',stars:2});
 step=run(step.state,done(step.state,2,'math-calculation',18),kid());assert.deepEqual(step.result.earn,{status:'paid',stars:2});
 // The rule's own daily count (2), shared with claims from other screens of the same subject.
 const third=run(step.state,done(step.state,3,'math-calculation',19),kid());assert.deepEqual(third.result.earn,{status:'none',stars:0});
 assert.deepEqual(run(step.state,{type:'earn/claim',ruleId:'math-set',key:'other-screen'},kid()).result.earn,{status:'none',stars:0});
 const before=step.state.balance;assert.equal(third.state.balance,before);
});
