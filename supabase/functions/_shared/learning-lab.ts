import {DomainError,dayKey,type State,type Context,type Result} from './domain.ts';
import {normalizeDictation} from './dictation-content.ts';
import {TRACKS,TRACK_IDS,isTrack,defaultTrack,nextTrack,type TrackId,type TrackState} from './math-tracks.ts';
import {LAB_CONTENT_VERSION,LAB_CATALOG,DEFAULT_LAB_SETTINGS,validateLabSettings,buildLabLesson,evaluateLabAnswers,normalizeLabAnswer,normalizeSpelling,normalizeOrder,
  type LabLessonId,type LabSettings,type LabAnswer,type LabEvaluation,type LabSkillResult,type LabLesson} from './learning-lab-content.ts';

export interface LabRun extends LabEvaluation {
  id:string;lessonId:LabLessonId;contentVersion:string;settingsVersion:number;settings:LabSettings;seed:number;
  actorId:string;actorName:string;completedAt:string;day:string;mode:'preview';stars:0;level?:number;
  /** Exact comparison key of bounded quiz metadata; never audio, chat or practice text. */
  completionKey?:string;
}
/** What the child may do on their own. Nothing is open until a guardian saves `enabled`. */
export interface LabChildSettings {enabled:boolean;lessonIds:LabLessonId[];dailyLimit:number;starsPerSession:number;version:number;}
/** A finished activity by the child. `star` follows the family's earn settings at that moment. */
export interface LabChildRun extends LabEvaluation {
  id:string;lessonId:LabLessonId;contentVersion:string;settingsVersion:number;settings:LabSettings;seed:number;
  actorId:string;actorName:string;completedAt:string;day:string;mode:'child';stars:number;star:'none'|'pending'|'paid'|'dismissed';praiseId?:string;completionKey:string;
  /** Plan-03 tracks only: the level this set was built at, and where the level went afterwards. */
  level?:number;levelAfter?:number;
}
/** Activities a child can run alone. The conversation opens the bounded child talk (plan/v1/02 §6), never the guardian test chat. */
export const LAB_CHILD_LESSONS:readonly LabLessonId[]=['english-phonics','english-conversation','math-calculation','math-transfer','math-clock','math-calendar','math-groups','math-patterns','korean-dictation',...TRACK_IDS];
export const DEFAULT_LAB_CHILD:LabChildSettings={enabled:false,lessonIds:['english-phonics','math-calculation'],dailyLimit:2,starsPerSession:1,version:0};
export interface LabProgress extends LabSkillResult {lastSeen:string;lastOutcome:'independent'|'supported'|'review'|'practiced';}
export interface LabVoiceUsage {day:string;turns:number;sessions:Record<string,{actorId:string;turns:number;startedAt:string}>;}
export interface LearningLabState {settings:LabSettings;settingsVersion:number;previews:LabRun[];previewProgress:Record<string,LabProgress>;child?:LabChildSettings;runs?:LabChildRun[];progress?:Record<string,LabProgress>;voiceUsage?:LabVoiceUsage;speechUsage?:{day:string;requests:number};tracks?:Partial<Record<TrackId,TrackState>>;}
export type LearningLabAction =
  | {type:'learning-lab/save-settings';settings:LabSettings;version:number}
  | {type:'learning-lab/complete-preview';runId:string;lessonId:LabLessonId;contentVersion:string;settingsVersion:number;settings:LabSettings;seed:number;answers:LabAnswer[];level?:number}
  | {type:'learning-lab/save-child';child:Omit<LabChildSettings,'version'>;version:number}
  | {type:'learning-lab/complete-child';runId:string;lessonId:LabLessonId;contentVersion:string;settingsVersion:number;childVersion:number;settings:LabSettings;seed:number;answers:LabAnswer[];level?:number}
  | {type:'learning-lab/set-level';lessonId:TrackId;level:number}
  | {type:'learning-lab/confirm-child';runId:string;give:boolean}
  | {type:'learning-lab/reserve-reading';turnId:string}
  | {type:'learning-lab/reserve-coach-turn';sessionId:string;turnId:string};

