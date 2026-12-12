import {LearningMobileLayout} from './learning-mobile-layout.ts';
import {PHONICS_UNITS,getPhonicsUnit} from '../supabase/functions/_shared/phonics-curriculum.ts';
import type {ReaderPort} from './learning-reader.ts';
import {bindWritingPad,type InkStrokes} from './learning-writing.ts';
import type {Snapshot} from './backend.ts';
import {dayKey,earnFor,usesEarnRules} from '../supabase/functions/_shared/domain.ts';
import type {CoachPort} from './learning-coach.ts';
import type {RealtimePort} from './learning-realtime.ts';
import {renderRealtimePanel} from './learning-realtime-ui.ts';
import {learningLabFor,labChildFor,labChildLessons,labChildRunsOn,labTrackFor,type LearningLabAction} from '../supabase/functions/_shared/learning-lab.ts';
import {LAB_CATALOG,LAB_CONTENT_VERSION,buildLabLesson,validateLabSettings,normalizeLabAnswer,normalizeSpelling,evaluateLabAnswers,type LabLesson,type LabLessonId,type LabSettings,type LabStep,type LabAnswer,type LabHelp} from '../supabase/functions/_shared/learning-lab-content.ts';
import {labEscape as e,renderLabVisual} from './learning-lab-visuals.ts';
import {TRACKS,TRACK_IDS,isTrack,type TrackId} from '../supabase/functions/_shared/math-tracks.ts';
import {earnNoticeLines} from './earn-notice.ts';
import type {EarnOutcome,EarnRuleId} from '../supabase/functions/_shared/domain.ts';
import {isMat,freshMat,matReady,matBuilds,matValue,matTodo,matTap,renderMat} from './learning-mat.ts';
import {renderThinkStep,renderThinkVisual,isThinkVisual,freshThinkUi,thinkUnlocked,calcSlip,HINT_HELP,type ThinkUi} from './learning-think.ts';
import {renderKidStep,renderKidSummary} from './learning-lab-kid.ts';
import {englishToday,englishFor} from '../supabase/functions/_shared/english.ts';
import {TALK_SCENES} from '../supabase/functions/_shared/english-bank.ts';
import {DICTATION_LEVELS,dictationFeedback,normalizeDictation} from '../supabase/functions/_shared/dictation-content.ts';
import {renderDictation,renderDictationResult} from './learning-dictation.ts';
import type {SpeakerPort} from './learning-speech.ts';
export const LAB_SUBJECTS=['english','math','korean'] as const;
export const LAB_SUBJECT_NAMES:Record<typeof LAB_SUBJECTS[number],string>={english:'영어',math:'수학',korean:'국어'};
/** Activities that read the first step aloud as soon as they open. */
const AUTO_SPEAK:readonly string[]=['english-phonics','korean-dictation'];
export interface LearningLabHost {snapshot:()=>Snapshot|null;perform:(action:LearningLabAction)=>Promise<boolean>;render:()=>void;toast:(message:string)=>void;coach:CoachPort;realtime?:RealtimePort;reader?:ReaderPort;speaker?:SpeakerPort;
 /** Asks the star rules for a milestone. Any failure means "no stars" and never blocks the finish screen. */
 claim?:(ruleId:EarnRuleId,key:string,label?:string)=>Promise<EarnOutcome|null>;}
