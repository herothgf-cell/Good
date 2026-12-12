import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,demoState} from '../dist/supabase/functions/_shared/domain.js';
import * as lab from '../dist/supabase/functions/_shared/learning-lab.js';
import * as content from '../dist/supabase/functions/_shared/learning-lab-content.js';
import * as tracks from '../dist/supabase/functions/_shared/math-tracks.js';
import {LearningLabController,labToday} from '../dist/src/learning-lab.js';
import {calcSlip} from '../dist/src/learning-think.js';

const {TRACKS,TRACK_IDS}=tracks,settings=content.DEFAULT_LAB_SETTINGS;
const build=(id,level,seed)=>content.buildLabLesson(id,settings,seed,level);
const every=(id,fn,seeds=120)=>{for(let level=1;level<=TRACKS[id].levels;level++)for(let seed=0;seed<seeds;seed++)for(const step of build(id,level,seed).steps)fn(step,level,seed);};
const now='2026-12-07T04:00:00.000Z';// a Monday in Korea
const uuid=n=>`b0000000-0000-4000-8000-${n.toString().padStart(12,'0')}`;
const ctx=(role='admin',id='dad',time=now)=>({actor:{id,name:id,role},now:time,newId:()=>crypto.randomUUID(),random:()=>.1});
const kid=(time=now)=>ctx('child','tablet',time);
const run=(state,action,context=ctx())=>applyAction(state,action,context);
const fails=(fn,code)=>assert.throws(fn,error=>error.code===code);
const open=(state,lessonIds=[...TRACK_IDS])=>run(state,{type:'learning-lab/save-child',child:{enabled:true,lessonIds,dailyLimit:2,starsPerSession:1},version:lab.labChildFor(state).version}).state;
/** A finished set; `help(step,index)` returns the help used on that question. */
function done(state,n,lessonId,help=()=>'none',seed=n,level=lab.labTrackFor(state,lessonId).level){
 const current=lab.learningLabFor(state),lesson=content.buildLabLesson(lessonId,current.settings,seed,level);
 const answers=lesson.steps.map((step,i)=>({stepId:step.id,value:step.answer,attempts:1,help:help(step,i)}));
 return {type:'learning-lab/complete-child',runId:uuid(n),lessonId,contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,childVersion:lab.labChildFor(state).version,settings:current.settings,seed,answers,level};
}

