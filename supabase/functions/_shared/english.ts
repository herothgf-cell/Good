/** The child's own English path (plan/v1/02): placement, adaptive phonics sessions, spaced review and the word book.
 * Sessions are rebuilt on the server from the saved state and the Korean day, so a device can only report answers
 * to the steps it was really given. Stars are not decided here: the device claims them through the earn rules. */
import {DomainError,dayKey,type State,type Context,type Result} from './domain.ts';
import {PHONICS_UNITS,getPhonicsUnit,type PhonicsUnit,type PhonicsWord} from './phonics-curriculum.ts';
import {ENGLISH_BANDS,PLACEMENT_BANK,TALK_SCENES,TALK_TURNS,type EnglishBand} from './english-bank.ts';
import {labChildLessons} from './learning-lab.ts';

/** A word in the word book. r/s/w: read it, said it in a talk, spelled it without looking. d: next review day, n: how many reviews passed. */
export interface EnglishWord {u:string;t:string;n:number;d?:string;r?:1;s?:1;w?:1;}
export interface EnglishUnit {status:'learning'|'mastered'|'skipped';checked?:true;offset:number;seenAll?:true;good:string[];tally?:{day:string;ok:number;total:number};weak:number;support?:true;at?:string;}
export interface EnglishPlacement {status:'pending'|'active'|'done';band:number;round:number;day?:string;today:number;
 results:{band:string;correct:number;total:number;day:string}[];startUnit?:string;by?:'child'|'guardian';doneAt?:string;}
export interface EnglishRun {id:string;day:string;kind:'check'|'lesson'|'review'|'placement';unit:string;ok:number;total:number;}
export interface EnglishTalk {id:string;day:string;scene:string;turns:number;picks:number;words:string[];}
export interface EnglishState {version:number;unit:string;finished?:true;placement:EnglishPlacement;units:Record<string,EnglishUnit>;words:Record<string,EnglishWord>;runs:EnglishRun[];talks:EnglishTalk[];}
export type EnglishAction =
 | {type:'english/placement';runId:string;band:number;round:number;answers:EnglishAnswer[]}
 | {type:'english/complete-session';runId:string;key:string;answers:EnglishAnswer[]}
 | {type:'english/complete-talk';talkId:string;scene:string;turns:number;picks:number;words:string[]}
 | {type:'english/set-unit';unitId:string;version:number}
 | {type:'english/reset-placement';version:number};
export const ENGLISH_ACTIONS=['english/placement','english/complete-session','english/complete-talk','english/set-unit','english/reset-placement'] as const;

export const REVIEW_DAYS=[1,3,7,14] as const;
/** Assumed values from the plan; change here only. */
export const MASTERY={ratio:0.8,days:2,weakRatio:0.5,weakRuns:2,placementPass:3,placementBandsPerDay:2} as const;
const SOURCE_UNITS=PHONICS_UNITS.filter(unit=>unit.origin==='source');
function fail(code:string,message:string):never {throw new DomainError(code,message);}

export function addDays(day:string,count:number):string {
 const date=new Date(`${day}T00:00:00.000Z`);date.setUTCDate(date.getUTCDate()+count);return date.toISOString().slice(0,10);
}
export function bandOf(unitId:string):EnglishBand|undefined {return ENGLISH_BANDS.find(band=>band.units.includes(unitId));}
function freshPlacement(round=0):EnglishPlacement {return {status:'pending',band:0,round,today:0,results:[]};}
/** Isolated snapshot. A family without English state starts at the unit the guardian last chose for phonics. */
export function englishFor(state:State):EnglishState {
 if(state.english)return structuredClone(state.english);
 const chosen=getPhonicsUnit(state.learningLab?.settings.phonicsUnit??'01');
 return {version:0,unit:chosen?.origin==='source'?chosen.id:'01',placement:freshPlacement(),units:{},words:{},runs:[],talks:[]};
}
export const englishOpen=(state:State):boolean=>labChildLessons(state).includes('english-phonics');
export const talkOpen=(state:State):boolean=>labChildLessons(state).includes('english-conversation');

