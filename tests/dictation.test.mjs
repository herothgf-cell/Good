import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,demoState,emptyState} from '../dist/supabase/functions/_shared/domain.js';
import * as lab from '../dist/supabase/functions/_shared/learning-lab.js';
import * as content from '../dist/supabase/functions/_shared/learning-lab-content.js';
import * as dictation from '../dist/supabase/functions/_shared/dictation-content.js';
import {LearningLabController,labToday} from '../dist/src/learning-lab.js';
import {KoreanSpeaker} from '../dist/src/learning-speech.js';

const now='2026-12-04T04:00:00.000Z';
const uuid=n=>`d0000000-0000-4000-8000-${n.toString().padStart(12,'0')}`;
const ctx=(role='admin',id='dad',time=now)=>({actor:{id,name:id,role},now:time,newId:()=>crypto.randomUUID(),random:()=>.1});
const run=(state,action,context=ctx())=>applyAction(state,action,context);
const fails=(fn,code)=>assert.throws(fn,error=>error.code===code);
const open=state=>run(state,{type:'learning-lab/save-child',child:{enabled:true,lessonIds:['korean-dictation'],dailyLimit:2,starsPerSession:1},version:lab.labChildFor(state).version}).state;
const instant=state=>run(state,{type:'earn/save-settings',settings:{gameMenu:false,chapterStars:0,gameMode:'confirm',learningMode:'instant',dailyCap:5},version:state.earn?.version??0}).state;
const level=(state,dictationLevel)=>{const current=lab.learningLabFor(state);return run(state,{type:'learning-lab/save-settings',settings:{...current.settings,dictationLevel},version:current.settingsVersion}).state;};

