import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,demoState} from '../dist/supabase/functions/_shared/domain.js';
import * as en from '../dist/supabase/functions/_shared/english.js';
import {ENGLISH_BANDS,PLACEMENT_BANK,PLACEMENT_WORDS,TALK_SCENES,TALK_TURNS,talkKo} from '../dist/supabase/functions/_shared/english-bank.js';
import {PHONICS_UNITS,resolvePhonicsAudio} from '../dist/supabase/functions/_shared/phonics-curriculum.js';
const at=(day,hour=4)=>`2026-12-${String(day).padStart(2,'0')}T${String(hour).padStart(2,'0')}:00:00.000Z`;
let counter=0;const uuid=()=>`b0000000-0000-4000-8000-${(++counter).toString().padStart(12,'0')}`;
const ctx=(role,id,time)=>({actor:{id,name:id,role},now:time,newId:()=>crypto.randomUUID(),random:()=>.1});
const dad=(state,action,time=at(4))=>applyAction(state,action,ctx('admin','dad',time)).state;
const kid=(state,action,time=at(4))=>applyAction(state,action,ctx('child','phone',time)).state;
const fails=(fn,code)=>assert.throws(fn,error=>error.code===code);
const open=(lessonIds=['english-phonics','english-conversation'])=>dad(demoState(at(4)),{type:'learning-lab/save-child',child:{enabled:true,lessonIds,dailyLimit:2,starsPerSession:1},version:0});
const perfect=session=>session.steps.map(step=>'answer' in step?{id:step.id,value:step.answer,tries:1}:{id:step.id,tries:1});
const flawed=(session,wrong)=>session.steps.map(step=>'answer' in step?(wrong(step)?{id:step.id,value:'zzz',tries:1}:{id:step.id,value:step.answer,tries:1}):{id:step.id,tries:1});
const place=(state,answers,time=at(4))=>{const p=en.englishFor(state).placement,session=en.buildPlacementSession(p.band,p.round);return kid(state,{type:'english/placement',runId:uuid(),band:p.band,round:p.round,answers:answers(session)},time);};
const session=(state,time=at(4))=>en.buildEnglishSession(en.englishFor(state),time.slice(0,10));
const finish=(state,answers=perfect,time=at(4))=>{const s=session(state,time);return kid(state,{type:'english/complete-session',runId:uuid(),key:s.key,answers:answers(s)},time);};
const teach=(state,unitId)=>dad(state,{type:'english/set-unit',unitId,version:en.englishFor(state).version});

