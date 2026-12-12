import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,demoState} from '../dist/supabase/functions/_shared/domain.js';
import * as lab from '../dist/supabase/functions/_shared/learning-lab.js';
import * as content from '../dist/supabase/functions/_shared/learning-lab-content.js';
import {TRACKS,TIMES_DAN} from '../dist/supabase/functions/_shared/math-tracks.js';
import {LearningLabController} from '../dist/src/learning-lab.js';
import {freshMat,matTap,matReady,matValue,matBuilds,renderMat} from '../dist/src/learning-mat.js';

const settings=content.DEFAULT_LAB_SETTINGS,now='2026-12-07T04:00:00.000Z';
const build=(id,level,seed)=>content.buildLabLesson(id,settings,seed,level);
const every=(id,fn,seeds=150)=>{for(let level=1;level<=TRACKS[id].levels;level++)for(let seed=0;seed<seeds;seed++)build(id,level,seed).steps.forEach((step,index)=>fn(step,level,index,seed));};
/** Plays a mat the way a child would and returns the number left on it. */
function play(v){
 const m=freshMat(v);let guard=0;
 if(v.kind==='group-mat'){for(let i=0;i<v.groups;i++)for(let k=0;k<v.size;k++)matTap(v,m,'plate',i);return {m,value:m.plates.reduce((a,b)=>a+b,0)};}
 if(v.mode==='tie')while(!matReady(v,m)&&guard++<200)matTap(v,m,'one');
 if(v.mode==='take')while(!matReady(v,m)&&guard++<200)matTap(v,m,v.take-m.out>=10||m.ones===0?'ten':'one');
 return {m,value:matValue(m)};
}