// ---------- deterministic helpers ----------
function hash(text:string):number {let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function shuffled<T>(items:readonly T[],seed:string):T[] {
 const copy=[...items];let state=hash(seed)||1;
 for(let i=copy.length-1;i>0;i--){state^=state<<13;state>>>=0;state^=state>>>17;state^=state<<5;state>>>=0;const j=state%(i+1);[copy[i],copy[j]]=[copy[j]!,copy[i]!];}
 return copy;
}
const VOWELS=['a','e','i','o','u'];
const lettersFor=(word:string,seed:string,own=false):string[]=>own?shuffled([...new Set(word)],seed):[...new Set([...word,...VOWELS])].sort();

// ---------- steps ----------
export interface EnglishStepBase {id:string;word:string;meaning:string;icon:string;unit:string;audio?:{unit:string;item:string};review?:true;novel?:true;}
export type EnglishStep = EnglishStepBase & (
 | {kind:'listen'}
 | {kind:'read'}
 | {kind:'spell';show:boolean;hear:boolean;answer:string;letters:string[]}
 | {kind:'pick';by:'sound'|'meaning';answer:string;options:string[]}
 | {kind:'sentence';text:string;translation:string}
 | {kind:'meaning';text:string;answer:string;options:string[]});
export interface EnglishSession {kind:'check'|'lesson'|'review'|'placement';unit:string;title:string;steps:EnglishStep[];key:string;newWords:string[];support:boolean;}
export interface EnglishAnswer {id:string;value?:string;tries:number;help?:true;skip?:true;}
export type EnglishOutcome='independent'|'helped'|'wrong'|'done';
const graded=(step:EnglishStep):step is Extract<EnglishStep,{answer:string}>=>step.kind==='spell'||step.kind==='pick'||step.kind==='meaning';
const keyOf=(kind:string,unit:string,steps:EnglishStep[]):string=>`${kind}:${unit}:${hash(steps.map(step=>step.id).join(',')).toString(36)}:${steps.length}`;

function wordStep(unit:PhonicsUnit,index:number):EnglishStepBase {
 const word=unit.words[index]!;return {id:'',word:word.word,meaning:word.meaning,icon:word.icon,unit:unit.id,audio:{unit:unit.id,item:`word-${index}`}};
}
function lookup(word:string,unitId?:string):{unit:PhonicsUnit;index:number}|undefined {
 for(const unit of unitId?[getPhonicsUnit(unitId)].filter(Boolean) as PhonicsUnit[]:PHONICS_UNITS){const index=unit.words.findIndex(item=>item.word===word);if(index>=0)return {unit,index};}
 return undefined;
}
function meaningPick(base:EnglishStepBase,unit:PhonicsUnit,seed:string):EnglishStep {
 const others=shuffled(unit.words.filter(item=>item.word!==base.word).map(item=>item.word),seed).slice(0,2);
 return {...base,id:`pick-${base.word}`,kind:'pick',by:'meaning',answer:base.word,options:shuffled([base.word,...others],seed+'/o')};
}
const spellStep=(base:EnglishStepBase,seed:string,opts:{show?:boolean;hear?:boolean;own?:boolean}={}):EnglishStep=>
 ({...base,id:`${opts.show?'copy':'spell'}-${base.word}`,kind:'spell',show:!!opts.show,hear:!!opts.hear,answer:base.word.toLowerCase(),letters:lettersFor(base.word.toLowerCase(),seed,!!opts.own)});

/** Words whose review day has come, oldest first. */
export function dueWords(english:EnglishState,day:string):string[] {
 return Object.entries(english.words).filter(([,word])=>word.d!==undefined&&word.d<=day).sort((a,b)=>a[1].d!.localeCompare(b[1].d!)||a[0].localeCompare(b[0])).map(([word])=>word);
}
function reviewSteps(english:EnglishState,day:string,count:number,skip:string[]):EnglishStep[] {
 return dueWords(english,day).filter(word=>!skip.includes(word)).slice(0,count).flatMap(word=>{
  const found=lookup(word,english.words[word]!.u)??lookup(word);if(!found)return [];
  return [{...spellStep(wordStep(found.unit,found.index),`${day}/${word}`),id:`review-${word}`,review:true as const}];
 });
}
/** What the child does next. Null only when the course is finished and nothing is due today. */
export function buildEnglishSession(english:EnglishState,day:string):EnglishSession|null {
 const unit=getPhonicsUnit(english.unit);if(!unit)return null;
 if(english.finished){
  const steps=reviewSteps(english,day,4,[]);
  return steps.length?{kind:'review',unit:unit.id,title:'낱말 복습',steps,key:keyOf('review',unit.id,steps),newWords:[],support:false}:null;
 }
 const record=english.units[unit.id];
 if(!record?.checked){
  // Quick check on entering a unit: read two words, spell two words, no sound and no help.
  const picked=shuffled(unit.words.map((_,index)=>index),`check/${unit.id}/${english.placement.round}`).slice(0,4);
  const steps=picked.map((index,order)=>{const base=wordStep(unit,index);return order<2?meaningPick(base,unit,`check/${base.word}`):spellStep(base,`check/${base.word}`);});
  return {kind:'check',unit:unit.id,title:'빠른 확인',steps,key:keyOf('check',unit.id,steps),newWords:[],support:false};
 }
 const offset=record.offset<unit.words.length?record.offset:0,support=record.support===true;
 const indexes=[offset,offset+1].filter(index=>index<unit.words.length),fresh=indexes.map(index=>wordStep(unit,index)),seed=`${day}/${unit.id}/${offset}`;
 // Two review words open a session; four when many are waiting, so the list cannot grow without end.
 const steps:EnglishStep[]=[...reviewSteps(english,day,dueWords(english,day).length>=8?4:2,fresh.map(item=>item.word))];
 for(const base of fresh){
  steps.push({...base,id:`listen-${base.word}`,kind:'listen'},{...base,id:`read-${base.word}`,kind:'read'},spellStep(base,seed,{show:true,own:true}));
 }
 for(const base of fresh)steps.push(meaningPick(base,unit,seed));
 for(const base of fresh)steps.push(spellStep(base,seed,support?{show:true,own:true}:{}));
 // In support mode the last two spellings are a second guided copy; give them their own ids.
 if(support){let seen=new Set<string>();for(const step of steps){if(seen.has(step.id))step.id=step.id.replace('copy-','again-');seen.add(step.id);}}
 if(offset+2>=unit.words.length){
  const base:EnglishStepBase={id:'',word:unit.sentence.text,meaning:unit.sentence.meaning,icon:'📖',unit:unit.id,audio:{unit:unit.id,item:'sentence'}};
  const others=shuffled(SOURCE_UNITS.filter(other=>other.id!==unit.id).map(other=>other.sentence.meaning),seed).slice(0,2);
  steps.push({...base,id:`sentence-${unit.id}`,kind:'sentence',text:unit.sentence.text,translation:unit.sentence.meaning},
   {...base,id:`meaning-${unit.id}`,kind:'meaning',text:unit.sentence.text,answer:unit.sentence.meaning,options:shuffled([unit.sentence.meaning,...others],seed+'/m')});
 }
 return {kind:'lesson',unit:unit.id,title:`${unit.number}단원 · ${unit.pattern}`,steps,key:keyOf('lesson',unit.id,steps),newWords:fresh.map(item=>item.word),support};
}
/** Four items for one band: two heard words to find among look-alikes, two heard words to spell. One taught and one novel word each. */
export function buildPlacementSession(bandIndex:number,round:number):EnglishSession {
 const band=ENGLISH_BANDS[bandIndex];if(!band)throw new Error('구간을 확인해 주세요.');
 const order=shuffled(band.units,`placement/${band.id}/${round}`),unit=(index:number)=>PLACEMENT_BANK.find(item=>item.unit===order[index%order.length])!;
 const base=(item:{unit:string},word:string,novel:boolean):EnglishStepBase=>{
  const found=novel?undefined:lookup(word,item.unit);
  return {id:'',word,meaning:found?found.unit.words[found.index]!.meaning:'',icon:found?found.unit.words[found.index]!.icon:'✨',unit:item.unit,audio:{unit:'placement',item:word},...(novel?{novel:true as const}:{})};
 };
 const [a,b,c,d]=[unit(0),unit(1),unit(2),unit(3)],seed=`placement/${band.id}/${round}`;
 const pick=(item:typeof a,words:readonly [string,string,string],novel:boolean):EnglishStep=>({...base(item,words[0],novel),id:`place-pick-${words[0]}`,kind:'pick',by:'sound',answer:words[0],options:shuffled(words,seed+words[0])});
 const spell=(item:typeof a,word:string,novel:boolean):EnglishStep=>({...spellStep(base(item,word,novel),seed,{hear:true}),id:`place-spell-${word}`});
 const steps=[pick(a,a.pick,false),pick(b,b.novelPick,true),spell(c,c.spell,false),spell(d,d.novelSpell,true)];
 return {kind:'placement',unit:band.units[0]!,title:'모모와 낱말 탐험',steps,key:keyOf('placement',band.id,steps),newWords:[],support:false};
}

/** Validates the device's report against the rebuilt steps. Tests (check, placement) allow one try and no help. */
export function gradeEnglish(session:EnglishSession,answers:unknown):EnglishOutcome[] {
 if(!Array.isArray(answers)||answers.length!==session.steps.length)fail('INVALID_INPUT','활동의 모든 단계를 확인해 주세요.');
 const test=session.kind==='check'||session.kind==='placement';
 return session.steps.map((step,index)=>{
  const answer=(answers as EnglishAnswer[])[index];
  if(!answer||typeof answer!=='object'||Array.isArray(answer)||Object.keys(answer).some(key=>!['id','value','tries','help','skip'].includes(key))||answer.id!==step.id)fail('INVALID_INPUT','활동 단계를 확인해 주세요.');
  if(!Number.isInteger(answer.tries)||answer.tries<1||answer.tries>30)fail('INVALID_INPUT','시도 횟수를 확인해 주세요.');
  if((answer.help!==undefined&&answer.help!==true)||(answer.skip!==undefined&&answer.skip!==true))fail('INVALID_INPUT','도움 기록을 확인해 주세요.');
  if(answer.value!==undefined&&(typeof answer.value!=='string'||answer.value.length>80))fail('INVALID_INPUT','답을 확인해 주세요.');
  if(!graded(step)){if(answer.value!==undefined||answer.skip)fail('INVALID_INPUT','연습 단계에는 답이 없어요.');return answer.help?'helped':'done';}
  const right=answer.value===step.answer;
  if(test){if(answer.tries!==1||answer.help||answer.skip)fail('INVALID_INPUT','확인 문제는 한 번만 답해요.');return right?'independent':'wrong';}
  if(answer.skip){if(!answer.help||answer.value!==undefined)fail('INVALID_INPUT','도움을 본 뒤에 넘어갈 수 있어요.');return 'wrong';}
  if(!right)fail('INVALID_INPUT','답을 확인해 주세요.');
  const guided=step.kind==='spell'&&step.show;
  return answer.tries===1&&!answer.help&&!guided?'independent':'helped';
 });
}

// ---------- state changes ----------
function unitRecord(english:EnglishState,id:string):EnglishUnit {return english.units[id]??={status:'learning',offset:0,good:[],weak:0};}
function wordRecord(english:EnglishState,word:string,unit:string,day:string):EnglishWord {const item=english.words[word]??={u:unit,t:day,n:0};item.t=day;return item;}
/** Move to the next unit that is not already known. */
function advance(english:EnglishState):void {
 const at=SOURCE_UNITS.findIndex(unit=>unit.id===english.unit);
 const next=SOURCE_UNITS.slice(at+1).find(unit=>!['mastered','skipped'].includes(english.units[unit.id]?.status??''));
 if(next)english.unit=next.id;else english.finished=true;
}
/** Start the course at a unit: earlier units without a record count as already known. */
function startAt(english:EnglishState,unitId:string,day:string):void {
 const target=getPhonicsUnit(unitId);if(!target||target.origin!=='source')fail('INVALID_INPUT','시작 단원을 확인해 주세요.');
 for(const unit of SOURCE_UNITS){if(unit.number<target!.number&&!english.units[unit.id])english.units[unit.id]={status:'skipped',checked:true,offset:0,good:[],weak:0,at:day};}
 english.unit=unitId;delete english.finished;
}
/** Teach a unit from its first word, whatever was recorded for it before. */
function teachFrom(english:EnglishState,unitId:string,day:string):void {
 startAt(english,unitId,day);english.units[unitId]={status:'learning',checked:true,offset:0,good:[],weak:0};
}
function uuid(value:unknown):asserts value is string {if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))fail('INVALID_INPUT','요청 번호를 확인해 주세요.');}
const exact=(action:object,keys:string[]):void=>{if(Object.keys(action).some(key=>!keys.includes(key)))fail('INVALID_INPUT','요청 항목을 확인해 주세요.');};
function passReview(word:EnglishWord,day:string):void {
 word.n=Math.min(word.n+1,REVIEW_DAYS.length);if(word.n>=REVIEW_DAYS.length)delete word.d;else word.d=addDays(day,REVIEW_DAYS[word.n]!);
}
function keepRun(english:EnglishState,run:EnglishRun):void {english.runs=[...english.runs,run].slice(-40);}