test('the bank covers every course unit with real, distinct choices',()=>{
 const units=PHONICS_UNITS.filter(u=>u.origin==='source');
 assert.deepEqual(PLACEMENT_BANK.map(u=>u.unit),units.map(u=>u.id));
 assert.deepEqual(ENGLISH_BANDS.flatMap(b=>b.units),units.map(u=>u.id));
 for(const item of PLACEMENT_BANK){
  const unit=units.find(u=>u.id===item.unit),taught=unit.words.map(w=>w.word);
  assert.ok(taught.includes(item.pick[0])&&taught.includes(item.spell),`taught words of ${item.unit}`);
  assert.ok(!taught.includes(item.novelPick[0])&&!taught.includes(item.novelSpell),`novel words of ${item.unit}`);
  for(const options of [item.pick,item.novelPick])assert.equal(new Set(options).size,3);
  for(const word of [item.spell,item.novelSpell])assert.match(word,/^[a-z]{2,8}$/);
 }
 for(const word of PLACEMENT_WORDS)assert.equal(resolvePhonicsAudio('placement',word),word);
 assert.equal(resolvePhonicsAudio('placement','password'),null);
 assert.equal(TALK_SCENES.length,10);assert.equal(new Set(TALK_SCENES.map(scene=>scene.id)).size,10);
 for(const scene of TALK_SCENES){
  assert.match(scene.id,/^[a-z]{2,24}$/);for(const line of scene.script)assert.equal(new Set(line.choices).size,2);assert.equal(new Set(scene.script.flatMap(line=>line.choices)).size,scene.script.length*2,scene.id);
  assert.equal(scene.script.length,TALK_TURNS);
  // A seven-year-old's talk: short lines, short ready answers, Korean under every one.
  for(const line of scene.script){
   assert.ok(line.ai.split(' ').length<=6&&line.ai.endsWith('?'),line.ai);assert.ok(line.ko.trim());
   line.choices.forEach((choice,at)=>{assert.ok(choice.split(' ').length<=4,choice);assert.ok(line.choicesKo[at].trim());assert.equal(talkKo(scene,'me',choice.toUpperCase()),line.choicesKo[at]);});
   assert.equal(talkKo(scene,'ai',`Nice! ${line.ai}`),line.ko);
  }
  assert.equal(talkKo(scene,'ai','Great job! Bye!'),'정말 잘했어! 안녕!');assert.equal(talkKo(scene,'ai','I like trains.'),'');assert.equal(talkKo(scene,'me','나무 주세요'),'');
 }
});
test('nothing works until a guardian opens phonics, and roles are kept apart',()=>{
 const closed=demoState(at(4)),p=en.englishFor(closed).placement,s=en.buildPlacementSession(0,0);
 fails(()=>kid(closed,{type:'english/placement',runId:uuid(),band:p.band,round:p.round,answers:perfect(s)}),'LEARNING_UNPUBLISHED');
 const state=open(['english-phonics']);
 fails(()=>dad(state,{type:'english/placement',runId:uuid(),band:0,round:0,answers:perfect(s)}),'FORBIDDEN');
 fails(()=>kid(state,{type:'english/set-unit',unitId:'03',version:0}),'FORBIDDEN');
 fails(()=>kid(state,{type:'english/complete-talk',talkId:uuid(),scene:'island',turns:4,picks:1,words:[]}),'LEARNING_UNPUBLISHED');
});
test('placement walks up the bands, stops at the first weak one and starts at the missed rule',()=>{
 let state=open();
 assert.equal(en.englishToday(state,at(4)).kind,'placement');
 state=place(state,perfect);
 let english=en.englishFor(state);
 assert.equal(english.placement.status,'active');assert.equal(english.placement.band,1);assert.equal(english.unit,'06');
 assert.equal(english.units['03'].status,'skipped');
 const second=en.buildPlacementSession(1,0),missed=second.steps[1].unit,other=second.steps[3].unit;
 state=place(state,s=>flawed(s,step=>step.unit===missed||step.unit===other));
 english=en.englishFor(state);
 assert.equal(english.placement.status,'done');assert.equal(english.placement.startUnit,[missed,other].sort()[0]);assert.equal(english.unit,english.placement.startUnit);
 assert.equal(english.units[english.unit].checked,true,'a diagnosed unit is taught, not re-checked');
 fails(()=>place(state,perfect),'QUOTE_CHANGED');
 assert.equal(en.englishToday(state,at(4)).kind,'session');
});
test('placement asks at most two bands a day and continues the next day',()=>{
 let state=place(place(open(),perfect),perfect);
 assert.equal(en.englishFor(state).placement.band,2);
 fails(()=>place(state,perfect),'DAILY_LIMIT');
 assert.equal(en.englishToday(state,at(4)).kind,'session','the course is usable while the game waits');
 assert.equal(en.englishToday(state,at(5)).kind,'placement');
 state=place(state,perfect,at(5));state=place(state,perfect,at(5));state=place(state,perfect,at(6));
 const english=en.englishFor(state);
 assert.equal(english.placement.status,'done');assert.equal(english.unit,'20');
});
test('one wrong answer in a band still passes; a test item cannot be retried or helped',()=>{
 const state=open(),s=en.buildPlacementSession(0,0);
 assert.equal(en.englishFor(place(state,x=>flawed(x,step=>step.id===x.steps[0].id))).placement.band,1);
 const retry=perfect(s);retry[0].tries=2;
 fails(()=>kid(state,{type:'english/placement',runId:uuid(),band:0,round:0,answers:retry}),'INVALID_INPUT');
 fails(()=>kid(state,{type:'english/placement',runId:uuid(),band:0,round:0,answers:perfect(s).slice(1)}),'INVALID_INPUT');
});
test('the entry check skips a known unit and keeps its words for review',()=>{
 let state=dad(open(),{type:'english/reset-placement',version:0});
 state=place(state,s=>flawed(s,()=>true));// starts at some unit of band A
 state=teach(state,'01');
 let english=en.englishFor(state);english.units['01'].checked=undefined;delete english.units['01'].checked;state={...state,english};
 const check=session(state);assert.equal(check.kind,'check');assert.equal(check.steps.length,4);
 assert.ok(check.steps.every(step=>!step.audio||step.kind!=='pick'||step.by==='meaning'));
 const skipped=en.englishFor(finish(state));
 assert.equal(skipped.units['01'].status,'skipped');assert.equal(skipped.unit,'02');
 assert.equal(skipped.words.hat.d,'2026-12-07');assert.equal(Object.keys(skipped.words).length,6);
 const learning=en.englishFor(finish(state,s=>flawed(s,step=>step.id===s.steps[3].id)));
 assert.equal(learning.units['01'].status,'learning');assert.equal(learning.unit,'01');assert.equal(session({...state,english:learning}).kind,'lesson');
});
test('a unit is mastered after every word was met and two different good days',()=>{
 let state=teach(open(),'01');
 const first=session(state);
 assert.equal(first.kind,'lesson');assert.deepEqual(first.newWords,['fat','jam']);
 assert.deepEqual(first.steps.map(s=>s.kind),['listen','read','spell','listen','read','spell','pick','pick','spell','spell']);
 state=finish(finish(finish(state)));// all six words on one day
 let english=en.englishFor(state);
 assert.equal(english.units['01'].seenAll,true);assert.deepEqual(english.units['01'].good,['2026-12-04']);assert.equal(english.unit,'01','one day is not enough');
 state=finish(state,perfect,at(5));english=en.englishFor(state);
 assert.equal(english.units['01'].status,'mastered');assert.equal(english.unit,'02');
 assert.equal(session(state,at(5)).kind,'check','the next unit starts with its quick check');
 assert.equal(english.words.fat.r,1);assert.equal(english.words.fat.w,1);
});
test('the last pair of a unit adds its sentence and meaning',()=>{
 let state=finish(finish(teach(open(),'01')));
 const last=session(state);
 assert.deepEqual(last.steps.slice(-2).map(s=>s.kind),['sentence','meaning']);
 assert.equal(last.steps.at(-1).options.length,3);
});
test('two weak sessions in a row bring a guided session, then the course moves on',()=>{
 let state=teach(open(),'02');
 const weak=s=>s.steps.map(step=>'answer' in step?(step.kind==='spell'&&step.show?{id:step.id,value:step.answer,tries:1}:{id:step.id,tries:2,help:true,skip:true}):{id:step.id,tries:1});
 state=finish(state,weak);assert.equal(en.englishFor(state).units['02'].weak,1);
 state=finish(state,weak);
 let record=en.englishFor(state).units['02'];
 assert.equal(record.support,true);assert.equal(record.offset,2,'the same two words come again');
 const guided=session(state);
 assert.equal(guided.support,true);assert.deepEqual(guided.newWords,['tell','red']);
 assert.ok(guided.steps.filter(s=>s.kind==='spell'&&!s.review).every(s=>s.show));assert.equal(new Set(guided.steps.map(s=>s.id)).size,guided.steps.length);
 state=finish(state);record=en.englishFor(state).units['02'];
 assert.equal(record.support,undefined);assert.equal(record.offset,4);assert.deepEqual(record.good,[]);
});
test('learned words return after 1, 3, 7 and 14 days; a miss starts over',()=>{
 let state=finish(teach(open(),'01'));
 assert.equal(en.englishFor(state).words.fat.d,'2026-12-05');
 assert.deepEqual(en.dueWords(en.englishFor(state),'2026-12-04'),[]);
 const next=session(state,at(5));
 assert.deepEqual(next.steps.slice(0,2).map(s=>s.id),['review-fat','review-jam']);
 state=finish(state,s=>s.steps.map(step=>step.id==='review-jam'?{id:step.id,tries:2,help:true,skip:true}:'answer' in step?{id:step.id,value:step.answer,tries:1}:{id:step.id,tries:1}),at(5));
 let words=en.englishFor(state).words;
 assert.equal(words.fat.n,1);assert.equal(words.fat.d,'2026-12-08');assert.equal(words.jam.n,0);assert.equal(words.jam.d,'2026-12-06');
 for(const [day,due] of [[8,'2026-12-15'],[15,'2026-12-29'],[29,undefined]]){
  const only=en.englishFor(state);for(const [name,word] of Object.entries(only.words))if(name!=='fat')delete word.d;state={...state,english:only};
  if(session(state,at(day)).kind==='check')state=finish(state,x=>flawed(x,step=>step.id===x.steps[0].id),at(day));
  const s=session(state,at(day));assert.ok(s.steps.some(step=>step.id==='review-fat'),`fat is due on day ${day}`);
  state=finish(state,perfect,at(day));assert.equal(en.englishFor(state).words.fat.d,due);
 }
});
test('a session is recorded once and only for the steps the server built',()=>{
 const state=teach(open(),'01'),s=session(state),runId=uuid(),action={type:'english/complete-session',runId,key:s.key,answers:perfect(s)};
 const saved=kid(state,action);
 assert.equal(en.englishFor(kid(saved,action)).runs.length,1);
 fails(()=>kid(saved,{...action,runId:uuid()}),'QUOTE_CHANGED');
 const wrong=perfect(s);wrong.at(-1).value='zzz';
 fails(()=>kid(state,{...action,runId:uuid(),answers:wrong}),'INVALID_INPUT');
 const cheat=perfect(s);cheat[0].value='fat';
 fails(()=>kid(state,{...action,runId:uuid(),answers:cheat}),'INVALID_INPUT');
});
test('a guardian can move the start unit and reopen the placement game',()=>{
 let state=teach(open(),'05');
 let english=en.englishFor(state);
 assert.equal(english.unit,'05');assert.equal(english.placement.status,'done');assert.equal(english.placement.by,'guardian');assert.equal(english.units['04'].status,'skipped');
 fails(()=>dad(state,{type:'english/set-unit',unitId:'03',version:0}),'QUOTE_CHANGED');
 fails(()=>dad(state,{type:'english/set-unit',unitId:'supplement-ai-ay',version:english.version}),'INVALID_INPUT');
 state=teach(state,'03');english=en.englishFor(state);
 assert.equal(english.unit,'03');assert.equal(english.units['04'],undefined,'units after the new start are taught again');
 state=dad(state,{type:'english/reset-placement',version:english.version});
 assert.equal(en.englishFor(state).placement.status,'pending');assert.equal(en.englishFor(state).placement.round,1);
});
test('finishing unit 22 ends the course and leaves only reviews',()=>{
 let state=teach(open(),'22');
 state=finish(finish(finish(state)));state=finish(state,perfect,at(5));
 const english=en.englishFor(state);
 assert.equal(english.finished,true);
 assert.equal(session(state,at(5)).kind,'review');
 assert.equal(en.buildEnglishSession({...english,words:{}},'2026-12-05'),null);
});
test('a talk marks course words as said and feeds the word book',()=>{
 let state=teach(open(),'04');
 assert.deepEqual(en.talkWords(state,at(4)),['cop','hot','sock','top']);
 assert.deepEqual(en.courseWordsIn('I need a ROCK and a saw, please.').sort(),['rock','saw']);
 const action={type:'english/complete-talk',talkId:uuid(),scene:'island',turns:4,picks:2,words:['rock','saw']};
 fails(()=>kid(state,{...action,words:['password']}),'INVALID_INPUT');
 fails(()=>kid(state,{...action,turns:9}),'INVALID_INPUT');
 state=kid(state,action);
 assert.equal(en.englishFor(kid(state,action)).talks.length,1);
 const book=en.wordBook(state),rock=book[0].units[3].words.find(w=>w.word==='rock');
 assert.deepEqual([rock.met,rock.read,rock.said,rock.written],[true,false,true,false]);
 assert.equal(book[0].units[3].status,'current');assert.equal(book[0].units[0].status,'skipped');assert.equal(book[1].units[0].status,'locked');
});