/** No implicit state migration or publication; callers receive an isolated snapshot. */
export function learningLabFor(state:State):LearningLabState {
  return structuredClone(state.learningLab??{settings:DEFAULT_LAB_SETTINGS,settingsVersion:0,previews:[],previewProgress:{}});
}
export function labChildFor(state:State):LabChildSettings {return structuredClone(state.learningLab?.child??DEFAULT_LAB_CHILD);}
/** Open activities in catalog order; empty while the guardian keeps the child side closed. */
export function labChildLessons(state:State):LabLessonId[] {
  const child=labChildFor(state);
  return child.enabled?LAB_CHILD_LESSONS.filter(id=>child.lessonIds.includes(id)):[];
}
/** Where the child stands on a plan-03 track; the start level until a set is finished. */
export function labTrackFor(state:State,id:TrackId):TrackState {return structuredClone(state.learningLab?.tracks?.[id]??defaultTrack(id));}
export function labChildRunsOn(state:State,day:string):LabChildRun[] {return (state.learningLab?.runs??[]).filter(run=>run.day===day);}
export function pendingLabRuns(state:State):LabChildRun[] {return (state.learningLab?.runs??[]).filter(run=>run.star==='pending');}
/** Supplied by the domain so star payouts share one ledger and one daily rule with games. */
export interface LabStarPort {decide:(stars:number)=>'none'|'pending'|'paid';pay:(run:LabChildRun,title:string,auto:boolean)=>string;
  /** Stars for this finished run when the family's star rule table decides; null keeps the older per-opening numbers. */
  amount?:(subject:LabLesson['subject'],day:string)=>number|null;}
function fail(code:string,message:string):never {throw new DomainError(code,message);}
function integer(value:unknown,min:number,max:number):asserts value is number {
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)fail('INVALID_INPUT','학습 요청의 숫자 범위를 확인해 주세요.');
}
function uuid(value:unknown):asserts value is string {
  if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))
    fail('INVALID_INPUT','학습 요청 번호를 확인해 주세요.');
}
function settingsFor(value:unknown):LabSettings {
  try{return validateLabSettings(value);}
  catch{fail('INVALID_INPUT','학습 설정의 항목과 범위를 확인해 주세요.');}
}
function settingsKey(settings:LabSettings):string {
  const valid=validateLabSettings(settings),pairs:[string,unknown][]=Object.keys(DEFAULT_LAB_SETTINGS).sort().map(key=>[key,valid[key as keyof LabSettings]]);
  // Appended only when set, so keys of runs recorded before dictation existed still compare equal.
  if(valid.dictationLevel!==undefined)pairs.push(['dictationLevel',valid.dictationLevel]);
  return JSON.stringify(pairs);
}
function savedResult(run:LabRun):Result {return {message:'보호자 학습 테스트를 저장했어요. 별은 지급하지 않아요.',learningRunId:run.id};}

/** Build only constrained response tuples. Validation happens before an idempotent return.
 * This is a canonical comparison string, not a hash. Practice values never enter storage.
 */