export function applyEnglishAction(state:State,action:EnglishAction,ctx:Context):Result {
 const role=ctx.actor?.role,english=englishFor(state),day=dayKey(ctx.now);
 const guardian=action.type==='english/set-unit'||action.type==='english/reset-placement';
 if(role!==(guardian?'admin':'child'))fail('FORBIDDEN','이 작업을 할 권한이 없어요. 보호자에게 요청해 주세요.');
 if(!guardian&&!(action.type==='english/complete-talk'?talkOpen(state):englishOpen(state)))fail('LEARNING_UNPUBLISHED','보호자가 아직 이 학습을 열지 않았어요.');
 const save=(result:Result):Result=>{english.version++;state.english=english;return result;};
 switch(action.type){
  case 'english/placement': {
   exact(action,['type','runId','band','round','answers']);uuid(action.runId);
   if(english.runs.some(run=>run.id===action.runId))return {message:'이미 기록한 탐험이에요.'};
   const placement=english.placement;
   if(placement.status==='done')fail('QUOTE_CHANGED','낱말 탐험은 이미 끝났어요.');
   if(action.band!==placement.band||action.round!==placement.round)fail('QUOTE_CHANGED','탐험이 바뀌었어요. 처음 화면에서 다시 시작해 주세요.');
   const today=placement.day===day?placement.today:0;
   if(today>=MASTERY.placementBandsPerDay)fail('DAILY_LIMIT','오늘 탐험은 여기까지예요. 내일 이어서 해요.');
   const session=buildPlacementSession(placement.band,placement.round),outcomes=gradeEnglish(session,action.answers),band=ENGLISH_BANDS[placement.band]!;
   const correct=outcomes.filter(outcome=>outcome==='independent').length;
   placement.results=[...placement.results,{band:band.id,correct,total:outcomes.length,day}].slice(-10);placement.day=day;placement.today=today+1;
   keepRun(english,{id:action.runId,day,kind:'placement',unit:band.units[0]!,ok:correct,total:outcomes.length});
   const ahead=(unitId:string):boolean=>getPhonicsUnit(unitId)!.number>getPhonicsUnit(english.unit)!.number||english.runs.every(run=>run.kind==='placement');
   const finish=(unitId:string,teach:boolean):Result=>{placement.status='done';placement.startUnit=unitId;placement.by='child';placement.doneAt=day;if(teach)teachFrom(english,unitId,day);else if(ahead(unitId))startAt(english,unitId,day);return save({message:'탐험 끝! 여기서부터 같이 하자.'});};
   if(correct<MASTERY.placementPass){
    const wrong=session.steps.filter((_,index)=>outcomes[index]!=='independent').map(step=>step.unit).sort();
    return finish(wrong[0]??band.units[0]!,true);
   }
   if(placement.band+1>=ENGLISH_BANDS.length)return finish(ENGLISH_BANDS.at(-1)!.units[0]!,false);
   placement.status='active';placement.band++;
   // Until the game ends the course waits at the first unit not yet shown to be known.
   if(ahead(ENGLISH_BANDS[placement.band]!.units[0]!))startAt(english,ENGLISH_BANDS[placement.band]!.units[0]!,day);
   return save({message:placement.today>=MASTERY.placementBandsPerDay?'오늘 탐험은 여기까지! 내일 이어서 해요.':'잘했어요! 다음 섬으로 가요.'});
  }
  case 'english/complete-session': {
   exact(action,['type','runId','key','answers']);uuid(action.runId);
   if(english.runs.some(run=>run.id===action.runId))return {message:'이미 기록한 활동이에요.',learningRunId:action.runId};
   const session=buildEnglishSession(english,day);
   if(!session||typeof action.key!=='string'||action.key!==session.key)fail('QUOTE_CHANGED','학습이 바뀌었어요. 처음 화면에서 다시 시작해 주세요.');
   const outcomes=gradeEnglish(session!,action.answers),unit=getPhonicsUnit(session!.unit)!;
   const outcome=(id:string)=>outcomes[session!.steps.findIndex(step=>step.id===id)];
   let ok=0,total=0,message='끝까지 해냈어요!';
   for(const [index,step] of session!.steps.entries()){
    if(!step.review)continue;
    const word=wordRecord(english,step.word,step.unit,day);
    if(outcomes[index]==='independent'){word.w=1;passReview(word,day);}
    else{word.n=0;word.d=addDays(day,REVIEW_DAYS[0]);}
   }
   if(session!.kind==='check'){
    ok=outcomes.filter(item=>item==='independent').length;total=outcomes.length;
    const record=unitRecord(english,unit.id);record.checked=true;
    if(ok===total){
     record.status='skipped';record.at=day;
     // Known words still enter the review list, a little later than freshly learned ones.
     for(const item of unit.words){const word=wordRecord(english,item.word,unit.id,day);word.r=1;if(word.d===undefined&&word.n<REVIEW_DAYS.length){word.n=Math.max(word.n,1);word.d=addDays(day,REVIEW_DAYS[1]);}}
     advance(english);message='이미 잘 아는 단원이에요. 다음으로 넘어가요!';
    }else message='좋아요. 이 단원을 같이 배워 봐요.';
   }else if(session!.kind==='lesson'){
    const record=unitRecord(english,unit.id);
    for(const name of session!.newWords){
     const word=wordRecord(english,name,unit.id,day),read=outcome(`pick-${name}`),spell=outcome(`spell-${name}`);
     if(read==='independent')word.r=1;if(spell==='independent')word.w=1;
     if(word.d===undefined){if(word.n<REVIEW_DAYS.length)word.d=addDays(day,REVIEW_DAYS[word.n]!);}
     else if(word.d<=day&&spell==='independent')passReview(word,day);// meeting a due word again in its unit counts as its review
     for(const result of session!.support?[read]:[read,spell]){total++;if(result==='independent')ok++;}
    }
    if(session!.support){delete record.support;record.weak=0;}
    else{
     const tally=record.tally?.day===day?record.tally:{day,ok:0,total:0};tally.ok+=ok;tally.total+=total;record.tally=tally;
     if(tally.total>=4&&tally.ok/tally.total>=MASTERY.ratio&&!record.good.includes(day))record.good=[...record.good,day].slice(-MASTERY.days);
     record.weak=total>0&&ok/total<MASTERY.weakRatio?record.weak+1:0;
    }
    if(record.weak>=MASTERY.weakRuns){record.support=true;record.weak=0;message='조금 어려웠죠? 다음에는 더 천천히 같이 해요.';}
    else{record.offset+=2;if(record.offset>=unit.words.length){record.offset=0;record.seenAll=true;}}
    if(record.seenAll&&record.good.length>=MASTERY.days){record.status='mastered';record.at=day;advance(english);message=english.finished?'파닉스를 모두 끝냈어요! 정말 대단해요.':`${unit.number}단원을 끝냈어요! 다음 단원으로 가요.`;}
   }else{ok=outcomes.filter(item=>item==='independent').length;total=outcomes.length;}
   keepRun(english,{id:action.runId,day,kind:session!.kind,unit:unit.id,ok,total});
   return save({message,learningRunId:action.runId});
  }
  case 'english/complete-talk': {
   exact(action,['type','talkId','scene','turns','picks','words']);uuid(action.talkId);
   if(english.talks.some(talk=>talk.id===action.talkId))return {message:'이미 기록한 대화예요.',learningRunId:action.talkId};
   if(!TALK_SCENES.some(scene=>scene.id===action.scene))fail('INVALID_INPUT','대화 상황을 확인해 주세요.');
   if(!Number.isInteger(action.turns)||action.turns<1||action.turns>TALK_TURNS||!Number.isInteger(action.picks)||action.picks<0||action.picks>action.turns)fail('INVALID_INPUT','대화 기록을 확인해 주세요.');
   if(!Array.isArray(action.words)||action.words.length>8||new Set(action.words).size!==action.words.length)fail('INVALID_INPUT','대화에서 쓴 낱말을 확인해 주세요.');
   for(const name of action.words){
    const found=typeof name==='string'?lookup(name):undefined;if(!found)fail('INVALID_INPUT','대화에서 쓴 낱말을 확인해 주세요.');
    wordRecord(english,name,found!.unit.id,day).s=1;
   }
   english.talks=[...english.talks,{id:action.talkId,day,scene:action.scene,turns:action.turns,picks:action.picks,words:[...action.words]}].slice(-20);
   return save({message:'대화를 끝까지 했어요!',learningRunId:action.talkId});
  }
  case 'english/set-unit': {
   exact(action,['type','unitId','version']);
   if(action.version!==english.version)fail('QUOTE_CHANGED','영어 진도가 바뀌었어요. 최신 상태를 확인해 주세요.');
   if(typeof action.unitId!=='string')fail('INVALID_INPUT','시작 단원을 확인해 주세요.');
   // A unit the guardian points at is taught from its first word, without the entry check deciding to skip it.
   teachFrom(english,action.unitId,day);const target=getPhonicsUnit(action.unitId)!;
   for(const unit of SOURCE_UNITS)if(unit.number>target.number&&english.units[unit.id]?.status==='skipped'&&!Object.values(english.words).some(word=>word.u===unit.id))delete english.units[unit.id];
   if(english.placement.status!=='done')english.placement={...english.placement,status:'done',startUnit:action.unitId,by:'guardian',doneAt:day};
   return save({message:`${target.number}단원부터 시작하도록 정했어요.`});
  }
  case 'english/reset-placement': {
   exact(action,['type','version']);
   if(action.version!==english.version)fail('QUOTE_CHANGED','영어 진도가 바뀌었어요. 최신 상태를 확인해 주세요.');
   english.placement=freshPlacement(english.placement.round+1);
   return save({message:'낱말 탐험을 다시 열었어요. 배운 기록은 그대로예요.'});
  }
 }
}