test('the bank is clean Hangul: every level fills a session and every entry survives its own normalizer',()=>{
 assert.deepEqual(dictation.DICTATION_LEVELS.map(l=>l.level),[1,2,3,4,5]);
 for(const {level:n} of dictation.DICTATION_LEVELS){
  const bank=dictation.dictationBank(n);
  assert.ok(bank.length>=20,`level ${n} has enough words to vary`);
  assert.equal(new Set(bank.map(item=>item.text)).size,bank.length,`level ${n} has no duplicate`);
  for(const item of bank){
   assert.ok(dictation.normalizeDictation(item.text),item.text);
   assert.ok(item.icon&&item.tip.length>5&&item.tip.length<=80,item.text);
   if(n<5)assert.ok(!/[\s.]/.test(item.text),`${item.text}: words have no space or mark`);
   // A tip may name letters, but never the whole answer of a single word.
   if(n<3)assert.ok(!item.tip.includes(`‘${item.text}’`),item.text);
  }
 }
});
test('answers compare as Hangul only: spacing and sentence marks are not graded, anything else is refused',()=>{
 const n=dictation.normalizeDictation;
 assert.equal(n(' 책을  읽어요. '),'책을읽어요');
 assert.equal(n('책을읽어요!'),'책을읽어요');
 assert.equal(n('나무'.normalize('NFD')),'나무');
 for(const bad of ['','abc','나무1','ㄴ무','나무<b>','가'.repeat(41),'x'.repeat(65),null,7])assert.equal(n(bad),'');
 assert.equal(dictation.dictationFeedback('나모','나무'),'2번째 글자를 다시 들어 봐요.');
 assert.match(dictation.dictationFeedback('나','나무'),/2글자/);
 assert.equal(dictation.dictationFeedback('tree','나무'),'한글로 써 봐요.');
 assert.ok(!dictation.dictationFeedback('나모','나무').includes('무'));
});
test('a session is five different items of the chosen level, the same for the same seed',()=>{
 const base=content.validateLabSettings(lab.learningLabFor(emptyState()).settings);
 for(const n of [1,2,3,4,5]){
  const settings={...base,dictationLevel:n},a=content.buildLabLesson('korean-dictation',settings,42),b=content.buildLabLesson('korean-dictation',settings,42),c=content.buildLabLesson('korean-dictation',settings,43);
  assert.equal(a.subject,'korean');assert.equal(a.steps.length,5);assert.deepEqual(a,b);
  assert.notDeepEqual(a.steps.map(s=>s.target),c.steps.map(s=>s.target));
  assert.equal(new Set(a.steps.map(s=>s.target)).size,5);
  for(const step of a.steps){assert.equal(step.kind,'dictation');assert.equal(step.skillId,`korean.dictation.l${n}`);assert.equal(step.answer,dictation.normalizeDictation(step.target));assert.equal(step.speech,step.target);}
 }
});
test('level 1 is stored as no field at all, so settings and run keys from before dictation are unchanged',()=>{
 const before=lab.learningLabFor(emptyState()).settings;
 assert.equal(Object.hasOwn(content.DEFAULT_LAB_SETTINGS,'dictationLevel'),false);
 assert.deepEqual(content.validateLabSettings({...before,dictationLevel:1}),content.validateLabSettings(before));
 assert.equal(content.validateLabSettings({...before,dictationLevel:3}).dictationLevel,3);
 for(const bad of [0,6,'2',null])assert.throws(()=>content.validateLabSettings({...before,dictationLevel:bad}));
 // A math run recorded by the current server keeps the same idempotency key.
 const state=demoState(now),current=lab.learningLabFor(state),lesson=content.buildLabLesson('math-calculation',current.settings,5);
 const action={type:'learning-lab/complete-preview',runId:uuid(1),lessonId:'math-calculation',contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,settings:current.settings,seed:5,
  answers:lesson.steps.map(step=>({stepId:step.id,value:step.answer,attempts:1,help:'none'}))};
 const saved=run(state,action).state.learningLab.previews[0];
 assert.ok(!saved.completionKey.includes('dictationLevel'));
 const leveled=level(state,4);
 assert.equal(lab.learningLabFor(leveled).settings.dictationLevel,4);
 assert.equal(Object.hasOwn(lab.learningLabFor(level(leveled,1)).settings,'dictationLevel'),false);
});
function finish(state,n,seed=9,wrong=false){
 const current=lab.learningLabFor(state),lesson=content.buildLabLesson('korean-dictation',current.settings,seed);
 const answers=lesson.steps.map((step,i)=>i===0&&wrong?{stepId:step.id,value:'가나다라마바사',attempts:1,help:'none'}:i===1?{stepId:step.id,attempts:3,help:'model',observation:'retry',evidence:'self'}:{stepId:step.id,value:` ${step.target} `,attempts:1,help:'none'});
 return {type:'learning-lab/complete-child',runId:uuid(n),lessonId:'korean-dictation',contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,childVersion:lab.labChildFor(state).version,settings:current.settings,seed,answers};
}
test('the child finishes dictation through the existing star flow, and the server re-checks every answer',()=>{
 const closed=instant(demoState(now)),kid=ctx('child','phone');
 fails(()=>run(closed,finish(closed,2),kid),'LEARNING_UNPUBLISHED');
 const state=level(open(closed),3),before=state.balance;
 fails(()=>run(state,finish(state,3,9,true),kid),'INVALID_INPUT');
 const first=run(state,finish(state,3),kid);
 assert.deepEqual(first.result.earn,{status:'paid',stars:1});
 assert.equal(first.state.balance,before+1);
 const saved=first.state.learningLab.runs.at(-1);
 assert.equal(saved.lessonId,'korean-dictation');assert.equal(saved.correct,4);assert.equal(saved.review,1);assert.equal(saved.independent,4);
 assert.equal(first.state.learningLab.progress['korean.dictation.l3'].review,1);
 assert.match(first.state.praises.at(-1).reason,/받아쓰기/);
 // Resending the same run changes nothing; a third run of the day is recorded without a star.
 const again=run(first.state,finish(state,3),kid);
 assert.equal(again.state.balance,before+1);
 const second=run(first.state,finish(first.state,4,11),kid),third=run(second.state,finish(second.state,5,12),kid);
 assert.equal(second.state.balance,before+2);assert.deepEqual(third.result.earn,{status:'none',stars:0});assert.equal(third.state.balance,before+2);
});
function boot(role='child'){
 let state=level(open(instant(demoState(now))),2);const spoken=[];let stops=0;
 const snap={get state(){return state;},me:{id:role==='child'?'phone':'dad',name:role,role},members:[],familyId:'family',revision:1};
 const coach={view:()=>({phase:'idle',available:null,message:'',messages:[],turns:0}),check:async()=>{},leave(){},startRecording:async()=>{},finishRecording:async()=>{},sendText:async()=>{}};
 const speaker={available:()=>true,speak:(text,slow)=>{spoken.push([text,!!slow]);return true;},stop:()=>{stops++;}};
 const c=new LearningLabController({snapshot:()=>snap,render(){},toast(){},coach,speaker,perform:async action=>{state=applyAction(state,action,{actor:snap.me,now,newId:()=>crypto.randomUUID(),random:()=>.1}).state;return true;}});
 const html=()=>c.render(snap);
 return {c,spoken,html,get state(){return state;},click:(a,extra={})=>c.handleClick({dataset:{labAction:a,...extra}}),type:value=>c.handleSubmit({dataset:{labForm:'answer'},elements:[],[Symbol.for('answer')]:value})};
}
// handleSubmit reads the form through FormData; give it a tiny stand-in that works in Node.
const realFormData=globalThis.FormData;
test.before(()=>{globalThis.FormData=class{constructor(form){this.value=form?.[Symbol.for('answer')];}get(name){return name==='answer'?this.value:null;}has(){return false;}getAll(){return [];}entries(){return [];}};});
test.after(()=>{globalThis.FormData=realFormData;});