interface Session {bonus?:string[];level?:number;light:boolean;demoFirst:boolean;think:ThinkUi;child:boolean;childVersion:number;ink:InkStrokes;identity:string;lesson:LabLesson;settings:LabSettings;version:number;seed:number;runId:string;index:number;answers:LabAnswer[];attempts:number;help:LabHelp;input:string;feedback:string;revealed:boolean;hint:boolean;plays:number;pending:LabAnswer|null;paused:boolean;finished:boolean;saving:boolean;saved:boolean;stale:boolean;}
const identity=(s:Snapshot)=>JSON.stringify([s.familyId,s.me.id,s.me.role]);
const ranks:Record<LabHelp,number>={none:0,replay:1,hint:2,model:3};
const btn=(label:string,action:string,extra='',tone='secondary',disabled=false)=>`<button type="button" class="lab-button lab-${tone}" data-lab-action="${e(action)}" ${extra}${disabled?' disabled':''}>${e(label)}</button>`;
const resultName=(v:string)=>v==='practiced'?'연습 완료':v==='independent'?'스스로':v==='supported'?'도움받아':'다시 연습';
/** Who may run the lab on this snapshot: the guardian always, the child once a guardian opened activities. */
export const labRole=(s:Snapshot):'admin'|'child'|null=>s.me.role==='admin'?'admin':s.me.role==='child'&&labChildLessons(s.state).length?'child':null;
/** Today's two small jobs for the child home: one English and one math activity, with what is already done. */
export function labToday(s:Snapshot,now=new Date().toISOString()):{lessonId:LabLessonId;title:string;icon:string;subject:typeof LAB_SUBJECTS[number];done:boolean}[] {
 const open=labChildLessons(s.state),done=labChildRunsOn(s.state,dayKey(now)),day=Math.floor(new Date(now).getTime()/86400000);
 return LAB_SUBJECTS.flatMap((subject:typeof LAB_SUBJECTS[number])=>{
  const list=LAB_CATALOG.filter(l=>l.subject===subject&&open.includes(l.id));if(!list.length)return [];
  if(subject==='english'){
   const today=open.includes('english-phonics')?englishToday(s.state,now):null,talked=englishFor(s.state).talks.some(t=>t.day===dayKey(now));
   return [today?{lessonId:'english-phonics' as LabLessonId,title:today.title,icon:today.kind==='placement'?'🧭':'🔤',subject:subject as typeof LAB_SUBJECTS[number],done:today.done}:{lessonId:'english-conversation' as LabLessonId,title:'AI 톡',icon:'💬',subject:subject as typeof LAB_SUBJECTS[number],done:talked}];
  }
  if(subject==='math'&&list.some(l=>isTrack(l.id))){
   // Plan 03 week: calculation on Monday, Wednesday and Friday; inference first and then one thinking set on
   // Tuesday and Thursday; nothing new at the weekend. Families without the new sets keep the rotation below.
   const weekday=(Math.floor((new Date(now).getTime()+9*3600000)/86400000)+4)%7,week=Math.floor(day/7);// Korean weekday; 1970-01-01 was a Thursday
   const group=(area:'calc'|'thinking'|'inference')=>{
    const items=area==='calc'?list.filter(l=>l.area==='calc'||!l.area):list.filter(l=>l.area===area);if(!items.length)return [];
    const did=items.find(l=>done.some(r=>r.lessonId===l.id));
    // The ladder leads; the other kinds take turns so each type comes back regularly.
    const pick=did??(area==='calc'?items.find(l=>l.id===(weekday===3?'math-bundle':weekday===5?'math-times':'math-ladder'))??items.find(l=>l.id==='math-ladder')??items[0]!:items[(week*2+(weekday>2?1:0))%items.length]!);
    return [{lessonId:pick.id,title:CHILD_TITLES[pick.id]??pick.title,icon:pick.icon,subject:subject as typeof LAB_SUBJECTS[number],done:!!did}];
   };
   if(weekday===0||weekday===6)return [];
   const calc=group('calc'),think=[...group('inference'),...group('thinking')];
   return weekday%2===1?(calc.length?calc:think):(think.length?think:calc);
  }
  const finished=done.find(r=>list.some(l=>l.id===r.lessonId));
  // Calculation leads on most days; other open math activities take turns so the week is not one drill.
  const pick=finished?list.find(l=>l.id===finished.lessonId)!:list.length>1&&day%3===2?list[1+(Math.floor(day/3)%(list.length-1))]!:list[0]!;
  return [{lessonId:pick.id,title:CHILD_TITLES[pick.id]??pick.title,icon:pick.icon,subject:subject as typeof LAB_SUBJECTS[number],done:!!finished}];
 });
}
const CHILD_TITLES:Partial<Record<LabLessonId,string>>={'english-phonics':'파닉스','english-conversation':'AI 톡','math-calculation':'덧셈과 뺄셈','math-transfer':'돈으로 세기','math-clock':'시계 보기','math-calendar':'달력 보기','math-groups':'묶어 세기','math-patterns':'규칙 찾기','math-ladder':'계산 사다리','math-bundle':'묶음 놀이','math-times':'구구단','math-shapes':'도형','math-rules':'규칙','math-order':'순서','think-analogy':'짝 관계','think-odd':'하나만 달라요','think-matrix':'빠진 칸 찾기','think-symbol':'같은 모양의 값','think-clue':'단서 추리','think-why':'왜 그럴까','korean-dictation':'받아쓰기'};
const CHILD_NOTES:Partial<Record<LabLessonId,string>>={'english-phonics':'두 낱말을 듣고, 읽고, 써 봐요','math-calculation':'두 자리 수 6문제','math-transfer':'돈과 그림과 식을 이어요','math-clock':'시계를 보고 시간을 생각해요','math-calendar':'며칠 뒤는 무슨 날일까요','math-groups':'같은 수만큼 묶어요','math-patterns':'빈칸에 들어갈 수를 찾아요','math-ladder':'다섯 문제 · 한 칸씩 올라가요','math-bundle':'손으로 놓고, 묶고, 풀어요','math-times':'똑같이 담고 뛰어 세요','math-shapes':'모양을 돌리고 맞춰요','math-rules':'되풀이되는 묶음을 찾아요','math-order':'차례대로 놓아요','think-analogy':'짝이 된 까닭을 찾아요','think-odd':'다른 하나를 찾아요','think-matrix':'표의 빈칸을 채워요','think-symbol':'모양이 숨긴 수를 찾아요','think-clue':'단서에 맞는 친구를 찾아요','think-why':'왜 그런지 생각해요','korean-dictation':'잘 듣고 다섯 개를 써요'};
/** Transient runner for the guardian test and for the activities opened to the child. It never persists transcripts, audio, or unfinished answers. */
export class LearningLabController {
 /** The child's English path draws its own cards and the guardian's progress panel. */
 english?:{cards:(snapshot:Snapshot)=>string;panel:(snapshot:Snapshot)=>string};
 private readonly mobileLayout=new LearningMobileLayout();
 private session:Session|null=null;
 private actor='';
 private draft:LabSettings|null=null;
 private draftVersion=0;
 private draftDirty=false;
 private draftStale=false;
 private settingsBusy=false;
 private coachText='';
 private chatScroll=0;private chatPinned=true;
 private readonly onChatScroll=(event:Event)=>{const el=event.target;if(el instanceof HTMLElement&&el.matches('.lab-chat')){this.chatScroll=el.scrollTop;this.chatPinned=el.scrollHeight-el.clientHeight-el.scrollTop<60;}};
 private legacyCoachOpen=false;private voiceScene='';private lastVoiceScene='';
 private attached=false;
 private readonly onInput=(event:Event)=>{
  const el=event.target;if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement||el instanceof HTMLTextAreaElement))return;
  if(!el.closest('.lab-page'))return;
  const form=el.closest('form');
  if(form?.dataset.labForm==='answer'&&this.session)this.session.input=el.value.slice(0,this.step()?.kind==='spelling'?24:this.step()?.kind==='dictation'?40:16);
  if(form?.dataset.labForm==='coach')this.coachText=el.value.slice(0,500);
  if(form?.dataset.labForm==='settings'&&this.draft){const values=new FormData(form);this.draft=this.readSettings(values);this.draftDirty=true;}
 };
 private readonly onVisibility=()=>{if(typeof document!=='undefined'&&document.hidden){this.stopAll();if(this.session&&!this.session.finished)this.session.paused=true;this.host.render();}};
 constructor(private readonly host:LearningLabHost){}
 private attach():void{if(this.attached||typeof document==='undefined')return;document.addEventListener('scroll',this.onChatScroll,true);document.addEventListener('input',this.onInput);document.addEventListener('change',this.onInput);document.addEventListener('visibilitychange',this.onVisibility);this.attached=true;}
 private stopSpeech():void{this.host.speaker?.stop();this.host.reader?.stop();this.host.coach.stopAudio?.();}
 private stopAll():void{this.stopSpeech();this.host.reader?.leave();this.host.coach.leave();this.host.realtime?.leave();}
 leave():void{this.mobileLayout.leave();this.stopAll();this.session=null;this.legacyCoachOpen=false;this.actor='';this.draft=null;this.draftDirty=false;this.draftStale=false;this.coachText='';this.chatScroll=0;this.chatPinned=true;if(this.attached&&typeof document!=='undefined'){document.removeEventListener('scroll',this.onChatScroll,true);document.removeEventListener('input',this.onInput);document.removeEventListener('change',this.onInput);document.removeEventListener('visibilitychange',this.onVisibility);}this.attached=false;}
 reconcile(snapshot:Snapshot):boolean{
  this.host.realtime?.reconcile();const key=identity(snapshot);let changed=false;
  if(this.actor&&this.actor!==key){this.leave();changed=true;}
  const role=labRole(snapshot);if(!role){if(this.session||this.draft){this.leave();changed=true;}return changed;}
  this.actor=key;const lab=learningLabFor(snapshot.state);
  if(role==='child'){if(this.draft){this.draft=null;this.draftDirty=false;this.draftStale=false;}}
  else if(!this.draft){this.draft=validateLabSettings(lab.settings);this.draftVersion=lab.settingsVersion;}
  else if(lab.settingsVersion!==this.draftVersion){if(this.draftDirty){this.draftStale=true;}else{this.draft=validateLabSettings(lab.settings);this.draftVersion=lab.settingsVersion;}changed=true;}
  const s=this.session;
  if(s){
   const run=(s.child?lab.runs??[]:lab.previews).find(r=>r.id===s.runId&&r.actorId===snapshot.me.id&&r.lessonId===s.lesson.id&&r.contentVersion===LAB_CONTENT_VERSION&&r.settingsVersion===s.version&&r.seed===s.seed);
   if(run&&!s.saved){s.saved=true;changed=true;this.claimLevelUp(s,run);}
   const closed=s.child&&(labChildFor(snapshot.state).version!==s.childVersion||!labChildLessons(snapshot.state).includes(s.lesson.id)||(isTrack(s.lesson.id)&&labTrackFor(snapshot.state,s.lesson.id).level!==s.level));
   if((s.version!==lab.settingsVersion||closed)&&!s.saved&&!s.stale){s.stale=true;this.stopAll();changed=true;}
  }
  return changed;
 }
 render(snapshot:Snapshot):string{
  this.reconcile(snapshot);const role=labRole(snapshot);if(!role)return '';this.attach();
  return `<div class="lab-page${role==='child'?' lab-child':''}">${this.session?this.renderSession(this.session):role==='child'?this.renderChildHome(snapshot):this.renderHome(snapshot)}</div>`;
 }
 /** True while the child is inside an activity, so the shell can hide menus. */
 focused(snapshot:Snapshot):boolean{return !!this.session&&this.session.child&&snapshot.me.role==='child';}
 /** Entry from the child home card. */
 async open(id:string):Promise<void>{const snapshot=this.host.snapshot();if(!snapshot||labRole(snapshot)!=='child')return;this.reconcile(snapshot);this.start(snapshot,id);if(this.session&&AUTO_SPEAK.includes(this.session.lesson.id))await this.speak();this.host.render();}
 private start(snapshot:Snapshot,id:string,wanted?:number):void{
  const role=labRole(snapshot);if(!role||!LAB_CATALOG.some(l=>l.id===id)||(role==='child'&&!labChildLessons(snapshot.state).includes(id as LabLessonId)))return;
  this.stopAll();const lab=learningLabFor(snapshot.state),settings=validateLabSettings(lab.settings);
  const unit=getPhonicsUnit(settings.phonicsUnit??'01')!;const last=[...(role==='child'?lab.runs??[]:lab.previews)].reverse().find(r=>r.lessonId==='english-phonics'&&r.contentVersion===LAB_CONTENT_VERSION&&r.settings.phonicsUnit===settings.phonicsUnit);
  const seed=id==='english-phonics'?(last&&last.seed+2<unit.words.length?last.seed+2:0):crypto.getRandomValues(new Uint32Array(1))[0]!%2147483648;this.coachText='';this.chatScroll=0;this.chatPinned=true;this.legacyCoachOpen=false;
  // A track set is built at the child's level; the guardian may try any level without moving the child.
  const track=isTrack(id)?labTrackFor(snapshot.state,id):undefined,info=isTrack(id)?TRACKS[id]:undefined;
  const level=track&&info?(role==='admin'&&wanted&&Number.isInteger(wanted)&&wanted>=1&&wanted<=info.levels?wanted:track.level):undefined;
  const demoFirst=!!track&&!!info&&(info.group==='inference'||track.fresh||level!==track.level);
  this.session={level,light:!!track&&track.sets>=3&&level===track.level,demoFirst,think:freshThinkUi(demoFirst),child:role==='child',childVersion:labChildFor(snapshot.state).version,ink:[],identity:identity(snapshot),lesson:buildLabLesson(id as LabLessonId,settings,seed,level),settings,version:lab.settingsVersion,seed,runId:crypto.randomUUID(),index:0,answers:[],attempts:0,help:demoFirst?'model':'none',input:'',feedback:'',revealed:false,hint:false,plays:0,pending:null,paused:false,finished:false,saving:false,saved:false,stale:false};this.attach();
  // The guardian should not have to press a separate check button before talking.
  if(id==='english-conversation'&&role==='admin')void this.host.realtime?.check();
 }
 private step():LabStep|undefined{const s=this.session;return s&&!s.paused&&!s.finished&&!s.stale?s.lesson.steps[s.index]:undefined;}
 private help(value:LabHelp):void{const s=this.session;if(s&&ranks[value]>ranks[s.help])s.help=value;}
 private observe(observation:string):void{
  const s=this.session,q=this.step();if(!s||!q||s.pending||!['independent','supported','retry'].includes(observation))return;
  if(q.kind!=='practice'&&observation!=='retry')return;
  if(q.kind!=='practice'&&s.help!=='hint'&&s.help!=='model')return;
  const outcome=observation==='independent'&&(s.help!=='none'||(q.kind==='practice'&&q.mode==='model'))?'supported':observation as 'independent'|'supported'|'retry';
  s.attempts=Math.max(1,s.attempts);s.pending={stepId:q.id,attempts:s.attempts,help:s.help,observation:outcome,evidence:'self'};s.feedback='이 문제는 다음에 다시 연습해요.';this.stopSpeech();
 }
 private answer(value:string):void{
  const s=this.session,q=this.step();if(!s||!q||q.kind==='practice'||s.pending)return;
  s.attempts=Math.min(30,s.attempts+1);s.input=value;
  const normalized=q.kind==='number'?normalizeLabAnswer(value,q.format):q.kind==='spelling'?normalizeSpelling(value):q.kind==='dictation'?normalizeDictation(value):value;
  if(isTrack(s.lesson.id)){
   // No penalty for a miss: the wrong choice just fades and one more step of help is offered.
   if(normalized===q.answer){s.pending={stepId:q.id,value:normalized,attempts:s.attempts,help:s.help};s.feedback=`맞았어요! ${q.explanation}`;s.think.pick=normalized;s.think.reason=q.think?.reason&&!s.think.demo?'ask':'none';}
   else{if(q.kind==='choice'&&!s.think.wrong.includes(value))s.think.wrong.push(value);s.think.pick=null;if(q.kind==='order')s.think.order=[];s.feedback=(q.kind==='number'&&calcSlip(q.prompt,value))||'아직이에요. 괜찮아요. 천천히 다시 보거나 “한 단계 보기”를 눌러요.';}
   return;
  }
  if(normalized===q.answer){s.pending={stepId:q.id,value:normalized,attempts:s.attempts,help:s.help};s.feedback=q.kind==='dictation'?'맞았어요! 바르게 썼어요.':`맞았어요. ${q.explanation}`;this.stopSpeech();}
  // Two misses open the hint by themselves, so a stuck child is never left guessing.
  else if(q.kind==='dictation'){s.feedback=dictationFeedback(value,q.answer);if(s.attempts>=2&&!s.hint){this.help('hint');s.hint=true;}}
  else s.feedback='아직 맞지 않았어요. 천천히 다시 입력하거나 힌트·함께 보기를 선택해요.';
 }
 private async speak(slow=false):Promise<void>{
  const s=this.session,q=this.step();if(!s||!q||s.pending)return;
  // Hearing the word again is part of dictation, so replays are never recorded as help.
  if(q.kind==='dictation'){this.host.speaker?.speak(q.speech,slow);s.plays++;return;}
  if(!q.readingKey)return;
  this.host.realtime?.leave();this.host.coach.stopAudio?.();
  if(q.kind!=='practice'||q.mode!=='model')this.help('model');else if(s.plays>0)this.help('replay');s.plays++;
  await this.host.reader?.read(s.settings.phonicsUnit??'01',q.readingKey);
 }
 afterRender():void{
  if(typeof document==='undefined')return;this.mobileLayout.sync();const s=this.session,q=this.step();const canvas=document.querySelector<HTMLCanvasElement>('[data-writing-pad]');
  const stage=document.querySelector<HTMLElement>('.kr-stage');if(stage&&(s?.pending||s?.hint||s?.revealed))stage.scrollTop=stage.scrollHeight;
  const chat=document.querySelector<HTMLElement>('.lab-chat');if(chat)chat.scrollTop=this.chatPinned?chat.scrollHeight:this.chatScroll;
  if(s&&q?.kind==='spelling'&&canvas)bindWritingPad(canvas,q.mode==='copy'||s.revealed?q.target:'',s.ink);
  // Every redraw replaces the input; keep the Korean keyboard open while the child is still writing.
  const typing=q?.kind==='dictation'?document.querySelector<HTMLInputElement>('.dictation-form input:not([disabled])'):null;
  if(typing&&document.activeElement!==typing){typing.focus({preventScroll:true});typing.setSelectionRange(typing.value.length,typing.value.length);}
 }
 async handleClick(source:HTMLElement):Promise<void>{
  const snapshot=this.host.snapshot();if(!snapshot)return;this.reconcile(snapshot);const role=labRole(snapshot);if(!role)return;
  const action=source.dataset.labAction,s=this.session;
  if(role==='child'&&(['phonics-next-unit','reset-settings'].includes(action??'')||s?.lesson.id==='english-conversation'))return;
  if(s?.saving||this.settingsBusy)return;
  if(action==='set-level'&&role==='admin'){const id=source.dataset.trackId??'',level=Number(source.closest?.('[data-track-row]')?.querySelector<HTMLSelectElement>('select')?.value);if(isTrack(id)&&Number.isInteger(level)){this.settingsBusy=true;try{await this.host.perform({type:'learning-lab/set-level',lessonId:id,level});}finally{this.settingsBusy=false;}}}
  else if(action==='start'){this.start(snapshot,source.dataset.lessonId??'',Number(source.closest?.('article')?.querySelector<HTMLSelectElement>('select[data-preview-level]')?.value)||undefined);if(this.session&&AUTO_SPEAK.includes(this.session.lesson.id))await this.speak();}
  else if(action==='back'){this.leave();this.reconcile(snapshot);}
  else if(action==='restart'&&s&&s.child&&isTrack(s.lesson.id)&&TRACKS[s.lesson.id].group==='inference'){this.leave();this.reconcile(snapshot);} // one inference set a day: "한 번 더" goes back to the list
  else if(action==='restart'&&s){this.start(snapshot,s.lesson.id);if(AUTO_SPEAK.includes(s.lesson.id))await this.speak();}
  else if(action==='phonics-continue'&&s?.finished&&s.saved){this.start(snapshot,'english-phonics');await this.speak();}
  else if(action==='phonics-next-unit'&&s?.finished&&s.saved){const lab=learningLabFor(snapshot.state),at=PHONICS_UNITS.findIndex(u=>u.id===(s.settings.phonicsUnit??'01')),next=PHONICS_UNITS[at+1];if(next&&next.origin==='source'&&await this.host.perform({type:'learning-lab/save-settings',settings:{...validateLabSettings(lab.settings),phonicsUnit:next.id},version:lab.settingsVersion})){const fresh=this.host.snapshot();if(fresh&&this.session===s&&identity(fresh)===s.identity&&fresh.me.role==='admin'){this.start(fresh,'english-phonics');await this.speak();}}}
  else if(action==='reset-settings'){const lab=learningLabFor(snapshot.state);this.draft=validateLabSettings(lab.settings);this.draftVersion=lab.settingsVersion;this.draftDirty=false;this.draftStale=false;}
  else if(action==='pause'&&s&&!s.finished){this.stopAll();s.paused=!s.paused;}
  else if(action==='retry-save'&&s?.finished&&!s.saved)await this.save(s);
  else if(this.step()&&s&&action?.startsWith('think-')){if(isTrack(s.lesson.id))this.think(s,this.step()!,action,source);}
  else if(this.step()&&s){
   const q=this.step()!;
   if(action==='hint'&&!s.pending){this.help('hint');s.hint=true;}
   else if(action==='model'&&!s.pending){this.help('model');s.revealed=true;}
   else if(action==='listen'||action==='listen-slow')await this.speak(action==='listen-slow');
   else if(action==='reader-replay')await this.host.reader?.replay();
   else if(action==='reader-stop')this.host.reader?.stop();
   else if(action==='ink-clear'){s.ink=[];}
   else if(action==='letter'&&q.kind==='spelling'&&!s.pending){const letter=source.dataset.letter??'';if(/^[a-z]$/.test(letter))s.input=(s.input+letter).slice(0,24);else if(letter==='back')s.input=s.input.slice(0,-1);else if(letter==='clear')s.input='';}
   else if(action==='practice-next'&&q.kind==='practice'&&!s.pending&&source.dataset.stepId===q.id){
    s.attempts=Math.max(1,s.attempts);s.pending={stepId:q.id,attempts:s.attempts,help:s.help,practiced:true};await this.advance(s);
   }
   else if(action==='review'){if(isTrack(s.lesson.id)&&s.think.hint<3)return;this.observe('retry');}
   else if(action==='choice'&&q.kind==='choice'&&q.options.some(o=>o.id===source.dataset.optionId))this.answer(source.dataset.optionId!);
   else if(action==='digit'&&q.kind==='number'&&!s.pending){const digit=source.dataset.digit??'';if(/^[0-9:-]$/.test(digit))s.input=(s.input+digit).slice(0,16);else if(digit==='back')s.input=s.input.slice(0,-1);else if(digit==='clear')s.input='';}
   else if(action==='next'&&s.pending)await this.advance(s);
   else if(s.lesson.id==='english-conversation'){
    try{
     if(action==='realtime-start'){this.stopSpeech();this.host.coach.leave();this.legacyCoachOpen=false;const pick=this.host.realtime?.view().scene??'any',known=TALK_SCENES.find(item=>item.id===pick);if(!known&&this.host.realtime?.setScene){const rest=TALK_SCENES.filter(item=>item.id!==this.lastVoiceScene),chosen=rest[Math.floor(Math.random()*rest.length)]!;this.lastVoiceScene=chosen.id;this.voiceScene=chosen.id;}else this.voiceScene=known?.id??'';await this.host.realtime?.start(this.voiceScene?{scene:this.voiceScene}:s.settings.topic);}
     else if(action==='realtime-scene')this.host.realtime?.setScene?.(source.dataset.value??'');
     else if(action==='realtime-check')await this.host.realtime?.check();
     else if(action==='realtime-stop')this.host.realtime?.stop();
     else if(action==='realtime-audio')await this.host.realtime?.enableAudio();
     else if(action==='realtime-captions')this.host.realtime?.toggleCaptions();
     else if(action==='realtime-marin'||action==='realtime-cedar')this.host.realtime?.setVoice(action==='realtime-marin'?'marin':'cedar');
     else if(action==='legacy-coach-toggle'){this.host.realtime?.leave();this.legacyCoachOpen=!this.legacyCoachOpen;}
     else if(action==='coach-check'){this.host.realtime?.leave();await this.host.coach.check();}
     else if(action==='coach-record'){this.host.realtime?.leave();this.stopSpeech();if(this.host.coach.view().available===true)await this.host.coach.startRecording(s.settings.topic);}
     else if(action==='coach-stop')await this.host.coach.finishRecording();
     else if(action==='coach-replay')await this.host.coach.replay?.(source.dataset.messageId??'');
     else if(action==='coach-audio-stop')this.host.coach.stopAudio?.();
     else if(action==='coach-leave'){this.host.coach.leave();this.chatScroll=0;this.chatPinned=true;}
    }catch{this.host.toast('AI 연결을 마치지 못했어요. 연결 상태를 확인해 주세요.');}
   }
  }
  this.host.render();
  if(['start','next','practice-next','restart'].includes(action??'')&&typeof document!=='undefined'){
   const heading=document.querySelector<HTMLElement>('.voice-panel h1, .lab-question h1, .lab-summary h1, .kr-prompt');
   if(heading&&!document.querySelector('.dictation-form input:not([disabled])')){heading.tabIndex=-1;heading.focus({preventScroll:true});if(!document.querySelector('.lab-conversation'))heading.scrollIntoView({block:'nearest'});}
  }
 }
 /** Touches inside a plan-03 question. Nothing here is timed, and nothing is lost by a wrong touch. */
 private think(s:Session,q:LabStep,action:string,source:HTMLElement):void{
  const ui=s.think,open=thinkUnlocked(q,ui,s.light),inference=isTrack(s.lesson.id)&&TRACKS[s.lesson.id].group==='inference';
  if(s.pending){
   if(action==='think-reason'&&ui.reason==='ask'&&q.think?.reason){const id=source.dataset.optionId;if(q.think.reason.options.some(o=>o.id===id))ui.reason=id===q.think.reason.answer?'right':'wrong';}
   return;
  }
  if(action==='think-walk'&&ui.demo)ui.walk=Math.min(q.think?.walk.length??0,ui.walk+1);
  else if(action==='think-ask')ui.asked=true;
  else if(action==='think-clue'){const i=Number(source.dataset.index);if(Number.isInteger(i)&&i>=0&&i<(q.think?.clues?.length??0)&&!ui.clues.includes(i))ui.clues.push(i);}
  else if(action==='think-hint'&&!ui.demo&&ui.hint<3){ui.hint=(ui.hint+1) as ThinkUi['hint'];this.help(HINT_HELP[ui.hint]!);if(ui.hint===3){ui.pick=null;ui.order=[];}}
  else if(action==='think-pick'&&q.kind==='choice'&&open){
   const id=source.dataset.optionId??'';if(!q.options.some(o=>o.id===id)||ui.wrong.includes(id))return;
   // Inference answers get one more look before they count; the worked example and the shown answer go straight through.
   if(inference&&!ui.demo&&ui.hint<3){ui.pick=id;s.feedback='';}else if(!((ui.demo||ui.hint===3)&&id!==q.answer))this.answer(id);
  }
  else if(action==='think-mat'&&isMat(q.visual)&&open){ui.mat??=freshMat(q.visual);matTap(q.visual,ui.mat,source.dataset.op??'',Number(source.dataset.index??0));s.feedback='';}
  else if(action==='think-mat-check'&&isMat(q.visual)&&matBuilds(q.visual)&&open){
   // The laid pieces are the answer. A miss says what is on the mat now, so the child can compare and fix it.
   const made=matValue(ui.mat??=freshMat(q.visual));this.answer(String(made));
   if(!s.pending)s.feedback=made?`지금 놓은 것은 ${made}개예요. 묶음과 낱개를 다시 세어 봐요.`:'아직 아무것도 놓지 않았어요. 아래 단추를 눌러서 놓아요.';
  }
  else if(action==='think-unpick')ui.pick=null;
  else if(action==='think-check'&&q.kind==='choice'&&ui.pick)this.answer(ui.pick);
  else if(action==='think-place'&&q.kind==='order'&&open&&ui.hint<3){const id=source.dataset.itemId??'';if(ui.demo&&q.answer.split(',')[ui.order.length]!==id)return;if(q.items.some(item=>item.id===id)&&!ui.order.includes(id))ui.order.push(id);s.feedback='';}
  else if(action==='think-order-reset')ui.order=[];
  else if(action==='think-order-check'&&q.kind==='order'&&ui.order.length===q.items.length)this.answer(ui.order.join(','));
  else if(action==='think-order-model'&&q.kind==='order'&&ui.hint===3)this.answer(q.answer);
 }
 private renderThink(q:LabStep,s:Session,total:number):string{
  const info=TRACKS[s.lesson.id as TrackId],ui=s.think,glow=ui.hint>=1||ui.demo?q.think?.focus??[]:[];
  // Rods and bars are help, not decoration: they appear with the worked example or the first hint.
  const aid=!!q.visual&&(q.visual.kind==='place-value'||q.visual.kind==='bar'||(q.visual.kind==='times'&&q.visual.aid));
  const mat=isMat(q.visual)?q.visual:undefined,state=mat?(ui.mat??=freshMat(mat)):undefined,open=thinkUnlocked(q,ui,s.light);
  // Hands-on questions: the number pad comes after the hands. Hint ③ (the answer together) opens it right away.
  const numberForm=q.kind!=='number'?'':mat&&state&&!s.pending&&matBuilds(mat)?`<div class="lab-actions">${btn('다 놓았어요 ✓','think-mat-check','','primary')}</div>`:mat&&state&&!s.pending&&ui.hint<3&&!matReady(mat,state)?`<p class="mat-wait">${e(matTodo(mat,state))}</p>`:this.renderNumber(q,s);
  const visual=!q.visual||(aid&&!ui.demo&&ui.hint<1&&!s.pending)?'':mat&&state?renderMat(mat,state,!open||!!s.pending,ui.hint>=2||!!s.pending):isThinkVisual(q.visual)?renderThinkVisual(q.visual,glow):renderLabVisual(q.visual,false,ui.hint===3||ui.demo||!!s.pending);
  return `<section class="lab-question think-question think-${info.group}" aria-labelledby="lab-question-title">${renderThinkStep({q,ui,pending:!!s.pending,light:s.light,inference:info.group==='inference',child:s.child,last:s.index+1===total,feedback:s.feedback||(ui.demo?'':'천천히 해도 괜찮아요. 시간은 재지 않아요.'),numberForm,visual})}</section>`;
 }
 /** Where the child stands on each plan-03 track, and a way for the guardian to put the level right. */
 private renderLevels(snapshot:Snapshot):string{
  const name=e(snapshot.state.childName);
  return `<section class="lab-panel lab-levels" aria-labelledby="lab-levels-title"><div class="lab-section-heading"><h2 id="lab-levels-title">${name}의 단계</h2><span>세트 결과로 저절로 바뀌어요</span></div><p class="lab-muted">계산은 서로 다른 날 두 번 잘 풀면 올라가고, 두 번 이어서 어려워하면 내려가요. 사고력과 추리는 힌트 없이 푼 세트가 세 번 이어지면 올라가요. 빨리 푼 것은 보지 않아요. 지금 수준과 다르면 여기서 맞춰 주세요.</p><div class="lab-level-list">${TRACK_IDS.map(id=>{const track=labTrackFor(snapshot.state,id),info=TRACKS[id],item=LAB_CATALOG.find(l=>l.id===id)!;return `<div class="lab-level-row" data-track-row="${id}"><strong>${e(item.icon)} ${e(item.title)}</strong><small>끝낸 세트 ${track.sets}번</small><select aria-label="${e(item.title)} 단계">${info.levelNames.map((label,i)=>`<option value="${i+1}" ${track.level===i+1?'selected':''}>${i+1}단계 · ${e(label)}</option>`).join('')}</select>${btn('맞추기','set-level',`data-track-id="${id}"`,'secondary',this.settingsBusy)}</div>`;}).join('')}</div></section>`;
 }
 private async advance(s:Session):Promise<void>{
  if(!s.pending||s.saving||s.finished||s.stale)return;
  this.stopSpeech();s.answers.push({...s.pending});s.pending=null;
  if(s.index+1===s.lesson.steps.length){this.stopAll();s.finished=true;await this.save(s);}
  else{s.ink=[];s.index++;s.attempts=0;s.help='none';s.input='';s.feedback='';s.revealed=false;s.hint=false;s.plays=0;s.think=freshThinkUi(false);const next=this.step();this.host.render();if((next?.kind==='practice'&&next.mode==='model'&&s.lesson.id==='english-phonics')||next?.kind==='dictation')await this.speak();}
 }
 async handleSubmit(form:HTMLFormElement):Promise<void>{
  const snapshot=this.host.snapshot();if(!snapshot)return;this.reconcile(snapshot);const role=labRole(snapshot);if(!role)return;
  const data=new FormData(form),kind=form.dataset.labForm;if(role==='child'&&kind!=='answer')return;
  if(kind==='answer'&&['number','spelling','dictation'].includes(this.step()?.kind??'')){this.answer(String(data.get('answer')??''));}
  else if(kind==='settings'&&!this.settingsBusy){
   if(this.draftStale){this.host.toast('다른 기기에서 설정이 바뀌었어요. 최신 설정 불러오기를 눌러 주세요.');return;}
   this.draft=this.readSettings(data);this.draftDirty=true;const settings={...this.draft},version=this.draftVersion;this.settingsBusy=true;this.host.render();
   try{if(await this.host.perform({type:'learning-lab/save-settings',settings,version})){const current=this.host.snapshot();if(current&&identity(current)===identity(snapshot)){const lab=learningLabFor(current.state);this.draft=validateLabSettings(lab.settings);this.draftVersion=lab.settingsVersion;this.draftDirty=false;this.draftStale=false;this.host.toast('다음 테스트에 사용할 설정을 저장했어요.');}}}catch{this.host.toast('설정을 저장하지 못했어요. 입력한 설정을 유지했어요.');}finally{this.settingsBusy=false;}
  }else if(kind==='child'&&!this.settingsBusy){
   const child={enabled:data.has('enabled'),lessonIds:data.getAll('lesson').map(String) as LabLessonId[],dailyLimit:Number(data.get('dailyLimit')),starsPerSession:Number(data.get('starsPerSession'))};
   if(child.enabled&&!child.lessonIds.length){this.host.toast('열어 줄 활동을 1개 이상 골라 주세요.');return;}
   this.settingsBusy=true;try{await this.host.perform({type:'learning-lab/save-child',child,version:Number(form.dataset.version)});}finally{this.settingsBusy=false;}
  }else if(kind==='coach'&&this.step()&&this.session?.lesson.id==='english-conversation'){
   const s=this.session,text=String(data.get('message')??'').trim().slice(0,500);if(!text)return;
   this.coachText='';this.chatPinned=true;this.stopSpeech();try{this.host.realtime?.leave();await this.host.coach.sendText(text,s.settings.topic);if(this.session===s)this.coachText='';}catch{this.host.toast('메시지를 보내지 못했어요. 연결 상태를 확인해 주세요.');}
  }
  this.host.render();
 }
 private readSettings(data:FormData):LabSettings{
  return validateLabSettings({...this.draft,...Object.fromEntries([...data.entries()].map(([key,value])=>[key,['moneyUnit','clockLevel','calendarLevel','groupSize','patternLevel','dictationLevel'].includes(key)?Number(value):value]))});
 }
 private async save(s:Session):Promise<void>{
  if(s.saving||s.saved||!s.finished||s.stale)return;const snapshot=this.host.snapshot();if(!snapshot)return;this.reconcile(snapshot);if(this.session!==s||s.stale)return;
  s.saving=true;this.host.render();try{const base={runId:s.runId,lessonId:s.lesson.id,contentVersion:LAB_CONTENT_VERSION,settingsVersion:s.version,settings:{...s.settings},seed:s.seed,answers:s.answers.map(a=>({...a})),...(s.level===undefined?{}:{level:s.level})};const ok=await this.host.perform(s.child?{type:'learning-lab/complete-child',childVersion:s.childVersion,...base}:{type:'learning-lab/complete-preview',...base});if(this.session===s)s.saved=ok||s.saved;}catch{if(this.session===s)this.host.toast('기록을 저장하지 못했어요. 같은 기록 다시 저장을 눌러 주세요.');}finally{if(this.session===s)s.saving=false;}
 }
 private renderChildHome(snapshot:Snapshot):string{
  const open=labChildLessons(snapshot.state),done=labChildRunsOn(snapshot.state,dayKey(new Date().toISOString()));
  // One inference set a day (plan 03 5.1): after it, the other inference cards rest until tomorrow.
  const inferenceDone=done.some(r=>isTrack(r.lessonId)&&TRACKS[r.lessonId].group==='inference');
  type Item=(typeof LAB_CATALOG)[number];
  const groups:[typeof LAB_SUBJECTS[number],string,(l:Item)=>boolean][]=[['english',LAB_SUBJECT_NAMES.english,l=>l.subject==='english'],['math',LAB_SUBJECT_NAMES.math,l=>l.subject==='math'&&(!l.area||l.area==='calc')],['math','생각하는 수학',l=>l.area==='thinking'],['math','추리',l=>l.area==='inference'],['korean',LAB_SUBJECT_NAMES.korean,l=>l.subject==='korean']];
  return `<header class="kid-head"><h1>배우기</h1><p>하나를 골라서 끝까지 해 봐요.</p></header>${groups.map(([subject,title,match])=>{const list=LAB_CATALOG.filter(l=>match(l)&&open.includes(l.id));if(subject==='english'&&list.length&&this.english)return `<section class="kid-group"><h2>${title}</h2><div class="kid-cards">${this.english.cards(snapshot)}</div></section>`;return list.length?`<section class="kid-group"><h2>${title}</h2><div class="kid-cards">${list.map(l=>{const count=done.filter(r=>r.lessonId===l.id).length,rest=l.area==='inference'&&inferenceDone,level=isTrack(l.id)?`${labTrackFor(snapshot.state,l.id).level}단계 · `:'';return `<button type="button" class="kid-card kid-${subject}${count?' kid-done':''}" data-lab-action="start" data-lesson-id="${e(l.id)}"${rest?' disabled':''}><span class="kid-icon" aria-hidden="true">${e(l.icon)}</span><span class="kid-text"><strong>${e(CHILD_TITLES[l.id]??l.title)}</strong><small>${e(level+(CHILD_NOTES[l.id]??''))}</small></span><span class="kid-state">${count?`✓ 오늘 ${count}번`:rest?'내일 또 해요':'시작 ▶'}</span></button>`;}).join('')}</div></section>`:'';}).join('')}`;
 }
 private renderChildAccess(snapshot:Snapshot):string{
  const child=labChildFor(snapshot.state),name=e(snapshot.state.childName),runs=[...(learningLabFor(snapshot.state).runs??[])].reverse().slice(0,8);
  return `<section class="lab-panel lab-child-access" aria-labelledby="lab-child-title"><div class="lab-section-heading"><h2 id="lab-child-title">${name}에게 열기</h2><span>${child.enabled?'공개 중':'닫힘'}</span></div><p class="lab-muted">켜면 ${name}의 화면에 배우기 메뉴와 오늘 할 일이 생겨요. 난이도는 아래 “영역별 다음 활동 설정”을 그대로 써요. 파닉스는 아래 “영어 진도”대로 자동으로 나오고, AI 영어 회화를 열면 아이용 짧은 대화(AI 톡)가 생겨요.</p><form data-lab-form="child" data-version="${child.version}"><label class="lab-check"><input type="checkbox" name="enabled" ${child.enabled?'checked':''}> ${name} 화면에 새 학습 열기</label><fieldset><legend>열어 줄 활동</legend><div class="lab-check-grid">${LAB_CATALOG.filter(l=>CHILD_TITLES[l.id]).map(l=>`<label class="lab-check"><input type="checkbox" name="lesson" value="${e(l.id)}" ${child.lessonIds.includes(l.id)?'checked':''}> ${e(l.icon)} ${e(l.title)}</label>`).join('')}</div></fieldset>${usesEarnRules(snapshot.state)?`<input type="hidden" name="dailyLimit" value="${child.dailyLimit}"><input type="hidden" name="starsPerSession" value="${child.starsPerSession}"><p class="lab-note" data-testid="lab-rule-stars">별 수와 하루 횟수는 설정의 “별 규칙 (새 학습·게임)”에서 정해요. 영어, 수학, 받아쓰기를 따로 켜고 끌 수 있어요.</p>`:`<div class="lab-settings-grid"><label>하루에 별을 받는 횟수<select name="dailyLimit">${[1,2,3,4].map(n=>`<option value="${n}" ${child.dailyLimit===n?'selected':''}>${n}번</option>`).join('')}</select></label><label>한 번 끝낼 때 별<select name="starsPerSession">${[0,1,2,3].map(n=>`<option value="${n}" ${child.starsPerSession===n?'selected':''}>${n?n+'개':'주지 않음'}</option>`).join('')}</select></label></div>`}<p class="lab-note">별은 맞힌 수가 아니라 끝까지 한 것에 줘요. 횟수를 넘겨도 연습은 계속할 수 있고 별만 더 주지 않아요. 바로 줄지 보호자가 확인할지는 설정의 “별 모으기 설정”(${earnFor(snapshot.state).learningMode==='instant'?'지금: 바로 지급':'지금: 보호자 확인 후 지급'})을 따라요. 파닉스를 열면 아이 기기에서도 AI 읽어주기 소리를 써요.</p><div class="lab-actions"><button class="lab-button lab-primary" type="submit" ${this.settingsBusy?'disabled':''}>아이 공개 설정 저장</button></div></form>${runs.length?`<h3 class="lab-subheading">${name}의 최근 활동</h3><div class="lab-history">${runs.map(r=>`<article><div><h3>${e(LAB_CATALOG.find(l=>l.id===r.lessonId)?.title??r.lessonId)}</h3><p>${e(this.date(r.completedAt))}</p></div><div><strong>연습 ${r.practiced??0} · 답 확인 ${r.correct} · 다시 ${r.review}</strong><small>${r.star==='paid'?`별 ${r.stars}개 지급`:r.star==='pending'?`별 ${r.stars}개 확인 대기`:r.star==='dismissed'?'별 없이 닫음':'별 없음'}</small></div></article>`).join('')}</div>`:''}</section>`;
 }
 private renderHome(snapshot:Snapshot):string{
  const lab=learningLabFor(snapshot.state);
  return `<header class="lab-heading"><div><span class="lab-eyebrow">LEARNING STUDIO · V2</span><h1>학습 테스트</h1><p>알고 있는 것에서, 새로운 상황으로 한 걸음.</p></div><span class="lab-badge">${labChildFor(snapshot.state).enabled?'보호자 테스트 · 아이에게 일부 공개 중':'보호자 전용 · 아이 미공개'}</span></header><details class="lab-intro"><summary>학습 테스트 안내 보기</summary><section class="lab-hero"><span aria-hidden="true">🌱</span><div><h2>정답보다, 어떻게 생각했는지</h2><p>영어는 한 대화 화면과 순서대로 배우는 파닉스로, 수학은 직접 답하며 표현을 연결해요. 활동마다 목표와 단계가 달라요.</p><small>보호자 테스트 기록 · 별 0개 · 아이의 완료 기록과 별도로 보관</small></div></section></details>${([['english','영어 · 듣고, 떠올리고, 말하기',(l:(typeof LAB_CATALOG)[number])=>l.subject==='english'],['math','수학 · 계산을 생활 속 생각으로',(l:(typeof LAB_CATALOG)[number])=>l.subject==='math'&&(!l.area||l.area==='calc')],['math','사고력 · 도형, 규칙, 순서',(l:(typeof LAB_CATALOG)[number])=>l.area==='thinking'],['math','유추·추론 · 단서를 하나씩',(l:(typeof LAB_CATALOG)[number])=>l.area==='inference'],['korean','국어 · 듣고 바르게 쓰기',(l:(typeof LAB_CATALOG)[number])=>l.subject==='korean']] as const).map(([subject,heading,match])=>{const list=LAB_CATALOG.filter(l=>match(l)&&!['english-words','english-reading'].includes(l.id));return `<section class="lab-section"><div class="lab-section-heading"><h2>${heading}</h2><span>${list.length}가지 활동</span></div><div class="lab-catalog">${list.map(l=>`<article class="lab-card lab-card-${subject}"><div class="lab-card-icon" aria-hidden="true">${e(l.icon)}</div><h3>${e(l.title)}</h3><p>${e(l.description)}</p><div class="lab-card-goal">목표 · ${e(l.goal)}</div>${isTrack(l.id)?`<label class="lab-preview-level">해 볼 단계<select data-preview-level aria-label="${e(l.title)} 해 볼 단계">${TRACKS[l.id].levelNames.map((label,i)=>`<option value="${i+1}" ${labTrackFor(snapshot.state,l.id as TrackId).level===i+1?'selected':''}>${i+1} · ${e(label)}</option>`).join('')}</select></label>`:''}${btn('테스트 시작 →','start',`data-lesson-id="${e(l.id)}"`,'primary')}<small>${lab.previews.some(r=>r.lessonId===l.id&&r.contentVersion===LAB_CONTENT_VERSION)?'✓ 보호자 테스트 기록 있음':'새로운 활동 미리 해보기'}</small></article>`).join('')}</div></section>`;}).join('')}${this.renderChildAccess(snapshot)}${this.renderLevels(snapshot)}${this.english?.panel(snapshot)??''}${this.renderSettings()}<section class="lab-panel"><div class="lab-section-heading"><h2>영역별 연습 기록</h2><span>시도한 활동을 모아 봐요</span></div>${Object.keys(lab.previewProgress).length?`<div class="lab-progress-grid">${Object.values(lab.previewProgress).map(p=>`<article><strong>${e(this.skillLabel(p.skillId))}</strong><p>연습 ${p.practiced??0}회 · 답 확인 ${Math.max(0,p.independent+p.supported-p.observed)}회</p><small>다시 연습 ${p.review}회</small></article>`).join('')}</div>`:'<p class="lab-muted">활동을 마치면 연습한 단계와 답을 확인한 문제를 모아 보여 드려요.</p>'}</section><section class="lab-panel"><div class="lab-section-heading"><h2>최근 보호자 테스트</h2><span>최근 ${lab.previews.length}개 · 별 0개</span></div>${lab.previews.length?`<div class="lab-history">${[...lab.previews].reverse().map(r=>`<article><div><h3>${e(LAB_CATALOG.find(l=>l.id===r.lessonId)?.title??r.lessonId)}</h3><p>${e(r.actorName)} · ${e(this.date(r.completedAt))}</p></div><div><strong>연습 ${r.practiced??0} · 답 확인 ${r.correct} · 다시 ${r.review}</strong><small>설정 v${r.settingsVersion} · ${r.total}단계</small></div></article>`).join('')}</div>`:'<p class="lab-muted">위에서 활동을 선택해 끝까지 해 보세요. 실패한 저장은 같은 기록으로 다시 시도할 수 있어요.</p>'}</section><footer class="lab-footer"><p>기존에 공개한 학습과 보상 기록은 이전 메뉴에서 관리해요.</p><button class="lab-button lab-quiet" data-action="learning-legacy">이전 학습 관리·기록 열기 →</button></footer>`;
 }
 private skillLabel(id:string):string{
  const parts=id.split('.'),last=parts.at(-1)??'';
  const labels:Record<string,string>={model:'뜻·소리 시범',recall:'낱말 떠올리기',reuse:'새 상황에서 쓰기',decode:'스스로 읽기',transfer:'새 낱말·상황에 적용',connected:'짧은 글 읽기',meaning:'뜻 확인',money:'돈으로 나타내기',groups:'묶음으로 나타내기',symbolic:'식으로 나타내기',fresh:'새 문제에 적용',equal:'같은 수 묶기',addition:'덧셈으로 연결',multiply:'곱셈으로 연결','within-hour':'한 시간 안의 관계','across-hour':'시간을 넘는 관계',start:'시작 시각',duration:'걸린 시간','within-month':'같은 달 날짜','across-month':'달을 넘는 날짜',constant:'일정한 간격',alternating:'번갈아 규칙'};
  if(id.startsWith('korean.dictation.'))return `받아쓰기 · ${DICTATION_LEVELS.find(l=>`l${l.level}`===last)?.title??last}`;
  if(id.startsWith('math.ladder.c'))return `계산 사다리 · ${TRACKS['math-ladder'].levelNames[Number(last.slice(1))-1]??last}`;
  if(id.startsWith('math.bundle.l'))return `묶음 놀이 · ${TRACKS['math-bundle'].levelNames[Number(last.slice(1))-1]??last}`;
  if(id.startsWith('math.times.d'))return `구구단 ${(parts[2]??'').slice(1)}단 · ${{mat:'똑같이 담기',skip:'뛰어 세기',count:'묶어 세기',sum:'같은 수 더하기',name:'곱셈식으로 쓰기',fact:'곱셈',box:'□ 찾기',story:'문장제'}[last]??last}`;
  if(id.startsWith('think.')){const names:Record<string,string>={shapes:'도형',rules:'규칙',order:'순서',analogy:'짝 관계',odd:'하나만 달라요',matrix:'빠진 칸 찾기',symbol:'같은 모양의 값',clue:'단서 추리',why:'왜 그럴까'};const kinds:Record<string,string>={same:'같은 모양',turned:'돌린 모양','half-turn':'반 바퀴','mirror':'거울',blocks:'보이는 블록','blocks-hidden':'가려진 블록',fit:'조각 맞추기',ab:'AB 반복',aab:'AAB 반복',middle:'가운데 빈칸',extend:'이어 놓기',constant:'같은 수만큼',alternating:'번갈아',color:'색',shape:'모양',kind:'종류',use:'쓰임새',number:'수',word:'말',next:'다음에 일어날 일'};return `${names[parts[1]??'']??'사고력'} · ${kinds[last]??last.replace(/^l(\d)$/,'$1단계').replace(/^picture(\d)$/,'그림 $1단계').replace(/^story(\d)$/,'일의 순서 $1장').replace(/^height(\d)$/,'키 순서 $1').replace(/^cause(\d)$/,'원인 $1단계')}`;}
  if(id.startsWith('english.phonics.'))return `파닉스 ${getPhonicsUnit(parts[2]??'')?.title??parts[2]} · ${{listen:'듣기',read:'읽기',copy:'따라 쓰기',spell:'철자 떠올리기',recall:'낱말 떠올리기',sentence:'문장 읽기',meaning:'뜻 확인'}[last]??last}`;
  if(id.startsWith('english.conversation.'))return `영어 대화 · ${{play:'함께 놀기',shop:'가게 놀이',build:'만들기'}[last]??'시나리오'}`;
  if(id.startsWith('english.'))return `${parts[1]==='reading'?'영어 읽기':'영어 낱말'} · ${parts[2]==='ai-ay'?'ai / ay':parts[2]==='silent-e'?'silent e':'CVC'} · ${labels[last]??'연습'}`;
  if(id.startsWith('math.addition.'))return `두 자리 덧셈 · ${last==='regroup'?'받아올림':'받아올림 없이'}`;
  if(id.startsWith('math.subtraction.'))return `두 자리 뺄셈 · ${last==='regroup'?'받아내림':'받아내림 없이'}`;
  const area:Record<string,string>={transfer:'표현 연결',clock:'시간',calendar:'날짜',groups:`${parts[2]}개씩 묶기`,patterns:'수 규칙'};
  return `${area[parts[1]??'']??'학습'} · ${labels[last]??'연습'}`;
 }
 private date(value:string):string{const d=new Date(value);return Number.isNaN(d.getTime())?'날짜 확인 필요':new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'}).format(d);}
 private select(name:keyof LabSettings,label:string,options:[string|number,string][]):string{return `<label>${e(label)}<select name="${name}">${options.map(([value,text])=>`<option value="${e(value)}" ${this.draft?.[name]===value?'selected':''}>${e(text)}</option>`).join('')}</select></label>`;}
 private renderSettings():string{
  const calculation:[string,string][]=[['no-regroup','받아올림·내림 없이'],['regroup','받아올림·내림 포함'],['mixed','두 유형 섞어서']];
  return `<section class="lab-panel"><div class="lab-section-heading"><h2>영역별 다음 활동 설정</h2><span>저장한 설정 v${this.draftVersion}</span></div><p class="lab-muted">잘하는 영역은 유지하고, 필요한 기술만 조절해요. 설정 저장 후 시작하는 활동에 적용돼요.</p>${this.draftStale?`<div class="lab-alert" role="status">다른 기기에서 설정이 바뀌었어요. 입력은 보관했어요. 최신 설정을 불러온 뒤 다시 조절해 주세요.${btn('최신 설정 불러오기','reset-settings')}</div>`:''}<form data-lab-form="settings"><fieldset><legend>영어</legend><div class="lab-settings-grid">${this.select('topic','대화 장면',[['play','함께 놀기'],['shop','가게 놀이'],['build','만들기']])}${this.select('conversationSupport','대화 도움',[['guided','문장·단어 도움 넉넉히'],['light','필요할 때만 도움']])}${this.select('phonicsUnit','파닉스 시작 단원',PHONICS_UNITS.map(u=>[u.id,`${u.number?String(u.number).padStart(2,'0')+' · ':''}${u.title}`]))}</div></fieldset><p class="lab-note">아는 단원은 건너뛰어 선택할 수 있어요. ai / ay는 교재 단원이 아닌 앱 보충 자료예요.</p><fieldset><legend>수학</legend><div class="lab-settings-grid">${this.select('addition','두 자리 덧셈',calculation)}${this.select('subtraction','두 자리 뺄셈',calculation)}${this.select('moneyUnit','돈 표현 단위',[[100,'100원 동전'],[1000,'1,000원 지폐'],[10000,'10,000원 지폐']])}${this.select('clockLevel','시간 관계',[[1,'같은 시간 안에서'],[2,'한 시간을 넘어서'],[3,'시작 시각·걸린 시간']])}${this.select('calendarLevel','날짜 관계',[[1,'같은 달 안에서'],[2,'달을 넘어서']])}${this.select('groupSize','같은 수 묶기',[[2,'2개씩 묶기'],[3,'3개씩 묶기']])}${this.select('patternLevel','수 규칙',[[1,'일정한 간격'],[2,'두 규칙 번갈아']])}</div></fieldset><fieldset><legend>국어</legend><div class="lab-settings-grid"><label>받아쓰기 단계<select name="dictationLevel">${DICTATION_LEVELS.map(l=>`<option value="${l.level}" ${(this.draft?.dictationLevel??1)===l.level?'selected':''}>${l.level}단계 · ${e(l.title)} (${e(l.note)})</option>`).join('')}</select></label></div></fieldset><p class="lab-note">받아쓰기는 기기의 한국어 음성으로 읽어 줘요. 띄어쓰기와 문장 부호는 채점하지 않아요.</p><div class="lab-actions"><button class="lab-button lab-primary" type="submit" ${this.settingsBusy||this.draftStale?'disabled':''}>${this.settingsBusy?'저장하고 있어요…':'다음 활동 설정 저장'}</button>${btn('저장된 설정 불러오기','reset-settings','','quiet')}</div><p class="lab-note">아이에게 연 활동도 이 설정의 난이도로 나와요. 저장하면 진행 중이던 활동은 새 설정으로 다시 시작해요.</p></form></section>`;
 }
 private renderSession(s:Session,legacy=false):string{
  const lesson=s.lesson,total=lesson.steps.length;
  if(s.finished)return this.renderSummary(s);
  if(lesson.id==='english-conversation'&&!s.paused&&!s.stale){
   const top=`<div class="lab-runner-top">${btn('← 활동 목록','back','','quiet')}<span class="lab-badge">보호자 테스트 · 아이 미공개</span>${btn('잠깐 쉬기','pause','','quiet')}</div>`;
   // Voice first: one start button, then hands-free. The typed and recorded chat stays one tap away.
   if(this.host.realtime&&!this.legacyCoachOpen)return `<div class="lab-runner lab-voice">${top}${renderRealtimePanel(this.host.realtime.view())}<p class="voice-switch">${btn('⌨ 글자·녹음으로 대화하기 (이전 방식)','legacy-coach-toggle','','quiet')}</p></div>`;
   return `<div class="lab-runner lab-conversation">${top}${this.host.realtime?`<p class="voice-switch">${btn('🎙 버튼 없이 말로 대화하기','legacy-coach-toggle','','quiet')}</p>`:''}${this.renderCoach()}</div>`;
  }
  // Dictation needs the device keyboard and the thinking sets keep their clue strip, so they keep their own screens; every other child activity uses the docked layout.
  if(s.child&&lesson.id!=='korean-dictation'&&!isTrack(lesson.id))return renderKidStep(s,CHILD_TITLES[lesson.id]??lesson.title,this.host.reader?.view());
  const q=lesson.steps[s.index]!;
  const top=s.child?`<div class="lab-runner-top kid-top">${btn('✕ 그만하기','back','','quiet')}<div class="kid-dots" aria-hidden="true">${lesson.steps.map((_,i)=>`<i class="${i<s.index?'done':i===s.index?'now':''}"></i>`).join('')}</div>${btn(s.paused?'계속':'쉬기','pause','','quiet')}</div><div class="lab-progress-caption"><span>${e(lesson.icon)} ${e(CHILD_TITLES[lesson.id]??lesson.title)}</span><span>${s.index+1} / ${total}</span></div>`:`<div class="lab-runner-top">${btn('← 활동 목록','back','','quiet')}<span class="lab-badge">보호자 테스트 · 별 0개</span>${btn(s.paused?'계속하기':'잠깐 쉬기','pause','','quiet')}</div><div class="lab-goal"><span>${e(lesson.icon)} ${e(lesson.title)}</span><p>${e(lesson.goal)}</p>${lesson.id==='english-phonics'?this.sourceLabel(s):''}</div><div class="lab-progress-caption"><span>${s.index+1} / ${total}단계</span><span>${e(q.title)}</span></div>`;
  return `<div class="lab-runner${s.child?' kid-runner':''}">${top}<div class="lab-progress" role="progressbar" aria-label="활동 진행" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${s.index+1}"><span style="width:${(s.index+1)/total*100}%"></span></div>${s.stale?`<section class="lab-question lab-paused"><h1>${s.child?'학습이 바뀌었어요':'설정이 바뀌었어요'}</h1><p>${s.child?'엄마 아빠가 학습을 바꿨어요. 처음부터 다시 해 봐요.':'활동을 시작한 뒤 다른 기기에서 설정을 저장했어요. 새 설정으로 다시 시작해 주세요. 저장한 테스트 기록은 그대로 보관돼요.'}</p>${s.child?btn('배우기로 돌아가기','back','','primary'):btn('새 설정으로 다시 시작','restart','','primary')}</section>`:s.paused?`<section class="lab-question lab-paused"><span aria-hidden="true">☁️</span><h1>잠깐 쉬어 가요</h1><p>${s.child?'준비되면 이어서 해요.':'소리와 AI 연결을 멈췄어요. 준비되면 이어서 해요.'}</p>${btn('계속하기','pause','','primary')}</section>`:isTrack(lesson.id)?this.renderThink(q,s,total):`${lesson.id==='english-conversation'?this.renderCoach():''}<section class="lab-question" ${q.kind==='practice'?`data-practice-mode="${q.mode}"`:''} aria-labelledby="lab-question-title"><span class="lab-eyebrow">${q.kind==='practice'&&q.mode==='conversation'?'시나리오 미리보기 · 고정 검수 콘텐츠':q.context==='changed'?'새로운 상황에 써 보기':q.context==='symbolic'?'기호와 생각 연결하기':'함께 생각하는 한 단계'}</span><h1 id="lab-question-title">${e(q.prompt)}</h1>${q.kind==='practice'?this.renderPractice(q,s):q.visual?this.renderStepVisual(q,s):''}${q.kind==='dictation'?renderDictation(q,{input:s.input,locked:!!s.pending,hint:s.hint,revealed:s.revealed,child:s.child,canSpeak:this.host.speaker?.available()??false}):q.kind==='spelling'?this.renderSpelling(q,s):q.kind==='number'?this.renderNumber(q,s):q.kind==='choice'?`<div class="lab-choices">${q.options.map(o=>btn(o.label,'choice',`data-option-id="${e(o.id)}"`,'choice',!!s.pending)).join('')}</div>`:''}${s.hint?`<p class="lab-hint">💡 ${e(q.hint)}</p>`:''}${s.revealed&&q.kind!=='practice'&&q.kind!=='dictation'?`<div class="lab-model">함께 보는 답 <strong>${e(q.answer)}</strong><p>${e(q.explanation)}</p></div>`:''}<div class="lab-feedback" role="status">${e(s.feedback||(s.child?'천천히 해도 괜찮아요.':'서두르지 않아도 괜찮아요. 필요하면 도움을 선택해요.'))}</div>${q.kind==='practice'&&!s.pending?btn(s.index+1===total?'연습 마치기':'연습했어요 · 다음 →','practice-next',`data-step-id="${e(q.id)}"`,'primary'):''}${s.pending?btn(s.index+1===total?(s.child?'다 했어요! ✦':'활동 마치고 기록하기'):(s.child?'다음 →':'다음 단계 →'),'next','','primary'):`<div class="lab-actions">${btn('💡 힌트','hint','','quiet')}${btn(q.kind==='practice'?'글자·모델 함께 보기':q.kind==='dictation'?'정답 보고 따라 쓰기':'풀이 함께 보기','model','','quiet')}${q.kind!=='practice'&&(s.hint||s.revealed)?btn(s.child?'다음에 다시 할래요':'다시 연습으로 기록하고 넘어가기','review','','quiet'):''}</div>`}</section>`}</div>`;
 }
 private renderStepVisual(q:LabStep,s:Session):string{
  const v=q.visual;if(!v)return '';
  if(v.kind==='clock'&&!s.revealed&&!s.pending){
   if(q.skillId.endsWith('.start')&&v.endHour!==undefined&&v.endMinute!==undefined)return renderLabVisual({kind:'clock',hour:v.endHour,minute:v.endMinute});
   if(!q.skillId.endsWith('.duration'))return renderLabVisual({kind:'clock',hour:v.hour,minute:v.minute});
  }
  return renderLabVisual(v,false,s.revealed||!!s.pending);
 }
 private renderNumber(q:Extract<LabStep,{kind:'number'}>,s:Session):string{
  const format=q.format==='time'?'시각은 09:30처럼 입력해요.':q.format==='date'?'날짜는 2026-03-02처럼 입력해요.':'숫자를 직접 입력해요.';
  return `<form data-lab-form="answer" class="lab-answer-form"><label for="lab-answer">내가 생각한 답</label><div class="lab-answer-line"><input id="lab-answer" name="answer" inputmode="numeric" autocomplete="off" maxlength="16" value="${e(s.input)}" aria-describedby="lab-answer-format" ${s.pending?'disabled':''}><button type="submit" class="lab-button lab-primary" ${s.pending?'disabled':''}>답 확인</button></div><small id="lab-answer-format">${format} 키보드 Enter로도 확인할 수 있어요.</small><div class="lab-keypad" aria-label="숫자 입력판">${['1','2','3','4','5','6','7','8','9','clear','0','back',...(q.format==='time'?[':']:q.format==='date'?['-']:[])].map(n=>btn(n==='clear'?'지우기':n==='back'?'⌫':n,'digit',`data-digit="${n}"`,'key',!!s.pending)).join('')}</div></form>`;
 }
 private renderPractice(q:Extract<LabStep,{kind:'practice'}>,s:Session):string{
  const hidden=q.mode==='recall'&&!s.revealed,hideLabel=hidden&&q.visual?.kind==='word'&&q.visual.label.toLowerCase().includes(q.target.toLowerCase()),show=q.mode==='model'||q.mode==='read'||q.mode==='transfer-read'||s.revealed;
  return `${q.visual?renderLabVisual(q.visual,hideLabel):''}<p class="lab-cue">${e(q.cue)}</p>${hidden?'<div class="lab-recall">답을 떠올려 말해 보세요. 아직 글자를 보여 주지 않아요.</div>':''}${show?`<div class="lab-model"><p class="lab-target" lang="en">${e(q.target)}</p>${s.revealed?`<p>${e(q.explanation)}</p>`:''}</div>`:''}${q.readingKey?this.renderReader(s):''}${q.helperWords.length?`<p class="lab-note">미리 알려 주는 도움 단어: <span lang="en">${q.helperWords.map(e).join(' · ')}</span></p>`:''}`;
 }
 private sourceLabel(s:Session):string{
  const unit=getPhonicsUnit(s.settings.phonicsUnit??'01')!;
  return `<p class="phonics-source">${unit.number?`${unit.number}단원 · `:''}${e(unit.title)} · 단어 ${s.seed+1}–${Math.min(s.seed+2,unit.words.length)} / ${unit.words.length}<br>${unit.origin==='source'?`참고: 15분 파닉스 · 교재 ${unit.printedPages.join('–')}쪽 / PDF ${unit.pdfPages.join('–')}쪽`:'앱에서 추가한 보충 자료 · PDF의 독립 단원이 아니에요.'}</p><div class="phonics-flow" aria-label="학습 순서">듣기 → 읽기 → 쓰기 → 떠올리기 → 문장 → 복습</div>`;
 }
 private renderReader(s:Session):string{
  const reader=this.host.reader?.view();return `<div class="lab-listen">${btn('🔊 AI 소리 듣기','listen','','secondary',!!s.pending||reader?.phase==='loading')}${reader?.canReplay?btn(reader.phase==='blocked'?'▶ 소리 재생':'↻ 같은 음성 다시 듣기','reader-replay','','secondary',!!s.pending):''}${reader?.phase==='playing'?btn('소리 멈추기','reader-stop','','quiet'):''}<small>AI가 생성한 음성이에요. 듣고 천천히 따라 해 보세요.</small><p role="status">${e(reader?.message??'')}</p></div>`;
 }
 private renderSpelling(q:Extract<LabStep,{kind:'spelling'}>,s:Session):string{
  const copy=q.mode==='copy';return `<section class="phonics-writing"><span class="lab-badge">${copy?'보고 따라 쓰기 · 도움 학습':'안 보고 철자 떠올리기'}</span>${copy||s.revealed?`<p class="lab-target" lang="en">${e(q.target)}</p>`:''}<form data-lab-form="answer" class="lab-answer-form"><label for="lab-answer">영어 철자 쓰기</label><div class="lab-answer-line"><input id="lab-answer" name="answer" lang="en" inputmode="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="24" value="${e(s.input)}" ${s.pending?'disabled':''}><button class="lab-button lab-primary" type="submit" ${s.pending?'disabled':''}>철자 확인</button></div></form><div class="phonics-letters" aria-label="영어 글자 입력판">${[...new Set(q.letters)].map(letter=>btn(letter,'letter',`data-letter="${e(letter)}"`,'key',!!s.pending)).join('')}${btn('⌫','letter','data-letter="back"','quiet',!!s.pending)}${btn('모두 지우기','letter','data-letter="clear"','quiet',!!s.pending)}</div>${this.renderReader(s)}<div class="phonics-ink"><h3>손가락으로 써 보기</h3><canvas data-writing-pad width="640" height="180" aria-label="손글씨 연습판"></canvas>${btn('연습판 지우기','ink-clear','','quiet')}<small>이 연습판은 저장·전송하지 않아요. 손글씨 자동 채점은 하지 않고, 위에서 입력한 철자만 확인해요.</small></div></section>`;
 }
 private renderCoach():string{
  const c=this.host.coach.view(),busy=['checking','recording','sending','speaking'].includes(c.phase),recording=c.phase==='recording';
  const phase={idle:'연결 전',checking:'연결 확인 중',ready:'대화할 준비가 됐어요',recording:'듣고 있어요',sending:'답변을 준비하고 있어요',speaking:'AI가 말하고 있어요','audio-blocked':'소리 재생을 눌러 주세요',error:'연결을 확인해 주세요'}[c.phase];
  const messages=c.messages.map(m=>`<article class="lab-chat-${m.role==='assistant'?'assistant':'user'}" data-message-role="${m.role}" data-message-status="${m.status??'complete'}"><strong class="chat-author">${m.role==='assistant'?'AI 선생님':'나'}</strong>${m.modelPhrase?`<p class="chat-model" lang="en">${e(m.modelPhrase)}</p>`:''}<p class="chat-text" ${m.role==='assistant'?'lang="en"':''}>${e(m.text)}</p>${m.hint?`<small class="chat-hint">${e(m.hint)}</small>`:''}${m.status==='sending'?'<small class="chat-delivery">보내는 중…</small>':m.status==='failed'?'<small class="chat-delivery">전송 실패 · 자동으로 다시 보내지 않았어요</small>':''}${m.role==='assistant'&&m.hasAudio&&m.id?btn(c.phase==='audio-blocked'?'▶ 소리 재생':'🔊 이 답변 다시 듣기','coach-replay',`data-message-id="${e(m.id)}"`,'secondary',['checking','recording','sending'].includes(c.phase)):''}</article>`).join('');
  return `<section class="lab-coach conversation-screen" aria-labelledby="lab-coach-title"><header class="chat-header"><div><h1 id="lab-coach-title">AI 영어 회화</h1><p>같은 대화에서 글도 보고, 목소리도 들어요.</p></div><span class="lab-badge">보호자 테스트</span></header><div class="chat-toolbar">${btn('AI 연결 상태 확인','coach-check','','secondary',busy)}${btn('음성만 멈추기','coach-audio-stop','','quiet')}${btn('새 대화','coach-leave','','quiet')}</div><div class="lab-coach-status" role="status"><strong>${e(phase)}</strong><small>${e(c.message)}</small></div><div class="lab-chat" role="log" aria-live="polite" aria-relevant="additions text" aria-label="글과 음성이 함께 있는 AI 대화">${messages||'<div class="chat-welcome"><span aria-hidden="true">💬</span><p>하고 싶은 말을 글이나 목소리로 전해 보세요.</p><small>AI는 왼쪽, 내 말은 오른쪽에 쌓여요.</small></div>'}${c.phase==='sending'?'<div class="chat-thinking" role="status">AI 선생님이 답하고 있어요 <span aria-hidden="true">···</span></div>':''}</div><form data-lab-form="coach" class="lab-coach-form chat-composer" aria-label="말하거나 글 보내기"><label for="lab-coach-message">글로 말하기</label><textarea id="lab-coach-message" name="message" maxlength="500" rows="1" placeholder="I want to play soccer." ${busy?'disabled':''}>${e(this.coachText)}</textarea><div class="chat-compose-actions">${btn(recording?'녹음 마치고 보내기':'🎙 마이크로 말하기',recording?'coach-stop':'coach-record','','secondary',recording?false:c.available!==true||busy)}<button type="submit" class="lab-button lab-primary" ${busy||c.available!==true?'disabled':''}>보내기 ↑</button></div></form><small class="chat-privacy">AI가 생성한 목소리예요. 대화와 음성은 이 화면의 메모리에만 남고, 다시 듣기는 같은 음성을 재생해요.</small></section>`;
 }
 /** Plan 05: moving up a level is a milestone of its own, judged once per level by the server's `level-up` rule. */
 private claimLevelUp(s:Session,run:{level?:number;levelAfter?:number}):void{
  if(!s.child||!this.host.claim||!isTrack(s.lesson.id)||run.level===undefined||run.levelAfter===undefined||run.levelAfter<=run.level)return;
  void this.host.claim('level-up',`${s.lesson.id}-L${run.levelAfter}`,`${CHILD_TITLES[s.lesson.id]??s.lesson.title} ${run.levelAfter}단계`).then(earn=>{
   const lines=earnNoticeLines(earn);if(!lines.length)return;
   s.bonus=lines;if(this.session===s)this.host.render();
  }).catch(()=>{/* no stars is fine */});
 }
 private renderSummary(s:Session):string{
  const result=evaluateLabAnswers(s.lesson,s.answers);
  const unit=s.lesson.id==='english-phonics'?getPhonicsUnit(s.settings.phonicsUnit??'01'):undefined;
  const continuation=unit&&s.saved?(s.seed+2<unit.words.length?btn('다음 두 단어 배우기 →','phonics-continue','','primary'):unit.origin==='source'&&unit.number<22?btn('다음 단원으로 →','phonics-next-unit','','primary'):btn('이 단원 다시 연습','phonics-continue','','primary')):'';
  if(s.child){
   const snapshot=this.host.snapshot(),run=snapshot?(learningLabFor(snapshot.state).runs??[]).find(r=>r.id===s.runId):undefined;
   const moved=run?.level!==undefined&&run.levelAfter!==undefined&&isTrack(s.lesson.id)?run.levelAfter>run.level?`<p class="kid-level kid-level-up">🪜 한 칸 올라갔어요! 이제 ${run.levelAfter}단계예요.</p>`:run.levelAfter<run.level?'<p class="kid-level">다음에는 한 칸 쉬운 문제로 다시 다져요. 그것도 멋진 연습이에요.</p>':'':'';
   return renderKidSummary({title:CHILD_TITLES[s.lesson.id]??s.lesson.title,saved:s.saved,saving:s.saving,stale:s.stale,balance:snapshot?.state.balance??0,star:run?{state:run.star,stars:run.stars}:undefined,jobs:snapshot?labToday(snapshot):[],lessonId:s.lesson.id,detail:moved+(s.bonus?.length?`<div class="kid-level-stars" role="status">${s.bonus.map(line=>`<p>${e(line)}</p>`).join('')}</div>`:'')+renderDictationResult(s.lesson,s.answers)});
  }
  return `<section class="lab-summary lab-panel"><span class="lab-summary-icon" aria-hidden="true">🌱</span><span class="lab-eyebrow">LEARNING IS A PROCESS</span><h1>한 걸음씩 끝까지 해 봤어요</h1><p>${e(s.lesson.title)} · ${result.total}단계</p>${renderDictationResult(s.lesson,s.answers)}<div class="lab-summary-counts"><div><strong>${result.practiced??0}</strong><span>연습한 단계</span></div><div><strong>${result.correct}</strong><span>답 확인</span></div><div><strong>${result.review}</strong><span>다시 연습</span></div></div><p class="lab-note">말하기·읽기는 연습 완료만 기록해요. 철자·수학 문제는 답을 확인해요.<br>보호자 테스트 · 별 0개</p><div class="lab-save-status" role="status">${s.saved?'<p>테스트 기록을 저장했어요.</p>':s.stale?'<p>설정이 바뀌었어요. 최신 설정으로 다시 테스트해 주세요.</p>':s.saving?'<p>기록을 저장하고 있어요…</p>':'<p>테스트 기록을 아직 저장하지 못했어요. 입력한 결과는 이 화면에 보관했어요.</p>'}</div><div class="lab-actions">${!s.saved&&!s.saving&&!s.stale?btn('같은 기록 다시 저장','retry-save','','primary'):''}${s.stale?btn('새 설정으로 다시 시작','restart','','primary'):''}${continuation}${btn('테스트 목록으로','back','','secondary',s.saving)}</div></section>`;
 }
}