test('every track builds at every level with the planned set size, and the same seed gives the same set',()=>{
 for(const id of TRACK_IDS)for(let level=1;level<=TRACKS[id].levels;level++)for(let seed=0;seed<120;seed++){
  const lesson=build(id,level,seed),size=TRACKS[id].size??{calc:5,thinking:4,inference:3}[TRACKS[id].group];
  assert.equal(lesson.steps.length,size);assert.deepEqual(build(id,level,seed),lesson);
  assert.equal(new Set(lesson.steps.map(step=>step.id)).size,size);
  // No question repeats inside one set.
  assert.equal(new Set(lesson.steps.map(step=>JSON.stringify([step.prompt,step.visual,step.options??step.items]))).size,size,`${id} L${level} seed ${seed}`);
  for(const step of lesson.steps){assert.match(step.skillId,/^[a-z][a-z0-9.-]{0,79}$/);assert.ok(step.think.walk.length>=3&&step.think.look&&step.hint&&step.explanation);}
 }
 assert.throws(()=>build('math-ladder',8,1));assert.throws(()=>build('think-why',0,1));
});
test('choices have exactly one right answer that no wrong option copies, and ids do not give it away',()=>{
 const rightAt={};
 for(const id of TRACK_IDS)every(id,step=>{
  if(step.kind!=='choice')return;
  const key=o=>JSON.stringify(o.art??o.label),right=step.options.find(o=>o.id===step.answer);
  assert.ok(right);assert.equal(step.options.filter(o=>key(o)===key(right)).length,1,step.skillId);
  if(id!=='think-odd')assert.equal(new Set(step.options.map(key)).size,step.options.length,step.skillId);
  assert.deepEqual(step.options.map(o=>o.id),step.options.map((_,i)=>`o${i+1}`));
  if(step.think.reason)assert.ok(step.think.reason.options.some(o=>o.id===step.think.reason.answer));
  rightAt[step.answer]=(rightAt[step.answer]??0)+1;
 });
 // The right answer is spread over the positions.
 assert.ok(rightAt.o1>500&&rightAt.o2>500&&rightAt.o3>300);
});
test('calculation ladder: each rung is the sum it claims, and the answers are right',()=>{
 const seen=new Set();
 every('math-ladder',(step,level)=>{
  const rung=Number(step.skillId.at(-1));seen.add(rung);
  const two=step.prompt.match(/^(\d+) ([+−]) (\d+) = \?$/),box=step.prompt.match(/^(\d+) ([+−]) □ = (\d+)$/),three=step.prompt.match(/^(\d+) \+ (\d+) − (\d+) = \?$/);
  if(two){
   const a=+two[1],b=+two[3],add=two[2]==='+',answer=add?a+b:a-b,regroup=add?a%10+b%10>=10:a%10<b%10;
   assert.equal(step.answer,String(answer));assert.ok(answer>0&&answer<100&&a>=10&&a<100);
   assert.equal(b<10,rung<=2,step.prompt);assert.equal(regroup,[2,4,5].includes(rung),`${step.prompt} on C${rung}`);
   if(rung===4)assert.ok(add);if(rung===5)assert.ok(!add);
  }else if(box){const a=+box[1],total=+box[3],b=+step.answer;assert.equal(box[2]==='+'?a+b:a-b,total);assert.equal(rung,6);}
  else if(three){assert.equal(step.answer,String(+three[1]+ +three[2]- +three[3]));assert.equal(rung,7);}
  else{const n=step.prompt.match(/\d+/g).map(Number);assert.equal(rung,7);assert.equal(step.answer,String(n[0]+n[1]-n[2]));}
  assert.ok(rung<=level||level===6);
 });
 assert.deepEqual([...seen].sort(),[1,2,3,4,5,6,7]);
 // Set shape: a warm-up one rung down (or a C1/C2 keep-up item), three at the rung, an easier last one.
 for(let seed=0;seed<200;seed++){const rungs=build('math-ladder',5,seed).steps.map(step=>+step.skillId.at(-1));assert.deepEqual(rungs.slice(1),[5,5,5,4]);assert.ok([1,2,4].includes(rungs[0]));}
 assert.ok(Array.from({length:200},(_,seed)=>+build('math-ladder',5,seed).steps[0].skillId.at(-1)).some(rung=>rung<=2));
});
test('shapes: turned, half-turned and mirrored pieces are told apart, blocks are counted, a hole has one fitting piece',()=>{
 const {rotate,mirror,polyKey}=tracks;
 every('math-shapes',step=>{
  const right=step.kind==='choice'?step.options.find(o=>o.id===step.answer):null,shown=step.visual?.kind==='tiles'?step.visual.items[0]:null;
  const kind=step.skillId.split('.').at(-1);
  if(kind==='half-turn')assert.equal(polyKey(right.art.cells),polyKey(rotate(shown.cells,2)));
  if(kind==='mirror')assert.equal(polyKey(right.art.cells),polyKey(mirror(shown.cells)));
  if(kind==='half-turn'||kind==='mirror')assert.equal(new Set([shown,...step.options.map(o=>o.art)].map(a=>polyKey(a.cells))).size,4);
  if(kind==='turned'){const turns=[0,1,2,3].map(q=>polyKey(rotate(shown.cells,q)));assert.ok(turns.includes(polyKey(right.art.cells)));
   for(const o of step.options)if(o!==right)assert.ok(![0,1,2,3].flatMap(q=>[polyKey(rotate(o.art.cells,q)),polyKey(rotate(mirror(o.art.cells),q))]).includes(polyKey(shown.cells)));}
  if(kind==='same'){assert.equal(right.art.shape,shown.shape);assert.notEqual(right.art.color,shown.color);for(const o of step.options)if(o!==right)assert.notEqual(o.art.shape,shown.shape);}
  if(kind.startsWith('blocks'))assert.equal(step.answer,String(step.visual.heights.flat().reduce((a,b)=>a+b,0)));
  if(kind==='blocks-hidden')for(let c=0;c<3;c++)assert.ok(step.visual.heights[0][c]>=step.visual.heights[1][c]);
  if(kind==='fit'){assert.equal(polyKey(right.art.cells),polyKey(shown.holes));assert.equal(shown.cells.length+shown.holes.length,12);
   for(const o of step.options)if(o!==right)assert.ok(![0,1,2,3].flatMap(q=>[polyKey(rotate(o.art.cells,q)),polyKey(rotate(mirror(o.art.cells),q))]).includes(polyKey(shown.holes)));}
 });
});
test('rules and order: the blank follows the repeating unit, and an order answer is a full ordering',()=>{
 every('math-rules',step=>{
  if(step.kind==='number'){const items=step.visual.items,hole=items.indexOf(null);const filled=items.map(v=>v??+step.answer);
   const gaps=filled.slice(1).map((v,i)=>v-filled[i]);assert.ok(gaps.every((g,i)=>g===gaps[i%2]&&g>0),step.prompt+filled);assert.ok(hole>0);return;}
  const items=step.visual.items.map(a=>a?.v??null),right=step.options.find(o=>o.id===step.answer).art.v;
  if(step.skillId.endsWith('extend')){assert.equal(right,items[0]+items[1]);assert.deepEqual(items.slice(0,3),items.slice(3,6));return;}
  const filled=items.map(v=>v??right),unit=step.skillId.endsWith('ab')&&!step.skillId.endsWith('aab')?2:3;
  assert.ok(filled.every((v,i)=>v===filled[i%unit]),`${step.skillId} ${filled.join('')}`);
 });
 every('math-order',step=>{
  assert.equal(step.kind,'order');const ids=step.items.map(item=>item.id);
  assert.equal(content.normalizeOrder(step.answer,ids),step.answer);assert.notEqual(step.answer,ids.join(','),'cards never start already in order');
  if(step.think.clues){// Chain of "taller" facts must give exactly the answer order.
   const name=id=>step.items.find(item=>item.id===id).label,order=step.answer.split(',').map(name);
   for(const clue of step.think.clues){const m=clue.match(/^(\S+)는 (\S+)보다 (커요|작아요)\.$/);assert.ok(m,clue);const [a,b]=m[3]==='커요'?[m[1],m[2]]:[m[2],m[1]];assert.ok(order.indexOf(a)<order.indexOf(b),clue);}
   assert.equal(step.think.clues.length,order.length-1);
  }
 });
 assert.equal(content.normalizeOrder('k1,k1,k2',['k1','k2','k3']),'');assert.equal(content.normalizeOrder('k2,k1',['k1','k2','k3']),'');
});
test('inference: matrix, symbol values and clue puzzles have one answer that the clues really give',()=>{
 every('think-matrix',step=>{
  const {items,cols}=step.visual,hole=items.indexOf(null),right=step.options.find(o=>o.id===step.answer).art;
  const grid=items.map(a=>a??right),row=r=>grid.slice(r*cols,r*cols+cols),col=c=>grid.filter((_,i)=>i%cols===c);
  // Along a row only one thing changes and down a column only the other, for every row and column.
  for(let r=0;r<cols;r++)assert.equal(new Set(row(r).map(a=>a.shape)).size,1);
  for(let c=0;c<cols;c++){assert.equal(new Set(col(c).map(a=>a.n??0)).size,1);if(!grid[0].n)assert.equal(new Set(col(c).map(a=>a.color)).size,1);}
  for(const o of step.options)if(o.id!==step.answer){const wrong=grid.map((a,i)=>i===hole?o.art:a);
   const ok=Array.from({length:cols},(_,r)=>new Set(wrong.slice(r*cols,r*cols+cols).map(a=>a.shape+(a.n?a.color:''))).size===1).every(Boolean)&&Array.from({length:cols},(_,c)=>new Set(wrong.filter((_,i)=>i%cols===c).map(a=>(a.n??0)+(a.n?'':a.color))).size===1).every(Boolean);
   assert.ok(!ok,'a wrong option also completes the table');}
 });
 every('think-symbol',step=>{
  const value={};
  for(const line of step.think.clues){const m=line.match(/^(\S+) ([+−]) (\S+) = (\d+)$/);assert.ok(m,line);const [,x,op,y,total]=m;
   if(x===y)value[x]=total/2;else if(op==='+')value[y]=total-value[x];else value[y]=value[x]-total;}
  const target=step.prompt.split(' ')[0];assert.equal(String(value[target]),step.answer);assert.ok(Object.values(value).every(v=>Number.isInteger(v)&&v>0));
 });
 every('think-clue',(step,level)=>{
  const test=(clue,wear)=>{const no=clue.includes('않');const has=clue.startsWith('모자')?wear.includes('🧢'):clue.startsWith('안경')?wear.includes('👓'):wear.includes({풍선을:'🎈',공을:'⚽',책을:'📕'}[clue.split(' ')[0]]);return no?!has:has;};
  const fits=clues=>step.options.filter(o=>clues.every(clue=>test(clue,o.art.wear)));
  const clues=step.think.clues;assert.deepEqual(fits(clues).map(o=>o.id),[step.answer]);
  if(clues.length>1)clues.forEach((_,i)=>assert.ok(fits(clues.filter((__,j)=>j!==i)).length>1,'every clue is needed'));
  assert.equal(clues.length,[1,2,2,3][level-1]);assert.equal(clues.some(clue=>clue.includes('않')),level>=3);
  assert.equal(new Set(step.options.map(o=>o.art.wear.join(''))).size,step.options.length,'children look different');
 });
});
test('reviewed banks are large enough and every inference set stays on one type',()=>{
 const b=tracks.TRACK_BANKS;
 assert.ok(b.relations.reduce((n,r)=>n+r.pairs.length,0)>=30);assert.ok(b.causes.length+b.nexts.length>=30);assert.ok(b.sequences.length>=10);
 for(const relation of b.relations)for(const pair of relation.pairs)assert.ok(!relation.wrong.includes(pair.b));
 for(const id of TRACK_IDS.filter(id=>TRACKS[id].group==='inference'))every(id,step=>assert.ok(step.skillId.startsWith(`think.${id.slice(6)}.`)),20);
});
test('level rules never look at time: calculation moves on two good days or two weak sets, the others on streaks',()=>{
 const {nextTrack,defaultTrack}=tracks,good={scored:5,independent:4,usedModel:false},weak={scored:5,independent:2,usedModel:true};
 let t=defaultTrack('math-ladder');assert.equal(t.level,3);
 let r=nextTrack('math-ladder',t,good,'2026-12-07');assert.equal(r.change,null);
 r=nextTrack('math-ladder',r.track,good,'2026-12-07');assert.equal(r.change,null,'two good sets on the same day are not enough');
 r=nextTrack('math-ladder',r.track,{scored:5,independent:3,usedModel:false},'2026-12-08');assert.equal(r.change,null);
 r=nextTrack('math-ladder',r.track,good,'2026-12-09');assert.equal(r.change,'up');assert.equal(r.track.level,4);assert.ok(r.track.fresh);
 r=nextTrack('math-ladder',r.track,weak,'2026-12-10');assert.equal(r.change,null);
 r=nextTrack('math-ladder',r.track,{scored:5,independent:3,usedModel:false},'2026-12-10');
 r=nextTrack('math-ladder',r.track,weak,'2026-12-11');assert.equal(r.change,null,'weak sets must be in a row');
 r=nextTrack('math-ladder',r.track,weak,'2026-12-11');assert.equal(r.change,'down');assert.equal(r.track.level,3);assert.equal(r.track.best,4);
 let top={...defaultTrack('math-ladder'),level:7,good:'2026-12-01'};assert.equal(nextTrack('math-ladder',top,good,'2026-12-02').track.level,7);
 let a=defaultTrack('think-analogy');const clean={scored:2,independent:2,usedModel:false},shown={scored:2,independent:0,usedModel:true};
 for(let i=0;i<2;i++){r=nextTrack('think-analogy',a,clean,'d');a=r.track;assert.equal(r.change,null);}
 r=nextTrack('think-analogy',a,clean,'d');assert.equal(r.change,'up');a=r.track;assert.equal(a.level,2);
 r=nextTrack('think-analogy',a,shown,'d');assert.equal(r.change,null);r=nextTrack('think-analogy',r.track,shown,'d');assert.equal(r.change,'down');assert.equal(r.track.level,1);
 r=nextTrack('think-analogy',r.track,shown,'d');r=nextTrack('think-analogy',r.track,shown,'d');assert.equal(r.track.level,1,'never below the first level');
});
test('server: a set needs the current level, moves the level by the rules, and stays idempotent after the level moved',()=>{
 let state=open(demoState(now));
 fails(()=>run(state,{...done(state,1,'math-ladder'),level:undefined},kid()),'INVALID_INPUT');
 fails(()=>run(state,done(state,1,'math-ladder',()=>'none',1,5),kid()),'QUOTE_CHANGED');
 fails(()=>run(state,{...done(state,1,'math-ladder'),level:9},kid()),'INVALID_INPUT');
 const old=lab.learningLabFor(state),legacy=content.buildLabLesson('math-calculation',old.settings,3);
 fails(()=>run(state,{type:'learning-lab/complete-child',runId:uuid(90),lessonId:'math-calculation',contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:old.settingsVersion,childVersion:lab.labChildFor(state).version,settings:old.settings,seed:3,answers:legacy.steps.map(s=>({stepId:s.id,value:s.answer,attempts:1,help:'none'})),level:1},kid()),'INVALID_INPUT');
 // First set at a level opens with a worked example, so it is recorded as helped and not scored.
 const first=done(state,1,'math-ladder',(_,i)=>i===0?'model':'none');
 let result=run(state,first,kid());state=result.state;
 assert.equal(lab.labTrackFor(state,'math-ladder').level,3);assert.equal(lab.labTrackFor(state,'math-ladder').fresh,false);
 assert.equal(state.learningLab.runs.at(-1).level,3);assert.equal(state.learningLab.runs.at(-1).levelAfter,3);
 const next=done(state,2,'math-ladder');state=run(state,next,kid('2026-12-08T04:00:00.000Z')).state;
 assert.equal(lab.labTrackFor(state,'math-ladder').level,4);assert.equal(state.learningLab.runs.at(-1).levelAfter,4);
 // The same request again is recognised although the level has moved on; a different one at the old level is stale.
 assert.equal(run(state,next,kid('2026-12-08T04:01:00.000Z')).result.message,'이미 기록한 활동이에요.');
 fails(()=>run(state,done(state,3,'math-ladder',()=>'none',3,3),kid()),'QUOTE_CHANGED');
 // Inference: the first question is always the example; hint ③ twice in a row steps down, never below 1.
 for(let i=0;i<3;i++)state=run(state,done(state,10+i,'think-analogy',(_,j)=>j===0?'model':'none'),kid()).state;
 assert.equal(lab.labTrackFor(state,'think-analogy').level,2);
 for(let i=0;i<2;i++)state=run(state,done(state,20+i,'think-analogy',()=>'model'),kid()).state;
 assert.equal(lab.labTrackFor(state,'think-analogy').level,1);
 // Hint ① and ② count as help (no step up) but not as "needed the answer".
 for(let i=0;i<3;i++)state=run(state,done(state,30+i,'think-odd',(_,j)=>j===0?'model':'hint'),kid()).state;
 assert.equal(lab.labTrackFor(state,'think-odd').level,1);assert.equal(lab.labTrackFor(state,'think-odd').sets,3);
});
test('server: only a guardian sets a level, and the guardian preview may try any level without moving the child',()=>{
 let state=open(demoState(now));
 for(const role of ['child','giver'])fails(()=>run(state,{type:'learning-lab/set-level',lessonId:'math-ladder',level:5},ctx(role,'x')),'FORBIDDEN');
 fails(()=>run(state,{type:'learning-lab/set-level',lessonId:'math-calculation',level:1}),'INVALID_INPUT');
 fails(()=>run(state,{type:'learning-lab/set-level',lessonId:'math-ladder',level:8}),'INVALID_INPUT');
 state=run(state,{type:'learning-lab/set-level',lessonId:'math-ladder',level:5}).state;
 assert.deepEqual({...lab.labTrackFor(state,'math-ladder')},{level:5,best:5,sets:0,fresh:true,low:0,streak:0,model:0});
 const current=lab.learningLabFor(state),lesson=content.buildLabLesson('think-clue',current.settings,4,4);
 state=run(state,{type:'learning-lab/complete-preview',runId:uuid(50),lessonId:'think-clue',contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,settings:current.settings,seed:4,level:4,answers:lesson.steps.map(s=>({stepId:s.id,value:s.answer,attempts:1,help:'none'}))}).state;
 assert.equal(state.learningLab.previews.at(-1).level,4);assert.equal(lab.labTrackFor(state,'think-clue').level,1);assert.equal(state.learningLab.tracks['think-clue'],undefined);
});
test('older activities build exactly as before and their stored records keep matching',()=>{
 const state=open(demoState(now),['math-calculation']),current=lab.learningLabFor(state),lesson=content.buildLabLesson('math-calculation',current.settings,17);
 assert.equal(lesson.steps.length,6);assert.deepEqual(content.buildLabLesson('math-calculation',current.settings,17,5),lesson);
 const action={type:'learning-lab/complete-child',runId:uuid(70),lessonId:'math-calculation',contentVersion:content.LAB_CONTENT_VERSION,settingsVersion:current.settingsVersion,childVersion:lab.labChildFor(state).version,settings:current.settings,seed:17,answers:lesson.steps.map(s=>({stepId:s.id,value:s.answer,attempts:1,help:'none'}))};
 const after=run(state,action,kid()).state,record=after.learningLab.runs.at(-1);
 assert.ok(!('level' in record));assert.ok(record.completionKey.endsWith(']]]'),'no level is appended to an older key');assert.equal(run(after,action,kid()).result.message,'이미 기록한 활동이에요.');
});
test('today card follows the week of the plan: calculation Mon/Wed/Fri, inference then thinking Tue/Thu, rest at the weekend',()=>{
 const state=open(demoState(now)),snap={state,me:{id:'tablet',name:'연준',role:'child'},members:[],familyId:'f',revision:1};
 const at=day=>labToday(snap,`2026-12-${day}T04:00:00.000Z`).map(job=>job.lessonId);
 // Calculation days take turns: ladder on Monday, bundles on Wednesday, times tables on Friday.
 assert.deepEqual(['07','09','11'].map(day=>at(day)),[['math-ladder'],['math-bundle'],['math-times']]);
 for(const day of ['08','10']){const [first,second]=at(day);assert.equal(TRACKS[first].group,'inference');assert.equal(TRACKS[second].group,'thinking');}
 assert.deepEqual(at('12'),[]);assert.deepEqual(at('13'),[]);
 // Late Sunday evening in UTC is already Monday in Korea.
 assert.deepEqual(labToday(snap,'2026-12-06T16:00:00.000Z').map(job=>job.lessonId),['math-ladder']);
});
function fixture(role='child',lessonIds=[...TRACK_IDS]){
 let state=open(demoState(now),lessonIds);const actions=[];
 let snapshot={state,me:role==='child'?{id:'tablet',name:'연준',role:'child'}:{id:'dad',name:'아빠',role:'admin'},members:[],familyId:'family',revision:1};
 const coach={view:()=>({phase:'idle',available:null,message:'',messages:[],turns:0}),check:async()=>{},startRecording:async()=>{},finishRecording:async()=>{},sendText:async()=>{},leave(){}};
 const c=new LearningLabController({snapshot:()=>snapshot,render(){},toast(){},coach,perform:async action=>{actions.push(structuredClone(action));snapshot={...snapshot,state:applyAction(snapshot.state,action,{actor:snapshot.me,now:new Date().toISOString(),newId:()=>crypto.randomUUID(),random:()=>.1}).state};return true;}});
 return {c,actions,html:()=>c.render(snapshot),click:(a,extra={})=>c.handleClick({dataset:{labAction:a,...extra}}),submit:value=>c.handleSubmit({dataset:{labForm:'answer'},elements:[],__value:value}),get snapshot(){return snapshot;}};
}
const lead=html=>html.match(/class="think-option[^"]* lead[^"]*" data-lab-action="think-pick" data-option-id="([^"]+)"/)?.[1];
test('screen: an inference set opens with a worked example, then unlocks answers only after the question and every clue were touched',async()=>{
 const f=fixture();await f.click('start',{lessonId:'think-clue'});let html=f.html();
 assert.match(html,/모모가 먼저 풀어 볼게요/);assert.match(html,/data-lab-action="think-walk"/);assert.doesNotMatch(html,/think-option[^>]*lead/);
 assert.doesNotMatch(html,/타이머|초 남|제한 시간/);
 await f.click('think-walk');await f.click('think-walk');html=f.html();const shown=lead(html);assert.ok(shown,'the example ends with the answer lit');
 // Only the lit answer can be pressed in the example.
 const other=[...html.matchAll(/data-option-id="(o\d)"/g)].map(m=>m[1]).find(id=>id!==shown);await f.click('think-pick',{optionId:other});assert.doesNotMatch(f.html(),/data-lab-action="next"/);
 await f.click('think-pick',{optionId:shown});await f.click('next');html=f.html();
 // Second question: locked until "what are we looking for" and each clue are touched.
 assert.match(html,/data-lab-action="think-ask"/);assert.match(html,/① 무엇을 찾나요/);
 const ids=[...html.matchAll(/data-lab-action="think-pick" data-option-id="(o\d)"/g)].map(m=>m[1]);
 await f.click('think-pick',{optionId:ids[0]});assert.doesNotMatch(f.html(),/think-check/);
 await f.click('think-ask');const clues=(f.html().match(/data-lab-action="think-clue"/g)||[]).length;assert.ok(clues>=1);
 for(let i=0;i<clues;i++)await f.click('think-clue',{index:String(i)});
 assert.equal((f.html().match(/think-clue used/g)||[]).length,clues,'used clues stay on screen, dimmed');
 // Picking asks "does it fit the clues?" before it counts; hints come in three steps and are recorded.
 await f.click('think-pick',{optionId:ids[0]});assert.match(f.html(),/이 답이 단서에 맞나요/);await f.click('think-unpick');
 await f.click('think-hint');assert.match(f.html(),/👀/);await f.click('think-hint');assert.match(f.html(),/한 단계 더 보기|같이 답 보기/);await f.click('think-hint');
 const answer=lead(f.html());assert.ok(answer);await f.click('think-pick',{optionId:answer});await f.click('next');
 // Third question solved alone after the routine.
 await f.click('think-ask');for(let i=0;i<3;i++)await f.click('think-clue',{index:String(i)});
 html=f.html();const options=[...html.matchAll(/data-lab-action="think-pick" data-option-id="(o\d)"/g)].map(m=>m[1]);
 for(const id of options){await f.click('think-pick',{optionId:id});await f.click('think-check');if(f.html().includes('data-lab-action="next"'))break;assert.match(f.html(),/아직이에요\. 괜찮아요/);}
 await f.click('next');
 assert.equal(f.actions.length,1);const sent=f.actions[0];
 assert.equal(sent.level,1);assert.deepEqual(sent.answers.map(a=>a.help).slice(0,2),['model','model']);
 assert.match(f.html(),/끝까지 해냈어요/);
 // One inference set a day: the other inference cards rest, the rest stay open.
 await f.click('back');html=f.html();
 assert.match(html,/data-lesson-id="think-why" disabled/);assert.match(html,/내일 또 해요/);assert.doesNotMatch(html,/data-lesson-id="math-ladder" disabled/);
});
test('screen: a wrong sum gets a pointed nudge, never a penalty, and the guardian sees and sets levels',async()=>{
 assert.match(calcSlip('47 + 38 = ?','75'),/십 하나를 더 올려/);assert.match(calcSlip('62 − 28 = ?','44'),/십의 자리가 하나 줄어요/);
 assert.match(calcSlip('62 − 28 = ?','46'),/빌려 와요/);assert.match(calcSlip('47 + 38 = ?','55'),/십의 자리도 더해요/);assert.equal(calcSlip('63 − 28 = ?','35'),'');assert.equal(calcSlip('45 + □ = 72','3'),'');
 const g=fixture('admin');let html=g.html();
 assert.match(html,/연준이?의 단계|의 단계/);assert.equal((html.match(/data-lab-action="set-level"/g)||[]).length,12);assert.equal((html.match(/data-preview-level/g)||[]).length,12);
 await g.c.handleClick({dataset:{labAction:'set-level',trackId:'math-ladder'},closest:()=>({querySelector:()=>({value:'6'})})});
 assert.deepEqual(g.actions.at(-1),{type:'learning-lab/set-level',lessonId:'math-ladder',level:6});assert.equal(lab.labTrackFor(g.snapshot.state,'math-ladder').level,6);
 const k=fixture('child',['math-ladder']);assert.doesNotMatch(k.html(),/set-level|data-preview-level/);await k.c.handleClick({dataset:{labAction:'set-level',trackId:'math-ladder'},closest:()=>({querySelector:()=>({value:'1'})})});assert.equal(k.actions.length,0);
});
test('moving up a level asks the star rules once for that level; staying, going down or a missing claim port asks nothing',async()=>{
 const calls=[],renders=[];
 const host={snapshot:()=>null,render(){renders.push(1);},toast(){},coach:{},perform:async()=>true,claim:async(...a)=>{calls.push(a);return {status:'paid',stars:1,later:2};}};
 const c=new LearningLabController(host),session=id=>({child:true,lesson:{id,title:'계산 사다리'}});
 const up=session('math-ladder');c.session=up;
 c.claimLevelUp(up,{level:3,levelAfter:4});await new Promise(r=>setTimeout(r,0));
 assert.equal(calls.length,1);assert.equal(calls[0][0],'level-up');assert.equal(calls[0][1],'math-ladder-L4');assert.ok(calls[0][2].endsWith('4단계'));
 assert.equal(up.bonus.length,2);assert.ok(up.bonus[0].includes('별 1개'));assert.ok(up.bonus[1].includes('칭찬과 함께'));assert.equal(renders.length,1);
 c.claimLevelUp(session('math-ladder'),{level:3,levelAfter:3});c.claimLevelUp(session('math-ladder'),{level:3,levelAfter:2});
 c.claimLevelUp(session('math-calculation'),{level:1,levelAfter:2});c.claimLevelUp({...session('math-ladder'),child:false},{level:1,levelAfter:2});
 assert.equal(calls.length,1);
 // A rule that is off answers with no stars: nothing is shown.
 host.claim=async()=>({status:'none',stars:0});const quiet=session('math-ladder');c.claimLevelUp(quiet,{level:1,levelAfter:2});await new Promise(r=>setTimeout(r,0));
 assert.equal(quiet.bonus,undefined);
 const plain=new LearningLabController({...host,claim:undefined});plain.claimLevelUp(session('math-ladder'),{level:1,levelAfter:2});
});
