/** Child screens of the English path (plan/v1/02): the placement game, phonics sessions, the word book and AI talk,
 * plus the guardian's progress panel. One job per screen, big targets, no red marks. Nothing unfinished is stored. */
import type {Snapshot} from './backend.ts';
import type {ReaderPort} from './learning-reader.ts';
import {LearningAudio} from './learning-audio.ts';
import {labEscape as e} from './learning-lab-visuals.ts';
import {earnNoticeLines} from './earn-notice.ts';
import {dayKey,type EarnOutcome,type EarnRuleId} from '../supabase/functions/_shared/domain.ts';
import {PHONICS_UNITS,getPhonicsUnit} from '../supabase/functions/_shared/phonics-curriculum.ts';
import {ENGLISH_BANDS,TALK_SCENES,TALK_TURNS,TALK_BYE,talkKo,type TalkScene} from '../supabase/functions/_shared/english-bank.ts';
import {englishFor,englishOpen,talkOpen,englishToday,buildEnglishSession,buildPlacementSession,wordBook,talkWords,courseWordsIn,bandOf,dueWords,MASTERY,
 type EnglishAction,type EnglishSession,type EnglishStep,type EnglishAnswer,type EnglishState} from '../supabase/functions/_shared/english.ts';
import type {RealtimePort} from './learning-realtime.ts';

export interface EnglishHost {
 snapshot:()=>Snapshot|null;mode:()=>'demo'|'cloud';render:()=>void;toast:(message:string)=>void;
 perform:(action:EnglishAction,requestId?:string)=>Promise<boolean>;
 /** Asks the star rules for this finish. Any failure means "no stars" and never blocks the finish screen. */
 claim:(ruleId:EarnRuleId,key:string,label?:string)=>Promise<EarnOutcome|null>;
 /** The hands-free voice call. Without it, or when it cannot connect, a talk uses its prepared lines. */
 realtime?:RealtimePort;
 reader?:ReaderPort;
}
interface Run {type:'run';session:EnglishSession;placement?:{band:number;round:number};runId:string;index:number;answers:EnglishAnswer[];tries:number;help:boolean;
 input:string;feedback:string;revealed:boolean;answered:boolean;sound:'idle'|'failed';finished:boolean;saving:boolean;saved:boolean;before:EnglishState;notes:string[];}
interface TalkLine {who:'ai'|'me';text:string;ko?:string;}
interface Talk {type:'talk';scene:TalkScene|null;talkId:string;turn:number;lines:TalkLine[];choices:string[];choicesKo:string[];phase:'idle'|'sending';live:boolean;closing:boolean;picks:number;
 used:string[];targets:string[];finished:boolean;saved:boolean;notes:string[];}
type View=Run|Talk|{type:'book'};
const btn=(label:string,action:string,extra='',tone='secondary',disabled=false)=>`<button type="button" class="lab-button lab-${tone}" data-en-action="${e(action)}" ${extra}${disabled?' disabled':''}>${label}</button>`;
const identity=(s:Snapshot)=>JSON.stringify([s.familyId,s.me.id,s.me.role]);
const isTest=(session:EnglishSession)=>session.kind==='check'||session.kind==='placement';
const hasAnswer=(step:EnglishStep):step is Extract<EnglishStep,{answer:string}>=>step.kind==='spell'||step.kind==='pick'||step.kind==='meaning';