function completionKey(action:Extract<LearningLabAction,{type:'learning-lab/complete-preview'|'learning-lab/complete-child'}>,settings:LabSettings,lesson:LabLesson,actorId:string):string {
  if(!Array.isArray(action.answers)||action.answers.length!==lesson.steps.length)fail('INVALID_INPUT','활동의 모든 답을 확인해 주세요.');
  const seen=new Set<string>();
  const tuples=action.answers.map(answer=>{
    if(!answer||typeof answer!=='object'||Array.isArray(answer)||Object.keys(answer).some(key=>!['stepId','value','attempts','help','observation','evidence','practiced'].includes(key)))
      fail('INVALID_INPUT','학습 답의 항목을 확인해 주세요.');
    if(typeof answer.stepId!=='string'||seen.has(answer.stepId))fail('INVALID_INPUT','학습 단계가 중복되었어요.');
    seen.add(answer.stepId);
    const step=lesson.steps.find(step=>step.id===answer.stepId);
    if(!step)fail('INVALID_INPUT','학습 단계를 확인해 주세요.');
    integer(answer.attempts,1,30);
    if(!['none','replay','hint','model'].includes(answer.help))fail('INVALID_INPUT','도움 기록을 확인해 주세요.');
    if(answer.observation!==undefined&&!['independent','supported','retry'].includes(answer.observation))fail('INVALID_INPUT','관찰 기록을 확인해 주세요.');
    if(answer.evidence!==undefined&&!['self','guardian'].includes(answer.evidence))fail('INVALID_INPUT','관찰 주체를 확인해 주세요.');
    if(Object.prototype.hasOwnProperty.call(answer,'practiced')&&answer.practiced!==true)fail('INVALID_INPUT','연습 완료 표시를 확인해 주세요.');
    let value:string|null=null;
    if(answer.practiced===true){
      if(step.kind!=='practice'||Object.prototype.hasOwnProperty.call(answer,'value')||answer.observation!==undefined||answer.evidence!==undefined)fail('INVALID_INPUT','연습 완료는 정답이나 관찰로 기록하지 않아요.');
    }else if(step.kind==='practice'){
      if(Object.prototype.hasOwnProperty.call(answer,'value')||!answer.observation||!answer.evidence)fail('INVALID_INPUT','말하기·읽기는 보호자 또는 자기 관찰로 기록해 주세요.');
    }else if(!Object.prototype.hasOwnProperty.call(answer,'value')){
      if(answer.observation!=='retry'||!answer.evidence||!['hint','model'].includes(answer.help))
        fail('INVALID_INPUT','답 없이 마치려면 도움 후 다시 연습으로 기록해 주세요.');
    }else{
      if(typeof answer.value!=='string'||answer.value.length>64)fail('INVALID_INPUT','학습 답의 길이를 확인해 주세요.');
      if(step.kind==='choice'){
        if(!step.options.some(option=>option.id===answer.value))fail('INVALID_INPUT','보기에서 답을 선택해 주세요.');
        value=answer.value;
      }else{
        // Only recognized bounded number/time/date syntax can enter a comparison key.
        // The normalizer accepts reviewed unit spellings, never general prose.
        try{value=step.kind==='spelling'?normalizeSpelling(answer.value):step.kind==='dictation'?normalizeDictation(answer.value):step.kind==='order'?normalizeOrder(answer.value,step.items.map(item=>item.id)):normalizeLabAnswer(answer.value,step.format);}catch{fail('INVALID_INPUT','학습 답의 형식을 확인해 주세요.');}
        if(!value)fail('INVALID_INPUT','숫자·시각·날짜 형식으로 입력해 주세요.');
      }
    }
    const tuple=[answer.stepId,value,answer.attempts,answer.help,answer.observation??null,answer.evidence??null];
    return answer.practiced===true?[...tuple,'practiced']:tuple;
  }).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  // The level joins the key only for the tracks, so every older record keeps the key it was stored with.
  const key=JSON.stringify([actorId,action.lessonId,action.contentVersion,action.settingsVersion,settingsKey(settings),action.seed,tuples,...(action.level===undefined?[]:[action.level])]);
  if(key.length>6000)fail('INVALID_INPUT','학습 기록의 크기를 확인해 주세요.');
  return key;
}
function aggregate(progress:Record<string,LabProgress>,evaluation:LabEvaluation,now:string):void {
  for(const skill of evaluation.skills){
    // Skill IDs are server content IDs, never supplied by the client.
    if(!/^[a-z][a-z0-9.-]{0,79}$/.test(skill.skillId))fail('INVALID_INPUT','학습 기술 정보를 확인해 주세요.');
    const previous=Object.prototype.hasOwnProperty.call(progress,skill.skillId)?progress[skill.skillId]:undefined;
    if(!previous&&Object.keys(progress).length>=400)fail('LIMIT','학습 진도 항목 한도에 도달했어요.');
    const totals={skillId:skill.skillId,independent:skill.independent+(previous?.independent??0),supported:skill.supported+(previous?.supported??0),
      review:skill.review+(previous?.review??0),observed:skill.observed+(previous?.observed??0)};
    const practiced=(skill.practiced??0)+(previous?.practiced??0);
    if([practiced,totals.independent,totals.supported,totals.review,totals.observed].some(value=>!Number.isSafeInteger(value)||value<0))fail('LIMIT','학습 진도 집계 한도에 도달했어요.');
    progress[skill.skillId]={...totals,...(practiced?{practiced}:{}),lastSeen:now,lastOutcome:skill.review>0?'review':skill.supported>0?'supported':skill.independent>0?'independent':'practiced'};
  }
}

/** Mutates only the state clone supplied by applyAction. Guardian-only, except the two child paths:
 * finishing an activity the guardian opened, and hearing the fixed phonics audio of an opened course. */