test('the child screen reads each word aloud, points at the wrong letter, opens the hint after two misses, and pays the star',async()=>{
 const b=boot();
 assert.deepEqual(labToday({state:b.state,me:{role:'child'}},now).map(j=>[j.subject,j.title]),[['korean','받아쓰기']]);
 assert.match(b.html(),/kid-korean/);assert.match(b.html(),/받아쓰기/);
 await b.c.open('korean-dictation');
 const lesson=()=>b.html();
 assert.equal(b.spoken.length,1);
 const first=b.spoken[0][0];
 assert.match(lesson(),/data-lab-action="listen"/);assert.match(lesson(),/lang="ko"/);assert.match(lesson(),/1 \/ 5/);
 assert.ok(!lesson().includes(`>${first}<`)&&!lesson().includes(`${first}</p>`),'the answer is not on screen before it is written');
 await b.click('listen-slow');assert.deepEqual(b.spoken.at(-1),[first,true]);
 await b.type('가'.repeat([...first].length+1));assert.match(lesson(),/글자 수가 달라요/);assert.doesNotMatch(lesson(),/dictation-boxes/);
 await b.type('가'.repeat([...first].length));assert.match(lesson(),/번째 글자를 다시/);assert.match(lesson(),/dictation-boxes/);assert.match(lesson(),/lab-hint/);
 await b.type(first);assert.match(lesson(),/맞았어요/);assert.match(lesson(),/dictation-right/);
 await b.click('next');assert.equal(b.spoken.length,3);assert.match(lesson(),/2 \/ 5/);
 // Second word: look at the answer, then give up on it for today.
 await b.click('model');assert.ok(lesson().includes(b.spoken.at(-1)[0]));
 await b.click('review');await b.click('next');
 for(let i=0;i<3;i++){await b.type(` ${b.spoken.at(-1)[0]} `);await b.click('next');}
 const summary=b.html();
 assert.match(summary,/끝까지 해냈어요/);assert.match(summary,/별 1개를 받았어요/);assert.match(summary,/dictation-result/);
 assert.equal((summary.match(/class="alone"/g)||[]).length,3);assert.equal((summary.match(/class="helped"/g)||[]).length,1);assert.equal((summary.match(/class="again"/g)||[]).length,1);
 const saved=b.state.learningLab.runs.at(-1);
 assert.equal(saved.lessonId,'korean-dictation');assert.equal(saved.star,'paid');assert.equal(saved.independent,3);assert.equal(saved.supported,1);assert.equal(saved.review,1);
 b.c.leave();
});
test('a device without a Korean voice says so and still lets the child copy the answer',async()=>{
 const b=boot();b.c['host'].speaker={available:()=>false,speak:()=>false,stop(){}};
 await b.c.open('korean-dictation');
 assert.match(b.html(),/한국어 소리가 나오지 않아요/);assert.match(b.html(),/정답 보고 따라 쓰기/);
 b.c.leave();
});
test('the speaker picks a Korean voice, slows down on request, and reports devices that have none',()=>{
 const said=[];let cancels=0;
 const synth=voices=>({getVoices:()=>voices,cancel:()=>{cancels++;},speak:u=>said.push(u)});
 const make=text=>({text});
 const ko={lang:'ko_KR',localService:true,name:'ko'},en={lang:'en-US',localService:true,name:'en'};
 const speaker=new KoreanSpeaker(()=>synth([en,ko]),make);
 assert.equal(speaker.available(),true);assert.equal(speaker.speak('나무'),true);assert.equal(speaker.speak('나무',true),true);
 assert.deepEqual(said.map(u=>[u.text,u.lang,u.voice,u.rate]),[['나무','ko-KR',ko,.85],['나무','ko-KR',ko,.55]]);assert.equal(cancels,2);
 assert.equal(new KoreanSpeaker(()=>synth([en]),make).speak('나무'),false);
 assert.equal(new KoreanSpeaker(()=>synth([en]),make).available(),false);
 // Voices not loaded yet: still try, the system picks by language.
 assert.equal(new KoreanSpeaker(()=>synth([]),make).speak('나무'),true);assert.equal(said.at(-1).voice,undefined);
 assert.equal(new KoreanSpeaker(()=>undefined,make).available(),false);
});