export class EnglishController {
 private view:View|null=null;private actor='';
 private readonly player:LearningAudio;
 constructor(private readonly host:EnglishHost){
  this.player=new LearningAudio(()=>this.host.render());
  if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)this.quiet();});
 }
 /** True while the child is inside one of these screens. */
 active(snapshot:Snapshot):boolean{this.reconcile(snapshot);this.syncTalk();return !!this.view;}
 /** Hide the menus while a session or a talk is running. */
 focused(snapshot:Snapshot):boolean{return this.active(snapshot)&&this.view!.type!=='book';}
 private quiet():void{this.host.reader?.stop();this.player.clear();if(this.view?.type==='talk'&&this.view.live)this.host.realtime?.leave();if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();}
 leave():void{this.quiet();this.view=null;this.actor='';}
 private reconcile(snapshot:Snapshot):void{
  const allowed=snapshot.me.role==='child'&&(englishOpen(snapshot.state)||talkOpen(snapshot.state));
  if(this.view&&(!allowed||this.actor!==identity(snapshot)||(this.view.type==='talk'?!talkOpen(snapshot.state):!englishOpen(snapshot.state))))this.leave();
 }

 // ---------- entry points ----------
 /** Cards for the child's learning page. */
 cards(snapshot:Snapshot):string{
  const state=snapshot.state,parts:string[]=[];
  const card=(action:string,icon:string,title:string,note:string,stateText:string,done=false)=>`<button type="button" class="kid-card kid-english${done?' kid-done':''}" data-en-action="${action}"><span class="kid-icon" aria-hidden="true">${icon}</span><span class="kid-text"><strong>${e(title)}</strong><small>${e(note)}</small></span><span class="kid-state">${e(stateText)}</span></button>`;
  if(englishOpen(state)){
   const today=englishToday(state,new Date().toISOString()),english=englishFor(state),met=Object.keys(english.words).length;
   parts.push(card('start',today.kind==='placement'?'🧭':'🔤',today.title,today.note,today.kind==='rest'?'내일 또 만나요':today.done?'✓ 한 번 더':'시작 ▶',today.done));
   parts.push(card('book','📒','내 낱말장',met?`낱말 ${met}개를 모았어요`:'만난 낱말이 여기에 모여요','보기 ▶'));
  }
  if(talkOpen(state)){
   const done=englishFor(state).talks.some(talk=>talk.day===dayKey(new Date().toISOString()));
   parts.push(card('talk','💬','AI 톡','영어로 짧게 이야기해요',done?'✓ 한 번 더':'시작 ▶',done));
  }
  return parts.join('');
 }
 /** Opens today's job (placement or session), the word book or a talk. */
 async open(what:'start'|'book'|'talk'):Promise<void>{
  const snapshot=this.host.snapshot();if(!snapshot||snapshot.me.role!=='child')return;
  this.quiet();this.actor=identity(snapshot);
  if(what==='talk'){if(!talkOpen(snapshot.state))return;this.view={type:'talk',scene:null,talkId:crypto.randomUUID(),turn:0,lines:[],choices:[],choicesKo:[],phase:'idle',live:false,closing:false,picks:0,used:[],targets:talkWords(snapshot.state,new Date().toISOString()),finished:false,saved:false,notes:[]};this.host.render();return;}
  if(!englishOpen(snapshot.state))return;
  if(what==='book'){this.view={type:'book'};this.host.render();return;}
  const english=englishFor(snapshot.state),now=new Date().toISOString(),today=englishToday(snapshot.state,now);
  const placement=today.kind==='placement'?{band:english.placement.band,round:english.placement.round}:undefined;
  const session=placement?buildPlacementSession(placement.band,placement.round):buildEnglishSession(english,dayKey(now));
  if(!session){this.host.toast('오늘 복습할 낱말이 없어요. 내일 또 만나요!');this.view=null;this.host.render();return;}
  this.view={type:'run',session,...(placement?{placement}:{}),runId:crypto.randomUUID(),index:0,answers:[],tries:0,help:false,input:'',feedback:'',revealed:false,answered:false,sound:'idle',finished:false,saving:false,saved:false,before:english,notes:[]};
  this.host.render();await this.autoPlay();
 }

 // ---------- sound ----------
 private step():EnglishStep|undefined{const v=this.view;return v?.type==='run'&&!v.finished?v.session.steps[v.index]:undefined;}
 /** The AI narrator says course words. When it cannot (demo, not deployed yet, service down) the device voice reads instead, so a session never stops on sound. */
 private async say(text:string,audio?:{unit:string;item:string}):Promise<boolean>{
  const reader=this.host.reader;
  if(audio&&reader&&this.host.mode()==='cloud'){await reader.read(audio.unit,audio.item);const phase=reader.view().phase;if(phase!=='error')return true;}
  if(typeof speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')return false;
  speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang='en-US';utterance.rate=0.8;speechSynthesis.speak(utterance);return true;
 }
 private needsSound(step:EnglishStep):boolean{return step.kind==='listen'||(step.kind==='pick'&&step.by==='sound')||(step.kind==='spell'&&step.hear);}
 private async autoPlay():Promise<void>{const step=this.step();if(step&&this.needsSound(step))await this.play();}
 private async play():Promise<void>{
  const v=this.view,step=this.step();if(v?.type!=='run'||!step)return;
  const ok=await this.say(step.kind==='sentence'||step.kind==='meaning'?step.text:step.word,step.audio);
  if(this.view===v&&this.step()===step){v.sound=ok?'idle':'failed';this.host.render();}
 }

 // ---------- clicks ----------
 async handleClick(source:HTMLElement):Promise<void>{
  const snapshot=this.host.snapshot();if(!snapshot)return;
  const action=source.dataset.enAction??'';
  if(snapshot.me.role==='admin'){await this.guardianClick(snapshot,action,source);return;}
  this.reconcile(snapshot);
  if(action==='start'||action==='book'||action==='talk'){await this.open(action);return;}
  const v=this.view;if(!v)return;
  if(action==='leave'){this.leave();this.host.render();return;}
  if(v.type==='talk'){await this.talkClick(v,action,source);return;}
  if(v.type!=='run'||v.saving)return;
  if(v.finished){if(action==='retry-save')await this.save(v);else if(action==='again'){this.view=null;await this.open('start');}this.host.render();return;}
  const step=this.step();if(!step)return;
  if(action==='play')await this.play();
  else if(action==='replay')await this.host.reader?.replay();
  else if(action==='listen-help'){v.help=true;await this.play();}
  else if(action==='reveal'&&!isTest(v.session)){v.help=true;v.revealed=true;}
  else if(action==='skip'&&v.revealed&&hasAnswer(step)){v.answers.push({id:step.id,tries:Math.max(1,v.tries),help:true,skip:true});await this.next(v);}
  else if(action==='letter'&&step.kind==='spell'&&!v.answered){const letter=source.dataset.letter??'';if(/^[a-z]$/.test(letter))v.input=(v.input+letter).slice(0,step.answer.length);else if(letter==='back')v.input=v.input.slice(0,-1);}
  else if(action==='submit'&&step.kind==='spell'&&!v.answered&&v.input)await this.answer(v,step,v.input);
  else if(action==='option'&&(step.kind==='pick'||step.kind==='meaning')&&!v.answered&&step.options.includes(source.dataset.value??''))await this.answer(v,step,source.dataset.value!);
  else if(action==='done'&&!hasAnswer(step)){v.answers.push({id:step.id,tries:1,...(v.help?{help:true as const}:{})});await this.next(v);}
  else if(action==='next'&&v.answered)await this.next(v);
  else if(action==='no-sound'&&v.sound==='failed'&&isTest(v.session)){this.leave();this.host.toast('소리를 준비하지 못했어요. 조금 뒤에 다시 해 봐요.');}
  this.host.render();
 }
 private async answer(v:Run,step:Extract<EnglishStep,{answer:string}>,value:string):Promise<void>{
  v.tries++;
  if(isTest(v.session)){v.answers.push({id:step.id,value,tries:1});await this.next(v);return;}
  if(value===step.answer){v.answers.push({id:step.id,value,tries:v.tries,...(v.help?{help:true as const}:{})});v.answered=true;v.feedback='맞았어요!';this.host.reader?.stop();}
  else{v.input='';v.feedback=v.tries>=2?'괜찮아요. 도움을 받아도 돼요.':'한 번 더 해 볼까요?';}
 }
 private async next(v:Run):Promise<void>{
  this.quiet();
  if(v.index+1>=v.session.steps.length){v.finished=true;await this.save(v);return;}
  v.index++;v.tries=0;v.help=false;v.input='';v.feedback='';v.revealed=false;v.answered=false;v.sound='idle';
  this.host.render();await this.autoPlay();
 }
 private async save(v:Run):Promise<void>{
  if(v.saving||v.saved)return;v.saving=true;this.host.render();
  try{
   const ok=await this.host.perform(v.placement?{type:'english/placement',runId:v.runId,band:v.placement.band,round:v.placement.round,answers:v.answers}:{type:'english/complete-session',runId:v.runId,key:v.session.key,answers:v.answers},v.runId);
   if(this.view!==v)return;v.saved=ok;
   if(ok)await this.afterSave(v);
  }catch{if(this.view===v)this.host.toast('기록하지 못했어요. 다시 기록하기를 눌러 주세요.');}
  finally{if(this.view===v){v.saving=false;this.host.render();}}
 }
 /** Words for the finish card and the star claims this finish is worth. */
 private async afterSave(v:Run):Promise<void>{
  const snapshot=this.host.snapshot();if(!snapshot)return;const after=englishFor(snapshot.state),unit=getPhonicsUnit(v.session.unit)!;
  if(v.placement){
   if(after.placement.status==='done')v.notes.push(`${getPhonicsUnit(after.unit)!.number}단원부터 같이 해요.`);
   return;
  }
  const record=after.units[unit.id],was=v.before.units[unit.id]?.status;
  if(v.session.kind==='check')v.notes.push(record?.status==='skipped'?`${unit.number}단원은 이미 잘 알아요. 건너뛰었어요!`:`${unit.number}단원을 같이 배워 봐요.`);
  else if(record?.support&&!v.before.units[unit.id]?.support)v.notes.push('다음에는 더 천천히, 같이 해요.');
  const stars:(EarnOutcome|null)[]=[];
  if(v.session.kind!=='check')stars.push(await this.host.claim('english-session',v.runId));
  if(record?.status==='mastered'&&was!=='mastered'){
   v.notes.push(after.finished?'파닉스를 모두 끝냈어요!':`${unit.number}단원을 다 익혔어요!`);
   stars.push(await this.host.claim('phonics-unit',`phonics-unit-${unit.id}`,`${unit.number}단원 ${unit.title}`));
   const band=bandOf(unit.id);
   if(band&&band.units.every(id=>['mastered','skipped'].includes(after.units[id]?.status??'')))stars.push(await this.host.claim('phonics-stage',`phonics-stage-${band.id}`,`${band.title} 구간`));
  }
  for(const earn of stars)v.notes.push(...earnNoticeLines(earn));
 }

 // ---------- render ----------
 render(snapshot:Snapshot):string{
  this.reconcile(snapshot);const v=this.view;if(!v)return '';
  const body=v.type==='book'?this.renderBook(snapshot):v.type==='talk'?this.renderTalk(v):v.finished?this.renderFinish(v,snapshot):this.renderStep(v);
  return `<div class="lab-page lab-child en-page">${body}</div>`;
 }
 private top(dots:number,at:number,label:string):string{
  return `<div class="lab-runner-top kid-top">${btn('✕ 그만하기','leave','','quiet')}<div class="kid-dots" role="img" aria-label="${dots}개 중 ${Math.min(at+1,dots)}번째">${Array.from({length:dots},(_,i)=>`<i class="${i<at?'done':i===at?'now':''}"></i>`).join('')}</div><span class="en-count">${e(label)}</span></div>`;
 }
 private slots(answer:string,input:string):string{return `<div class="en-slots" aria-label="쓴 글자 ${e(input||'없음')}">${Array.from(answer,(_,i)=>`<span class="${input[i]?'filled':''}">${e(input[i]??'')}</span>`).join('')}</div>`;}
 private letters(step:Extract<EnglishStep,{kind:'spell'}>,v:Run):string{
  return `<div class="phonics-letters en-letters" aria-label="글자 버튼">${step.letters.map(letter=>btn(e(letter),'letter',`data-letter="${e(letter)}"`,'key',v.answered)).join('')}${btn('⌫','letter','data-letter="back" aria-label="한 글자 지우기"','quiet',v.answered)}</div>`;
 }
 private renderStep(v:Run):string{
  const step=v.session.steps[v.index]!,test=isTest(v.session),total=v.session.steps.length,reader=this.host.reader?.view();
  const loading=reader?.phase==='loading',blocked=reader?.phase==='blocked';
  const sound=(label:string,action='play',tone='secondary')=>blocked?`<button type="button" class="lab-button lab-${tone} en-sound" data-en-action="replay">▶ 소리 재생</button>`
   :`<button type="button" class="lab-button lab-${tone} en-sound" data-en-action="${action}" ${loading?'disabled':''}>${loading?'소리를 준비해요…':label}</button>`;
  const picture=step.meaning?`<div class="en-picture"><span aria-hidden="true">${e(step.icon)}</span><strong>${e(step.meaning)}</strong></div>`:'';
  let prompt='',body='',primary='';
  if(step.kind==='listen'){prompt='소리를 듣고 따라 말해 봐요.';body=`${picture}<p class="lab-target" lang="en">${e(step.word)}</p>${sound('🔊 다시 듣기')}`;primary=btn('따라 말했어요 →','done','','primary');}
  else if(step.kind==='read'){prompt='이번에는 먼저 혼자 읽어 봐요.';body=`<p class="lab-target en-big" lang="en">${e(step.word)}</p>${v.help?picture:''}${sound('🔊 들어 볼래','listen-help','quiet')}`;primary=btn('읽었어요 →','done','','primary');}
  else if(step.kind==='sentence'){prompt='문장으로 읽어 봐요.';body=`<p class="lab-target en-sentence" lang="en">${e(step.text)}</p>${v.help?`<p class="en-ko">${e(step.translation)}</p>`:''}${sound('🔊 같이 듣기','listen-help','quiet')}`;primary=btn('읽었어요 →','done','','primary');}
  else if(step.kind==='pick'||step.kind==='meaning'){
   prompt=step.kind==='meaning'?'이 문장은 무슨 뜻일까요?':step.by==='sound'?'소리를 듣고 낱말을 골라요.':'그림에 맞는 낱말을 골라요.';
   const head=step.kind==='meaning'?`<p class="lab-target en-sentence" lang="en">${e(step.text)}</p>`:step.by==='sound'?sound('🔊 다시 듣기','play','primary'):picture;
   body=`${head}<div class="en-options${step.kind==='meaning'?' en-options-ko':''}">${step.options.map(option=>`<button type="button" class="lab-button lab-choice${v.answered&&option===step.answer?' en-right':''}" data-en-action="option" data-value="${e(option)}" ${step.kind==='meaning'?'':'lang="en"'} ${v.answered?'disabled':''}>${e(option)}</button>`).join('')}</div>`;
  }else{
   prompt=step.hear?'소리를 듣고 써 봐요.':step.show?'보고 글자를 차례대로 눌러요.':step.review?'기억나요? 안 보고 써 봐요.':'이번에는 안 보고 써 봐요.';
   const head=step.hear?sound('🔊 다시 듣기','play','primary'):`${picture}${step.show||v.revealed?`<p class="lab-target" lang="en">${e(step.word)}</p>`:''}`;
   body=`${head}${this.slots(step.answer,v.answered?step.answer:v.input)}${this.letters(step,v)}`;
   primary=v.answered?'':btn('다 썼어요','submit','','primary',!v.input);
  }
  if(v.answered)primary=btn(v.index+1===total?'다 했어요! ✦':'다음 →','next','','primary');
  const help=!test&&hasAnswer(step)&&!v.answered?`<div class="lab-actions en-help">${step.kind==='spell'&&!step.show&&!step.hear&&step.audio?btn('🔊 소리 듣기','listen-help','','quiet',loading):''}${v.tries>=1&&!v.revealed&&step.kind==='spell'&&!step.show?btn('글자 보기','reveal','','quiet'):''}${v.revealed?btn('다음에 다시 할래요','skip','','quiet'):''}</div>`:'';
  const failed=v.sound==='failed'&&this.needsSound(step)?`<div class="en-nosound" role="status"><p>소리를 준비하지 못했어요.</p>${btn('다시 듣기','play')}${test?btn('나중에 할래요','no-sound','','quiet'):''}</div>`:'';
  const note=step.novel&&step.kind==='pick'?'처음 듣는 낱말이야. 천천히 해도 돼.':test?'틀려도 괜찮아요. 아는 만큼만 해요.':'';
  return `<div class="lab-runner kid-runner en-runner">${this.top(total,v.index,`${v.index+1} / ${total}`)}<div class="lab-progress-caption"><span>${v.session.kind==='placement'?'🧭':'🔤'} ${e(v.session.title)}</span>${v.session.support?'<span>천천히 같이 하기</span>':step.review?'<span>복습</span>':''}</div><section class="lab-question en-step" data-step-kind="${step.kind}" aria-labelledby="en-prompt"><h1 id="en-prompt">${v.session.kind==='placement'?'🤖 모모: ':''}${e(prompt)}</h1>${body}${failed}<div class="lab-feedback" role="status">${e(v.feedback||note)}</div>${primary}${help}</section></div>`;
 }
 private renderFinish(v:Run,snapshot:Snapshot):string{
  const english=englishFor(snapshot.state),day=dayKey(new Date().toISOString());
  const placement=!!v.placement,more=placement?english.placement.status==='active'&&!(english.placement.day===day&&english.placement.today>=MASTERY.placementBandsPerDay):!!buildEnglishSession(english,day);
  const title=placement?(english.placement.status==='done'?'탐험 끝! 여기서부터 같이 하자':more?'잘했어요! 다음 섬이 보여요':'오늘 탐험은 여기까지!'):v.session.kind==='check'?'확인 끝!':'끝까지 해냈어요!';
  const words=v.session.newWords.length?`<div class="en-chips" aria-label="오늘 만난 낱말">${v.session.newWords.map(word=>`<span lang="en">${e(word)}</span>`).join('')}</div>`:'';
  const status=v.saved?'':v.saving?'<p>기록하고 있어요…</p>':'<p>아직 기록하지 못했어요. 아래 버튼을 눌러 주세요.</p>';
  const again=placement?(english.placement.status==='done'?'파닉스 시작하기':'다음 섬으로'):v.session.kind==='check'?'이어서 하기':'한 번 더';
  return `<section class="lab-summary lab-panel kid-summary en-finish"><span class="lab-summary-icon" aria-hidden="true">${placement?'🧭':'🎉'}</span><h1>${e(title)}</h1>${placement&&english.placement.status!=='done'&&!more?'<p>내일 이어서 해요.</p>':''}${words}${v.notes.map(line=>`<p class="kid-star">${e(line)}</p>`).join('')}<div class="lab-save-status" role="status">${status}</div><div class="en-finish-actions">${!v.saved&&!v.saving?btn('다시 기록하기','retry-save','','primary'):''}${v.saved&&(more||(placement&&english.placement.status==='done'))?btn(again,'again','','secondary'):''}<button type="button" class="lab-button lab-secondary" data-nav="home" ${v.saving?'disabled':''}>오늘은 여기까지</button></div></section>`;
 }
 private renderBook(snapshot:Snapshot):string{
  const book=wordBook(snapshot.state),met=book.flatMap(band=>band.units.flatMap(unit=>unit.words)).filter(word=>word.met).length;
  const badge=(on:boolean,icon:string,label:string)=>`<i class="${on?'on':''}" title="${label}" aria-label="${label}${on?' 완료':' 아직'}">${icon}</i>`;
  return `<header class="kid-head en-book-head">${btn('← 배우기','leave','','quiet')}<h1>📒 내 낱말장</h1><p>${met?`낱말 ${met}개를 모았어요.`:'파닉스를 하면 낱말이 하나씩 모여요.'}</p><p class="en-legend"><span>👀 읽어요</span><span>💬 말해요</span><span>✏️ 써요</span></p></header>${book.map(({band,units})=>{
   const open=units.filter(unit=>unit.words.some(word=>word.met)||unit.status==='current');
   return `<section class="en-band"><h2>${e(band.title)}</h2>${open.length?open.map(({unit,status,words})=>`<div class="en-unit"><h3>${unit.number}단원 · <span lang="en">${e(unit.pattern)}</span>${status==='mastered'?' <b>🏅</b>':status==='skipped'?' <b>✓</b>':''}</h3><div class="en-words">${words.map(word=>word.met?`<article class="en-word"><span class="en-word-icon" aria-hidden="true">${e(word.icon)}</span><strong lang="en">${e(word.word)}</strong><small>${e(word.meaning)}</small><div class="en-badges">${badge(word.read,'👀','읽어요')}${badge(word.said,'💬','말해요')}${badge(word.written,'✏️','써요')}</div></article>`:'<article class="en-word en-locked" aria-label="아직 만나지 않은 낱말"><span class="en-word-icon" aria-hidden="true">❔</span><strong>···</strong><small>곧 만나요</small></article>').join('')}</div></div>`).join(''):`<p class="en-empty">${units.every(unit=>unit.status==='skipped')?'이미 잘 아는 구간이에요 ✓':'아직 열리지 않았어요.'}</p>`}</section>`;}).join('')}`;
 }

 // ---------- AI talk ----------
 private lastScene='';
 private async talkClick(v:Talk,action:string,source:HTMLElement):Promise<void>{
  const realtime=this.host.realtime;
  if(v.finished){if(action==='retry-save')await this.finishTalk(v);this.host.render();return;}
  if(action==='scene'&&!v.scene){const pool=TALK_SCENES.filter(item=>item.id!==this.lastScene),scene=source.dataset.value==='any'?pool[Math.floor(Math.random()*pool.length)]:TALK_SCENES.find(item=>item.id===source.dataset.value);if(scene){v.scene=scene;this.lastScene=scene.id;await this.startTalk(v);}}
  else if(action==='sound-on'&&v.live)await realtime?.enableAudio();
  else if(action==='say-again'&&!v.live){const last=[...v.lines].reverse().find(line=>line.who==='ai');if(last)await this.say(last.text);}
  else if(action==='choice'&&v.scene&&v.choices.includes(source.dataset.value??'')){
   if(v.live){if(realtime?.sayText?.(source.dataset.value!))v.picks++;}
   else if(v.phase==='idle'){v.picks++;await this.scriptTurn(v,source.dataset.value!);}
  }
  this.host.render();
 }
 /** Tries the hands-free voice first; anything that stops it from connecting leaves the prepared lines. */
 private async startTalk(v:Talk):Promise<void>{
  const realtime=this.host.realtime;
  if(realtime&&this.host.mode()==='cloud'){
   v.live=true;v.phase='sending';v.choices=[...v.scene!.script[0]!.choices];v.choicesKo=[...v.scene!.script[0]!.choicesKo];this.host.render();
   await realtime.start({scene:v.scene!.id});
   if(this.view!==v)return;
   v.phase='idle';if(realtime.view().active)return;
   v.live=false;realtime.leave();
  }
  await this.scriptTurn(v);
 }
 /** Follows the live call: counts the child's turns, offers ready answers and closes after the last answer. Called before every render. */
 private syncTalk():void{
  const v=this.view,realtime=this.host.realtime;if(v?.type!=='talk'||!v.live||!v.scene||v.finished||!realtime)return;
  const view=realtime.view(),mine=view.messages.filter(message=>message.role==='user');
  v.turn=Math.min(mine.length,TALK_TURNS);v.lines=view.messages.filter(message=>message.text||message.pending).map(message=>{const who=message.role==='assistant'?'ai' as const:'me' as const;return {who,text:message.text||'…',ko:talkKo(v.scene!,who,message.text||'')||(who==='ai'?message.ko??'':'')};});
  v.choices=v.turn<TALK_TURNS?[...v.scene.script[v.turn]!.choices]:[];v.choicesKo=v.turn<TALK_TURNS?[...v.scene.script[v.turn]!.choicesKo]:[];
  v.used=[...new Set(mine.flatMap(message=>courseWordsIn(message.text)))].slice(0,8);
  // After the last answer the AI says goodbye; when it is listening again, or the call ended, the talk is over.
  const over=v.turn>=TALK_TURNS&&view.phase==='listening',ended=!view.active&&v.phase==='idle';
  if((over||ended)&&!v.closing){
   v.closing=true;
   queueMicrotask(()=>{
    if(this.view!==v)return;
    v.lines=v.lines.filter(line=>line.text!=='…');realtime.leave();v.live=false;
    if(v.turn>0)void this.finishTalk(v);
    else{v.closing=false;this.host.toast('AI와 연결하지 못했어요. 준비된 대화로 해 봐요.');void this.scriptTurn(v);}
   });
  }
 }
 /** Prepared lines: the same scene with one short line, one question and two ready answers a turn. */
 private async scriptTurn(v:Talk,said?:string):Promise<void>{
  const scene=v.scene!,turn=said===undefined?0:v.turn+1,closing=turn>=TALK_TURNS,line=scene.script[turn];
  if(said){v.lines.push({who:'me',text:said,ko:talkKo(scene,'me',said)});v.used=[...new Set([...v.used,...courseWordsIn(said)])].slice(0,8);}
  const reply=closing||!line?{...TALK_BYE,choices:[] as string[],choicesKo:[] as string[]}:{ai:line.ai,ko:line.ko,choices:[...line.choices],choicesKo:[...line.choicesKo]};
  v.turn=turn;v.lines.push({who:'ai',text:reply.ai,ko:reply.ko});v.choices=reply.choices;v.choicesKo=reply.choicesKo;v.phase='idle';this.host.render();
  await this.say(reply.ai);
  if(this.view===v&&closing)await this.finishTalk(v);
 }
 private async finishTalk(v:Talk):Promise<void>{
  v.finished=true;this.host.render();
  try{
   const ok=await this.host.perform({type:'english/complete-talk',talkId:v.talkId,scene:v.scene!.id,turns:Math.max(1,Math.min(v.turn,TALK_TURNS)),picks:Math.min(v.picks,Math.max(1,v.turn)),words:v.used},v.talkId);
   if(this.view!==v)return;v.saved=ok;
   if(ok)v.notes=earnNoticeLines(await this.host.claim('ai-talk',v.talkId));
  }catch{if(this.view===v)this.host.toast('기록하지 못했어요. 다시 기록하기를 눌러 주세요.');}
  if(this.view===v)this.host.render();
 }
 private renderTalk(v:Talk):string{
  if(!v.scene)return `<header class="kid-head">${btn('← 배우기','leave','','quiet')}<h1>💬 AI 톡</h1><p>어디에서 이야기할까요? 하나를 골라요.</p></header><div class="kid-cards en-scenes"><button type="button" class="kid-card kid-english" data-en-action="scene" data-value="any"><span class="kid-icon" aria-hidden="true">🎲</span><span class="kid-text"><strong>아무거나</strong><small>오늘의 깜짝 이야기</small></span><span class="kid-state">시작 ▶</span></button>${TALK_SCENES.map(scene=>`<button type="button" class="kid-card kid-english" data-en-action="scene" data-value="${e(scene.id)}"><span class="kid-icon" aria-hidden="true">${e(scene.icon)}</span><span class="kid-text"><strong>${e(scene.title)}</strong><small>${e(scene.who)}와 짧게 네 번 이야기해요</small></span><span class="kid-state">시작 ▶</span></button>`).join('')}</div><p class="en-privacy">AI가 만든 목소리로 이야기해요. 말한 소리와 대화 글은 저장하지 않아요.</p>`;
  if(v.finished)return `<section class="lab-summary lab-panel kid-summary en-finish"><span class="lab-summary-icon" aria-hidden="true">🎉</span><h1>대화를 끝까지 했어요!</h1>${v.used.length?`<p>오늘 쓴 낱말</p><div class="en-chips">${v.used.map(word=>`<span lang="en">${e(word)}</span>`).join('')}</div>`:'<p>다음에는 낱말장의 낱말도 써 봐요.</p>'}${v.notes.map(line=>`<p class="kid-star">${e(line)}</p>`).join('')}<div class="lab-save-status" role="status">${v.saved?'':'<p>기록하고 있어요…</p>'}</div><div class="en-finish-actions">${v.saved?'':btn('다시 기록하기','retry-save','','primary')}<button type="button" class="lab-button lab-secondary" data-en-action="talk">한 번 더</button><button type="button" class="lab-button lab-secondary" data-nav="home">오늘은 여기까지</button></div></section>`;
  const scene=v.scene,sending=v.phase==='sending',answered=Math.min(v.turn,TALK_TURNS),rt=v.live?this.host.realtime?.view():undefined;
  const lines=v.lines.map(line=>`<article class="en-line en-${line.who}"><span class="en-face" aria-hidden="true">${line.who==='ai'?e(scene.whoIcon):'🙂'}</span><div class="en-bubble"><p lang="en">${e(line.text)}</p>${line.ko?`<small lang="ko">${e(line.ko)}</small>`:''}</div></article>`).join('');
  const listening=rt?.phase==='listening';
  const status=!rt?'':rt.phase==='audio-blocked'?btn('🔊 소리 켜기','sound-on','','primary'):`<p class="en-live en-live-${e(rt.phase)}" role="status">${rt.phase==='listening'?'🎤 듣고 있어요. 말해 봐요!':rt.phase==='speaking'?'🔊 이야기하고 있어요':rt.phase==='connecting'||rt.phase==='checking'?'연결하고 있어요…':'생각하고 있어요 ···'}</p>`;
  const tools=v.live?'':`<div class="en-talk-tools">${btn('🔊 다시 듣기','say-again','','quiet',sending)}</div>`;
  return `<div class="lab-runner kid-runner en-talk">${this.top(TALK_TURNS,answered,`${TALK_TURNS}번 중 ${Math.min(answered+1,TALK_TURNS)}번`)}<div class="lab-progress-caption"><span>${e(scene.icon)} ${e(scene.title)}</span>${v.live?'<span>AI와 말로 이야기해요</span>':'<span>준비된 대화</span>'}</div><section class="en-chat" role="log" aria-live="polite" aria-label="대화"><div class="en-chat-lines">${lines}${sending&&!v.live?'<p class="en-wait" role="status">생각하고 있어요 ···</p>':''}</div></section>${status}${tools}${v.choices.length?`${v.live?'<p class="en-targets">말이 막히면 눌러도 돼요</p>':''}<div class="en-options en-talk-choices">${v.choices.map((choice,at)=>`<button type="button" class="lab-button lab-choice" data-en-action="choice" data-value="${e(choice)}" ${v.live?(listening?'':'disabled'):sending?'disabled':''}><span lang="en">${e(choice)}</span>${v.choicesKo[at]?`<small lang="ko">${e(v.choicesKo[at]!)}</small>`:''}</button>`).join('')}</div>`:''}<p class="en-targets">오늘의 낱말: <span lang="en">${v.targets.map(e).join(' · ')}</span></p></div>`;
 }

 // ---------- guardian ----------
 /** Progress and controls on the guardian's learning page. */
 panel(snapshot:Snapshot):string{
  const state=snapshot.state,english=englishFor(state),name=e(state.childName),placement=english.placement,unit=getPhonicsUnit(english.unit)!,day=dayKey(new Date().toISOString());
  const count=(status:string)=>Object.values(english.units).filter(item=>item.status===status).length,words=Object.values(english.words);
  const result=placement.results.length?`<ul class="en-results">${placement.results.map(item=>`<li>${e(ENGLISH_BANDS.find(band=>band.id===item.band)?.title??item.band)} · ${item.total}문항 중 ${item.correct}개 (${e(item.day)})</li>`).join('')}</ul>`:'';
  const status=placement.status==='done'?(placement.by==='guardian'?'보호자가 시작 단원을 정했어요.':`낱말 탐험 결과: ${getPhonicsUnit(placement.startUnit??'01')?.number}단원부터 시작을 제안했어요.`):placement.status==='active'?'낱말 탐험을 하는 중이에요. 하루에 두 구간까지 하고 다음 날 이어서 해요.':`아직 낱말 탐험을 하지 않았어요. ${name}이(가) 영어를 시작하면 먼저 나와요.`;
  const record=english.units[unit.id],last=[...english.runs].reverse().find(run=>run.kind!=='placement');
  const idle=last?Math.round((Date.parse(day)-Date.parse(last.day))/86400000):0;
  const talks=[...english.talks].reverse().slice(0,3);
  return `<section class="lab-panel en-panel" aria-labelledby="en-panel-title"><div class="lab-section-heading"><h2 id="en-panel-title">${name}의 영어 진도</h2><span>${englishOpen(state)?'공개 중':'닫힘'}</span></div><p class="lab-muted">위의 “${name}에게 열기”에서 파닉스를 열면 ${name}의 화면에서는 이 진도대로 자동으로 나와요. 아는 단원은 빠른 확인으로 건너뛰고, 두 날에 걸쳐 80% 이상 스스로 하면 다음 단원으로 가요.</p><div class="en-facts"><div><strong>${english.finished?'완주':`${unit.number}단원`}</strong><span>${english.finished?'복습만 나와요':e(unit.title)}</span></div><div><strong>${count('mastered')} · ${count('skipped')}</strong><span>익힌 단원 · 건너뛴 단원</span></div><div><strong>${words.length}</strong><span>만난 낱말 (복습 대기 ${dueWords(english,day).length})</span></div><div><strong>${record?.good.length??0} / ${MASTERY.days}</strong><span>이 단원을 잘한 날</span></div></div><p class="lab-note">${e(status)}${record?.support?' 지금 단원이 어려워서 다음 회차는 도움을 더 주는 방식으로 나와요.':''}${idle>=30?` ${idle}일 동안 쉬었어요. 낱말 탐험을 다시 열어 자리를 다시 찾을 수 있어요.`:''}</p>${result}<form data-en-form="unit" data-version="${english.version}" class="en-unit-form"><label>시작 단원 바꾸기<select name="unitId">${PHONICS_UNITS.filter(item=>item.origin==='source').map(item=>`<option value="${e(item.id)}" ${item.id===english.unit?'selected':''}>${item.number} · ${e(item.title)}</option>`).join('')}</select></label><button type="submit" class="lab-button lab-primary">이 단원부터 시작</button>${btn('낱말 탐험 다시 열기','reset-placement',`data-version="${english.version}"`,'quiet')}</form>${talks.length?`<h3 class="lab-subheading">최근 AI 톡</h3><div class="lab-history">${talks.map(talk=>`<article><div><h3>${e(TALK_SCENES.find(scene=>scene.id===talk.scene)?.title??talk.scene)}</h3><p>${e(talk.day)}</p></div><div><strong>${talk.turns}번 말함 · 보기 도움 ${talk.picks}번</strong><small lang="en">${talk.words.length?e(talk.words.join(', ')):'쓴 과정 낱말 없음'}</small></div></article>`).join('')}</div>`:''}</section>`;
 }
 private async guardianClick(snapshot:Snapshot,action:string,source:HTMLElement):Promise<void>{
  if(action==='reset-placement')await this.host.perform({type:'english/reset-placement',version:Number(source.dataset.version)});
 }
 async handleSubmit(form:HTMLFormElement):Promise<void>{
  const snapshot=this.host.snapshot();if(!snapshot||snapshot.me.role!=='admin'||form.dataset.enForm!=='unit')return;
  await this.host.perform({type:'english/set-unit',unitId:String(new FormData(form).get('unitId')??''),version:Number(form.dataset.version)});
 }
}