/** The level a request names: required and in range for a track, absent for everything else. */
function levelFor(action:{lessonId:LabLessonId;level?:number}):number|undefined {
  if(!isTrack(action.lessonId)){if(action.level!==undefined)fail('INVALID_INPUT','이 활동에는 단계가 없어요.');return undefined;}
  integer(action.level,1,TRACKS[action.lessonId].levels);
  return action.level;
}
export function applyLearningLabAction(state:State,action:LearningLabAction,ctx:Context,stars?:LabStarPort):Result {
  const role=ctx.actor?.role;
  const talkOpen=!!state.learningLab?.child?.enabled&&state.learningLab.child.lessonIds.includes('english-conversation');
  const childPath=action.type==='learning-lab/complete-child'||(action.type==='learning-lab/reserve-reading'&&role==='child')||(action.type==='learning-lab/reserve-coach-turn'&&role==='child'&&talkOpen);
  if(role!==(childPath?'child':'admin'))fail('FORBIDDEN','이 작업을 할 권한이 없어요. 보호자에게 요청해 주세요.');
  const fields=action.type==='learning-lab/save-settings'?['type','settings','version']:
    action.type==='learning-lab/save-child'?['type','child','version']:
    action.type==='learning-lab/confirm-child'?['type','runId','give']:
    action.type==='learning-lab/complete-child'?['type','runId','lessonId','contentVersion','settingsVersion','childVersion','settings','seed','answers','level']:
    action.type==='learning-lab/complete-preview'?['type','runId','lessonId','contentVersion','settingsVersion','settings','seed','answers','level']:
    action.type==='learning-lab/set-level'?['type','lessonId','level']:
    action.type==='learning-lab/reserve-reading'?['type','turnId']:['type','sessionId','turnId'];
  if(Object.keys(action).some(key=>!fields.includes(key)))fail('INVALID_INPUT','학습 요청의 항목을 확인해 주세요.');
  const learning=learningLabFor(state),day=dayKey(ctx.now);
  switch(action.type){
    case 'learning-lab/save-settings': {
      integer(action.version,0,Number.MAX_SAFE_INTEGER);
      const settings=settingsFor(action.settings);
      if(action.version!==learning.settingsVersion)fail('QUOTE_CHANGED','다른 기기에서 학습 설정을 바꿨어요. 최신 설정을 확인해 주세요.');
      if(learning.settingsVersion>=Number.MAX_SAFE_INTEGER)fail('LIMIT','학습 설정 버전 한도에 도달했어요.');
      learning.settings=settings;learning.settingsVersion++;
      state.learningLab=learning;
      return {message:'보호자 테스트 설정을 저장했어요.'};
    }
    case 'learning-lab/complete-preview': {
      uuid(action.runId);integer(action.settingsVersion,0,Number.MAX_SAFE_INTEGER);integer(action.seed,0,2147483647);
      const settings=settingsFor(action.settings);
      if(typeof action.lessonId!=='string'||!LAB_CATALOG.some(lesson=>lesson.id===action.lessonId))fail('INVALID_INPUT','학습 활동을 확인해 주세요.');
      if(typeof action.contentVersion!=='string'||action.contentVersion.length>80)fail('INVALID_INPUT','학습 내용 버전을 확인해 주세요.');
      const level=levelFor(action);
      let lesson:LabLesson;
      try{lesson=buildLabLesson(action.lessonId,settings,action.seed,level);}catch{fail('INVALID_INPUT','학습 활동 설정을 확인해 주세요.');}
      const key=completionKey(action,settings,lesson,ctx.actor.id);
      let evaluation:LabEvaluation;
      try{evaluation=evaluateLabAnswers(lesson,action.answers);}catch{fail('INVALID_INPUT','활동 답과 관찰 기록을 확인해 주세요.');}
      const existing=learning.previews.find(run=>run.id===action.runId);
      if(existing){
        if(existing.actorId!==ctx.actor.id||existing.completionKey!==key)fail('IDEMPOTENCY','같은 학습 기록 번호로 다른 결과를 보낼 수 없어요.');
        return savedResult(existing);
      }
      if(action.contentVersion!==LAB_CONTENT_VERSION)fail('LEARNING_CONTENT_CHANGED','학습 내용이 업데이트됐어요. 새로고침 후 다시 시작해 주세요.');
      if(action.settingsVersion!==learning.settingsVersion||settingsKey(settings)!==settingsKey(learning.settings))
        fail('QUOTE_CHANGED','학습 설정이 바뀌었어요. 최신 설정으로 다시 시작해 주세요.');
      const run:LabRun={...evaluation,id:action.runId,lessonId:action.lessonId,contentVersion:LAB_CONTENT_VERSION,settingsVersion:action.settingsVersion,
        settings,seed:action.seed,actorId:ctx.actor.id,actorName:ctx.actor.name,completedAt:ctx.now,day,mode:'preview',stars:0,completionKey:key,...(level===undefined?{}:{level})};
      aggregate(learning.previewProgress,evaluation,ctx.now);
      learning.previews=[...learning.previews,run].slice(-40);
      state.learningLab=learning;
      return savedResult(run);
    }
    case 'learning-lab/save-child': {
      integer(action.version,0,Number.MAX_SAFE_INTEGER);
      const current=learning.child??structuredClone(DEFAULT_LAB_CHILD),next=action.child;
      if(!next||typeof next!=='object'||Array.isArray(next)||Object.keys(next).some(key=>!['enabled','lessonIds','dailyLimit','starsPerSession'].includes(key)))fail('INVALID_INPUT','아이 공개 설정을 확인해 주세요.');
      if(action.version!==current.version)fail('QUOTE_CHANGED','다른 기기에서 아이 공개 설정을 바꿨어요. 최신 설정을 확인해 주세요.');
      if(current.version>=Number.MAX_SAFE_INTEGER)fail('LIMIT','설정 버전 한도에 도달했어요.');
      if(typeof next.enabled!=='boolean')fail('INVALID_INPUT','아이 공개 여부를 확인해 주세요.');
      if(!Array.isArray(next.lessonIds)||next.lessonIds.length>LAB_CHILD_LESSONS.length||new Set(next.lessonIds).size!==next.lessonIds.length||
        next.lessonIds.some(id=>!LAB_CHILD_LESSONS.includes(id)))fail('INVALID_INPUT','아이에게 열 활동을 확인해 주세요.');
      if(next.enabled&&next.lessonIds.length<1)fail('INVALID_INPUT','아이에게 열 활동을 1개 이상 골라 주세요.');
      integer(next.dailyLimit,1,4);integer(next.starsPerSession,0,3);
      learning.child={enabled:next.enabled,lessonIds:LAB_CHILD_LESSONS.filter(id=>next.lessonIds.includes(id)),dailyLimit:next.dailyLimit,starsPerSession:next.starsPerSession,version:current.version+1};
      state.learningLab=learning;
      return {message:next.enabled?'아이 화면에 새 학습을 열었어요.':'아이 화면에서 새 학습을 닫았어요.'};
    }
    case 'learning-lab/complete-child': {
      uuid(action.runId);integer(action.settingsVersion,0,Number.MAX_SAFE_INTEGER);integer(action.childVersion,0,Number.MAX_SAFE_INTEGER);integer(action.seed,0,2147483647);
      const settings=settingsFor(action.settings);
      if(typeof action.lessonId!=='string'||!LAB_CHILD_LESSONS.includes(action.lessonId))fail('INVALID_INPUT','학습 활동을 확인해 주세요.');
      if(typeof action.contentVersion!=='string'||action.contentVersion.length>80)fail('INVALID_INPUT','학습 내용 버전을 확인해 주세요.');
      const level=levelFor(action);
      let lesson:LabLesson;
      try{lesson=buildLabLesson(action.lessonId,settings,action.seed,level);}catch{fail('INVALID_INPUT','학습 활동 설정을 확인해 주세요.');}
      const key=completionKey(action,settings,lesson,ctx.actor.id);
      let evaluation:LabEvaluation;
      try{evaluation=evaluateLabAnswers(lesson,action.answers);}catch{fail('INVALID_INPUT','활동 답을 확인해 주세요.');}
      const runs=learning.runs??[],existing=runs.find(run=>run.id===action.runId);
      if(existing){
        if(existing.actorId!==ctx.actor.id||existing.completionKey!==key)fail('IDEMPOTENCY','같은 학습 기록 번호로 다른 결과를 보낼 수 없어요.');
        return {message:'이미 기록한 활동이에요.',learningRunId:existing.id,earn:{status:existing.star==='dismissed'?'none':existing.star,stars:existing.stars}};
      }
      if(learning.previews.some(run=>run.id===action.runId)||state.praises.some(p=>p.learningRunId===action.runId))fail('IDEMPOTENCY','이미 쓰인 학습 기록 번호예요.');
      const child=learning.child;
      if(!child?.enabled)fail('LEARNING_UNPUBLISHED','보호자가 아직 이 학습을 열지 않았어요.');
      if(child.version!==action.childVersion||!child.lessonIds.includes(action.lessonId))fail('QUOTE_CHANGED','보호자가 학습을 바꿨어요. 처음 화면에서 다시 시작해 주세요.');
      if(action.contentVersion!==LAB_CONTENT_VERSION)fail('LEARNING_CONTENT_CHANGED','학습 내용이 업데이트됐어요. 새로고침 후 다시 시작해 주세요.');
      if(action.settingsVersion!==learning.settingsVersion||settingsKey(settings)!==settingsKey(learning.settings))
        fail('QUOTE_CHANGED','보호자가 학습 단계를 바꿨어요. 처음 화면에서 다시 시작해 주세요.');
      // A track set is built at the child's current level; a level the guardian or an earlier set already moved is stale.
      let levelAfter:number|undefined;
      if(isTrack(action.lessonId)){
        const id=action.lessonId,tracks=learning.tracks??{},track=tracks[id]??defaultTrack(id);
        if(track.level!==level)fail('QUOTE_CHANGED','단계가 바뀌었어요. 처음 화면에서 다시 시작해 주세요.');
        // The first item is a worked example for every inference set and for the first set at a new level.
        const from=TRACKS[id].group==='inference'||track.fresh?1:0,scored=lesson.steps.slice(from).map(step=>action.answers.find(answer=>answer.stepId===step.id)!);
        const moved=nextTrack(id,track,{scored:scored.length,independent:scored.filter(answer=>answer.help==='none'&&answer.attempts===1&&answer.observation===undefined).length,
          usedModel:scored.some(answer=>answer.help==='model'||answer.observation==='retry')},day);
        tracks[id]=moved.track;learning.tracks=tracks;levelAfter=moved.track.level;
      }
      // Stars reward finishing, not accuracy, and only the first few sets of a Korean day. More practice stays free.
      const ruled=stars?.amount?.(lesson.subject,day)??null;
      const amount=ruled!==null?ruled:runs.filter(run=>run.day===day).length<child.dailyLimit?child.starsPerSession:0;
      const decision=amount>0&&stars?stars.decide(amount):'none';
      const run:LabChildRun={...evaluation,id:action.runId,lessonId:action.lessonId,contentVersion:LAB_CONTENT_VERSION,settingsVersion:action.settingsVersion,
        settings,seed:action.seed,actorId:ctx.actor.id,actorName:ctx.actor.name,completedAt:ctx.now,day,mode:'child',stars:decision==='none'?0:amount,star:decision,completionKey:key,...(level===undefined?{}:{level,levelAfter})};
      if(decision==='paid')run.praiseId=stars!.pay(run,lesson.title,true);
      const progress=learning.progress??{};aggregate(progress,evaluation,ctx.now);learning.progress=progress;
      // Runs still waiting for a guardian are never trimmed away.
      const kept=[...runs,run],extra=kept.length-80;
      learning.runs=extra>0?kept.filter((item,index)=>item.star==='pending'||index>=extra):kept;
      state.learningLab=learning;
      return {message:decision==='paid'?`끝까지 해냈어요! 별 ${amount}개를 받았어요.`:decision==='pending'?`끝까지 해냈어요! 별 ${amount}개는 보호자가 확인해 줄 거예요.`:'끝까지 해냈어요!',
        learningRunId:run.id,earn:{status:decision,stars:run.stars},...(run.praiseId?{praiseId:run.praiseId}:{})};
    }
    case 'learning-lab/set-level': {
      if(!isTrack(action.lessonId))fail('INVALID_INPUT','단계를 바꿀 활동을 확인해 주세요.');
      integer(action.level,1,TRACKS[action.lessonId].levels);
      const tracks=learning.tracks??{},previous=tracks[action.lessonId]??defaultTrack(action.lessonId);
      // Counters restart at the chosen level, and the next set opens with a worked example.
      tracks[action.lessonId]={...defaultTrack(action.lessonId),level:action.level,best:Math.max(previous.best,action.level),sets:previous.sets};
      learning.tracks=tracks;state.learningLab=learning;
      return {message:`${LAB_CATALOG.find(item=>item.id===action.lessonId)?.title??'활동'} 단계를 ${action.level}단계로 맞췄어요.`};
    }
    case 'learning-lab/confirm-child': {
      uuid(action.runId);if(typeof action.give!=='boolean')fail('INVALID_INPUT','별 확인 방식을 확인해 주세요.');
      const run=(learning.runs??[]).find(item=>item.id===action.runId);
      if(!run)fail('NOT_FOUND','확인할 학습 기록을 찾지 못했어요.');
      if(run.star!=='pending')fail('INVALID_STATE','이미 처리한 기록이에요. 최신 목록을 확인해 주세요.');
      if(!action.give){run.star='dismissed';state.learningLab=learning;return {message:'이 기록은 별 없이 닫았어요.'};}
      if(!stars)fail('INVALID_STATE','별을 지급할 수 없어요.');
      // The payout mutates the same clone; the run is marked before it is stored back.
      run.star='paid';run.praiseId=stars.pay(run,LAB_CATALOG.find(item=>item.id===run.lessonId)?.title??'학습',false);
      state.learningLab=learning;
      return {message:`확인하고 칭찬 별 ${run.stars}개를 보냈어요!`,praiseId:run.praiseId};
    }
    case 'learning-lab/reserve-reading': {
      uuid(action.turnId);
      if(role==='child'&&!(learning.child?.enabled&&learning.child.lessonIds.some(id=>id==='english-phonics'||id==='english-conversation')))fail('FORBIDDEN','보호자가 파닉스를 열면 소리를 들을 수 있어요.');const previous=learning.speechUsage;const requests=previous?.day===day?previous.requests:0;
      if(!Number.isSafeInteger(requests)||requests<0||requests>=120)fail('DAILY_LIMIT','오늘 AI 읽어주기 120회를 모두 사용했어요. 이미 들은 음성은 같은 화면에서 다시 들을 수 있어요.');
      learning.speechUsage={day,requests:requests+1};state.learningLab=learning;return {message:'AI 읽어주기 1회를 예약했어요.',coachReservationId:ctx.newId()};
    }
    case 'learning-lab/reserve-coach-turn': {
      uuid(action.sessionId);uuid(action.turnId);
      if(role==='child'&&!(learning.child?.enabled&&learning.child.lessonIds.includes('english-conversation')))fail('FORBIDDEN','보호자가 AI 톡을 열면 대화할 수 있어요.');
      // Persistent command receipts keyed by turnId provide reservation idempotency.
      // Do not retry a paid request under a new ID after a timeout.
      const previous=learning.voiceUsage;
      const usage:LabVoiceUsage={day,turns:previous?.day===day?previous.turns:0,sessions:{}};
      // Carry active sessions across Korean midnight: daily budget resets, but owner,
      // original start and lifetime session count do not. Same-day expired IDs remain
      // tombstones until the next day; prior-day expired sessions may be discarded.
      for(const [id,record] of Object.entries(previous?.sessions??{})){
        const age=new Date(ctx.now).getTime()-new Date(record.startedAt).getTime();
        if(dayKey(record.startedAt)===day||(Number.isFinite(age)&&age>=0&&age<15*60*1000))usage.sessions[id]=record;
      }
      const session=Object.prototype.hasOwnProperty.call(usage.sessions,action.sessionId)?usage.sessions[action.sessionId]:undefined;
      if(session){
        if(session.actorId!==ctx.actor.id)fail('FORBIDDEN','다른 사람의 AI 대화예요. 새 대화를 시작해 주세요.');
        const age=new Date(ctx.now).getTime()-new Date(session.startedAt).getTime();
        if(!Number.isFinite(age)||age<0||age>=15*60*1000)fail('SESSION_EXPIRED','AI 테스트 세션 시간이 끝났어요. 새 세션을 시작해 주세요.');
        if(session.turns>=12)fail('SESSION_LIMIT','한 세션의 AI 테스트 12회를 모두 사용했어요.');
      }
      if(usage.turns>=40)fail('DAILY_LIMIT','오늘 가족의 AI 테스트 40회를 모두 사용했어요.');
      if(!session&&Object.keys(usage.sessions).length>=80)fail('DAILY_LIMIT','오늘 가족의 AI 테스트 세션 한도에 도달했어요.');
      usage.sessions[action.sessionId]=session?{...session,turns:session.turns+1}:{actorId:ctx.actor.id,turns:1,startedAt:ctx.now};
      usage.turns++;learning.voiceUsage=usage;state.learningLab=learning;
      return {message:'보호자 AI 연결 테스트 1회를 예약했어요.',coachReservationId:ctx.newId()};
    }
  }
}