// ---------- read models ----------
/** Today's English job for the child home. */
export function englishToday(state:State,now:string):{kind:'placement'|'session'|'rest';title:string;note:string;done:boolean} {
 const english=englishFor(state),day=dayKey(now),done=english.runs.some(run=>run.day===day&&run.kind!=='placement');
 const placement=english.placement;
 if(placement.status!=='done'&&!(placement.day===day&&placement.today>=MASTERY.placementBandsPerDay))
  return {kind:'placement',title:'낱말 탐험',note:placement.status==='active'?'어제 하던 탐험을 이어서 해요':'모모와 어디서부터 할지 찾아봐요',done:false};
 const session=buildEnglishSession(english,day);
 if(!session)return {kind:'rest',title:'파닉스',note:'오늘 복습할 낱말이 없어요',done:true};
 const unit=getPhonicsUnit(session.unit)!;
 return {kind:'session',title:session.kind==='review'?'낱말 복습':'파닉스',note:session.kind==='check'?`${unit.number}단원 빠른 확인`:session.kind==='review'?`복습 낱말 ${session.steps.length}개`:`${unit.number}단원 · 낱말 두 개`,done};
}
export interface WordBookEntry extends PhonicsWord {unit:string;met:boolean;read:boolean;said:boolean;written:boolean;due?:string;}
/** The word book: every course word by band and unit, with what the child has done with it so far. */
export function wordBook(state:State):{band:EnglishBand;units:{unit:PhonicsUnit;status:EnglishUnit['status']|'locked'|'current';words:WordBookEntry[]}[]}[] {
 const english=englishFor(state);
 return ENGLISH_BANDS.map(band=>({band,units:band.units.map(id=>{
  const unit=getPhonicsUnit(id)!,record=english.units[id];
  return {unit,status:!english.finished&&english.unit===id?'current' as const:record?.status==='mastered'||record?.status==='skipped'?record.status:'locked' as const,
   words:unit.words.map(item=>{const word=english.words[item.word];return {...item,unit:id,met:!!word,read:!!word?.r,said:!!word?.s,written:!!word?.w,...(word?.d?{due:word.d}:{})};})};
 })}));
}
/** Three or four course words for a talk: today's review words first, then words of the current unit. */
export function talkWords(state:State,now:string):string[] {
 const english=englishFor(state),day=dayKey(now),unit=getPhonicsUnit(english.unit);
 const known=Object.keys(english.words).filter(word=>english.words[word]!.u===english.unit);
 return [...new Set([...dueWords(english,day).slice(0,2),...known,...(unit?.words.map(item=>item.word)??[])])].slice(0,4);
}
/** Course words found in a sentence, for the "words you used" card. */
export function courseWordsIn(text:string):string[] {
 const tokens=new Set((text.toLowerCase().match(/[a-z]+/g)??[]));
 const all=new Set(PHONICS_UNITS.flatMap(unit=>unit.words.map(item=>item.word)));
 return [...tokens].filter(token=>all.has(token));
}