test('bundles: every level is the hands-on task it names, and playing the mat leaves exactly the answer',()=>{
 every('math-bundle',(step,level,index)=>{
  const at=index===3?Math.max(1,level-1):level,v=step.visual,answer=Number(step.answer);
  assert.equal(step.kind,'number');assert.equal(step.skillId,`math.bundle.l${at}`);assert.equal(v.kind,'bundle-mat');
  assert.equal(v.mode,{1:'build',2:'tie',3:'tie',4:'take',5:'tie',6:'take'}[at]);
  if(at===1){assert.ok(answer>=11&&answer<=59&&answer%10);assert.ok(step.prompt.includes(String(answer)));assert.deepEqual([v.tens,v.ones],[0,0]);return;}
  if(at===2){assert.equal(v.tens,0);assert.equal(v.ones,answer);assert.ok(answer>=11&&answer<=29&&answer%10);assert.ok(!step.prompt.includes(String(answer)),'the count is not told');}
  const sum=step.prompt.match(/^(\d+) ([+−]) (\d+) = \?$/);
  if(at>=3){
   assert.ok(sum);const a=+sum[1],b=+sum[3];assert.equal(b>=10,at>=5);
   if(sum[2]==='+'){assert.equal(answer,a+b);assert.ok(a%10+b%10>=10,'needs a new bundle');assert.equal(v.tens*10+v.ones,a+b);assert.deepEqual(v.add,{tens:Math.floor(b/10),ones:b%10});assert.ok(v.ones<=18&&answer<=79);}
   else{assert.equal(answer,a-b);assert.ok(a%10<b%10,'needs a bundle untied');assert.equal(v.tens*10+v.ones,a);assert.equal(v.take,b);assert.ok(answer>=1&&v.tens<=6);}
  }
  const {m,value}=play(v);assert.equal(value,answer,step.prompt);assert.ok(m.ones<10,'what is left is tens and fewer than ten ones');
 });
});
test('bundle mat: ten ones in the frame become a bundle, a bundle is untied only when the ones run out, and nothing goes past the target',()=>{
 const tie={kind:'bundle-mat',mode:'tie',tens:2,ones:12,take:0},m=freshMat(tie);
 assert.equal(matReady(tie,m),false);for(let i=0;i<9;i++)matTap(tie,m,'one');assert.deepEqual([m.tens,m.ones,m.frame],[2,3,9]);
 matTap(tie,m,'frame');assert.deepEqual([m.ones,m.frame],[4,8]);matTap(tie,m,'one');matTap(tie,m,'one');
 assert.deepEqual([m.tens,m.ones,m.frame],[3,2,0]);assert.match(m.note,/묶었어요/);assert.ok(matReady(tie,m));assert.equal(matValue(m),32);
 const take={kind:'bundle-mat',mode:'take',tens:5,ones:2,take:17},t=freshMat(take);
 matTap(take,t,'ten');assert.deepEqual([t.tens,t.out],[4,10]);// 17 to go: a whole bundle leaves
 matTap(take,t,'one');matTap(take,t,'one');assert.deepEqual([t.ones,t.out],[0,12]);
 matTap(take,t,'one');assert.equal(t.out,12,'no ones left to take');
 matTap(take,t,'ten');assert.deepEqual([t.tens,t.ones,t.out],[3,10,12]);assert.match(t.note,/풀었어요/);
 matTap(take,t,'ten');assert.deepEqual([t.tens,t.ones],[3,10],'a second bundle is not untied while ones are enough');assert.match(t.note,/낱개/);
 for(let i=0;i<5;i++)matTap(take,t,'one');assert.ok(matReady(take,t));assert.equal(matValue(t),35);
 matTap(take,t,'one');matTap(take,t,'ten');assert.equal(matValue(t),35,'taking stops at the target');
 matTap(take,t,'reset');assert.deepEqual(t,freshMat(take));
 const make={kind:'bundle-mat',mode:'build',tens:0,ones:0,take:0},b=freshMat(make);assert.ok(matBuilds(make));
 for(let i=0;i<3;i++)matTap(make,b,'add-ten');for(let i=0;i<10;i++)matTap(make,b,'add-one');
 assert.deepEqual([b.tens,b.ones],[4,0],'ten loose ones turn into a bundle');assert.match(b.note,/묶음 하나/);
 matTap(make,b,'ten');matTap(make,b,'add-one');matTap(make,b,'add-one');matTap(make,b,'one');assert.equal(matValue(b),31);
 for(let i=0;i<20;i++)matTap(make,b,'add-ten');assert.equal(b.tens,9);
 const html=renderMat(take,freshMat(take),false,false);assert.equal((html.match(/data-op="ten"/g)||[]).length,5);assert.equal((html.match(/data-op="one"/g)||[]).length,2);assert.doesNotMatch(html,/mat-count/,'the counts are not read out before a hint');
 assert.match(renderMat(take,freshMat(take),false,true),/묶음 <b>5<\/b>개 · 낱개 <b>2<\/b>개/);
});
test('times tables: start at the 2s, meet groups before facts, and every answer is right',()=>{
 assert.deepEqual([...TIMES_DAN],[2,2,5,3,4,0,6,7,8,9,0]);assert.equal(TRACKS['math-times'].start,1);
 const kinds={};
 every('math-times',(step,level,index,seed)=>{
  const [, ,dan,kind]=step.skillId.split('.'),d=+dan.slice(1),answer=+step.answer,v=step.visual;
  (kinds[level]??=new Set()).add(kind);
  if(TIMES_DAN[level-1])assert.equal(d,TIMES_DAN[level-1]);else assert.ok(d>=2&&d<=(level===6?5:9));
  if(kind==='mat'){assert.equal(v.kind,'group-mat');assert.equal(v.size,d);assert.equal(answer,d*v.groups);assert.ok(answer<=18,'few touches');assert.equal(play(v).value,answer);assert.ok(step.prompt.includes(`${d}개씩`));}
  else if(kind==='skip'){const i=v.items.indexOf(null);assert.equal(answer,d*(i+1));assert.deepEqual(v.items.map((n,k)=>n??d*(k+1)),[1,2,3,4,5,6].map(k=>d*k));}
  else{
   assert.equal(v.kind,'times');assert.equal(v.size,d);const k=v.groups,p=d*k;assert.ok(k>=2&&k<=9);
   if(kind==='fact')assert.equal(step.prompt,`${d} × ${k} = ?`);
   if(kind==='sum')assert.equal(step.prompt,`${Array(k).fill(d).join(' + ')} = ?`);
   if(kind==='name')assert.equal(step.prompt,`${Array(k).fill(d).join(' + ')} = ${d} × □`);
   if(kind==='box')assert.equal(step.prompt,`${d} × □ = ${p}`);
   assert.equal(answer,kind==='name'||kind==='box'?k:p,step.prompt);
   assert.equal(v.aid,kind!=='count','only the counting picture is shown from the start');
  }
  assert.doesNotMatch(step.prompt+step.hint+step.explanation+step.think.walk.join(''),/undefined|NaN|[가-힣]\(|을를|이가|은는/);
 });
 // Level 1 has no multiplication sign to solve; the sign arrives at level 2. A new table opens with plates.
 assert.deepEqual([...kinds[1]].sort(),['count','mat','skip','sum']);assert.ok(!kinds[2].has('mat')&&kinds[2].has('name')&&kinds[2].has('fact'));
 for(const level of [3,4,5,7,8,9,10])for(let seed=0;seed<30;seed++)assert.deepEqual(build('math-times',level,seed).steps.slice(0,4).map(s=>s.skillId.split('.')[3]),['mat','name','fact','fact']);
 for(const level of [6,11])assert.ok(!kinds[level].has('mat'));
});
test('both sets are math sets: the server rebuilds them, moves the level like the ladder, and pays the math-set way',()=>{
 const ctx=(role,id,time=now)=>({actor:{id,name:id,role},now:time,newId:()=>crypto.randomUUID(),random:()=>.1});
 let state=applyAction(demoState(now),{type:'learning-lab/save-child',child:{enabled:true,lessonIds:['math-bundle','math-times'],dailyLimit:2,starsPerSession:1},version:lab.labChildFor(demoState(now)).version},ctx('admin','dad')).state;
 assert.equal(lab.labTrackFor(state,'math-bundle').level,3);assert.equal(lab.labTrackFor(state,'math-times').level,1);
 const done=(n,lessonId,day)=>{const current=lab.learningLabFor(state),level=lab.labTrackFor(state,lessonId).level,lesson=content.buildLabLesson(lessonId,current.settings,n,level);
  const out=applyAction(state,{type:'learning-lab/complete-child',runId:`b0000000-0000-4000-8000-${String(n).padStart(12,'0')}`,lessonId,contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,childVersion:lab.labChildFor(state).version,settings:current.settings,seed:n,answers:lesson.steps.map(s=>({stepId:s.id,value:s.answer,attempts:1,help:'none'})),level},ctx('child','tablet',`2026-12-${day}T04:00:00.000Z`));
  state=out.state;return out;};
 const first=done(1,'math-times','07');assert.equal(state.learningLab.runs.at(-1).subject??'math','math');assert.ok(first.result);
 done(2,'math-times','08');assert.equal(lab.labTrackFor(state,'math-times').level,2,'two good sets on two days move up');
 done(3,'math-bundle','07');done(4,'math-bundle','08');assert.equal(lab.labTrackFor(state,'math-bundle').level,4);
 const wrong=content.buildLabLesson('math-bundle',lab.learningLabFor(state).settings,9,4);
 assert.throws(()=>applyAction(state,{type:'learning-lab/complete-child',runId:'b0000000-0000-4000-8000-000000000099',lessonId:'math-bundle',contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:lab.learningLabFor(state).settingsVersion,childVersion:lab.labChildFor(state).version,settings:lab.learningLabFor(state).settings,seed:9,answers:wrong.steps.map(s=>({stepId:s.id,value:String(+s.answer+1),attempts:1,help:'none'})),level:4},ctx('child','tablet')));
});

// handleSubmit reads the form through FormData; give it a tiny stand-in that works in Node.
const realFormData=globalThis.FormData;
test.before(()=>{globalThis.FormData=class{constructor(form){this.value=form?.[Symbol.for('answer')];}get(name){return name==='answer'?this.value:null;}has(){return false;}getAll(){return [];}entries(){return [];}};});
test.after(()=>{globalThis.FormData=realFormData;});
function fixture(lessonIds,levels={}){
 const admin={actor:{id:'dad',name:'dad',role:'admin'},now,newId:()=>crypto.randomUUID(),random:()=>.1};
 let state=applyAction(demoState(now),{type:'learning-lab/save-child',child:{enabled:true,lessonIds,dailyLimit:2,starsPerSession:1},version:lab.labChildFor(demoState(now)).version},admin).state;
 for(const [lessonId,level] of Object.entries(levels))state=applyAction(state,{type:'learning-lab/set-level',lessonId,level},admin).state;
 const actions=[];let snapshot={state,me:{id:'tablet',name:'연준',role:'child'},members:[],familyId:'family',revision:1};
 const coach={view:()=>({phase:'idle',available:null,message:'',messages:[],turns:0}),check:async()=>{},startRecording:async()=>{},finishRecording:async()=>{},sendText:async()=>{},leave(){}};
 const c=new LearningLabController({snapshot:()=>snapshot,render(){},toast(){},coach,perform:async action=>{actions.push(structuredClone(action));snapshot={...snapshot,state:applyAction(snapshot.state,action,{actor:snapshot.me,now:new Date().toISOString(),newId:()=>crypto.randomUUID(),random:()=>.1}).state};return true;}});
 return {c,actions,html:()=>c.render(snapshot),click:(a,extra={})=>c.handleClick({dataset:{labAction:a,...extra}}),submit:value=>c.handleSubmit({dataset:{labForm:'answer'},[Symbol.for('answer')]:value})};
}
const count=(html,re)=>(html.match(re)||[]).length;
test('screen: a subtraction on the mat opens the number pad only after the child has taken the pieces away',async()=>{
 const f=fixture(['math-bundle'],{'math-bundle':4});await f.click('start',{lessonId:'math-bundle'});let html=f.html();
 // First question of a new level is the worked example: the mat waits until Momo has finished.
 assert.match(html,/모모가 먼저 풀어 볼게요/);assert.match(html,/class="mat-ten[^"]*"[^>]*disabled/);
 await f.click('think-walk');await f.click('think-walk');html=f.html();assert.match(html,/이제 직접 해 봐요/);
 assert.doesNotMatch(html,/lab-keypad/);assert.match(html,/개를 덜어내요/);assert.doesNotMatch(html,/타이머|초 남|제한 시간/);
 const [,a,b]=html.match(/>(\d+) − (\d+) = \?</).map(Number),ones=a%10;
 assert.equal(count(html,/data-op="ten"/g),Math.floor(a/10));assert.equal(count(html,/data-op="one"/g),ones);
 for(let i=0;i<ones;i++)await f.click('think-mat',{op:'one'});
 await f.click('think-mat',{op:'ten'});html=f.html();assert.match(html,/묶음 하나를 풀었어요/);assert.equal(count(html,/data-op="one"/g),10);assert.doesNotMatch(html,/lab-keypad/);
 for(let i=0;i<b-ones;i++)await f.click('think-mat',{op:'one'});html=f.html();
 assert.match(html,/lab-keypad/,'the pad appears when the taking is done');assert.match(html,new RegExp(`덜어낸 것 <b>${b}</b> / ${b}`));
 await f.submit(String(a-b+10));assert.match(f.html(),/십의 자리가 하나 줄어요|아직이에요/);
 await f.submit(String(a-b));assert.match(f.html(),/맞았어요/);assert.match(f.html(),/data-lab-action="next"/);
});
test('screen: building a number is answered with the pieces, and a miss tells what is on the mat',async()=>{
 const f=fixture(['math-bundle'],{'math-bundle':1});await f.click('start',{lessonId:'math-bundle'});
 await f.click('think-walk');await f.click('think-walk');let html=f.html();
 const n=+html.match(/놓아서 (\d+)[을를] 만들어요/)[1];assert.doesNotMatch(html,/lab-keypad|lab-answer-form/);assert.match(html,/data-lab-action="think-mat-check"/);
 await f.click('think-mat',{op:'add-ten'});await f.click('think-mat-check');assert.match(f.html(),/지금 놓은 것은 10개예요/);
 await f.click('think-mat',{op:'ten'});
 for(let i=0;i<Math.floor(n/10);i++)await f.click('think-mat',{op:'add-ten'});for(let i=0;i<n%10;i++)await f.click('think-mat',{op:'add-one'});
 assert.match(f.html(),new RegExp(`묶음 <b>${Math.floor(n/10)}</b>개 · 낱개 <b>${n%10}</b>개`));
 await f.click('think-mat-check');assert.match(f.html(),/맞았어요/);
});
test('screen: a whole 2s set is played by filling plates and writing numbers, and one record is saved',async()=>{
 const f=fixture(['math-times']);await f.click('start',{lessonId:'math-times'});
 const lesson=f.c.session?.lesson??null;
 for(let i=0;i<5;i++){
  let html=f.html();
  if(i===0){assert.match(html,/모모가 먼저 풀어 볼게요/);await f.click('think-walk');await f.click('think-walk');html=f.html();}
  const plates=count(html,/data-op="plate"/g);
  if(plates){
   assert.doesNotMatch(html,/lab-keypad/);assert.match(html,/2개씩 담아요/);
   for(let p=0;p<plates;p++){await f.click('think-mat',{op:'plate',index:String(p)});await f.click('think-mat',{op:'plate',index:String(p)});}
   html=f.html();assert.match(html,/다 담았어요/);assert.match(html,/lab-keypad/);
   await f.submit(String(plates*2));
  }else{
   const title=html.match(/id="lab-question-title"[^>]*>([^<]+)</)[1];let answer;
   const sum=title.match(/^([\d +]+) = \?$/),groups=title.match(/2개씩 (\d+)묶음/);
   if(sum)answer=sum[1].split(' + ').reduce((a,b)=>a+ +b,0);else if(groups)answer=2*+groups[1];
   else{await f.click('think-hint');await f.click('think-hint');await f.click('think-hint');answer=+f.html().match(/답: <strong>(\d+)<\/strong>/)[1];}
   await f.submit(String(answer));
  }
  assert.match(f.html(),/맞았어요/,`question ${i+1}`);await f.click('next');
 }
 assert.equal(f.actions.length,1);assert.equal(f.actions[0].lessonId,'math-times');assert.equal(f.actions[0].level,1);assert.equal(f.actions[0].answers.length,5);
 assert.match(f.html(),/끝까지 해냈어요/);void lesson;
});
