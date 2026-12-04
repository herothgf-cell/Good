/** The child's side of an activity on a phone: the question on top, the answer keys docked at the bottom,
 * one short line from Momo instead of paragraphs. Markup only: every button still goes to LearningLabController. */
import type {LabLesson,LabStep,LabAnswer} from '../supabase/functions/_shared/learning-lab-content.ts';
import type {ReaderView} from './learning-reader.ts';
import {labEscape as e,renderLabVisual} from './learning-lab-visuals.ts';

export interface KidSessionView {lesson:LabLesson;index:number;input:string;feedback:string;revealed:boolean;hint:boolean;pending:LabAnswer|null;paused:boolean;stale:boolean;attempts:number;}
export interface KidSummaryView {
 title:string;saved:boolean;saving:boolean;stale:boolean;balance:number;
 /** How this run's star ended up; undefined while the record is not saved yet. */
 star?:{state:'none'|'pending'|'paid'|'dismissed';stars:number};
 jobs:{lessonId:string;title:string;icon:string;subject:string;done:boolean}[];
 lessonId:string;
 /** Extra markup about this run, already escaped (the dictation word list). */
 detail?:string;
}
const SUBJECTS:Record<string,string>={english:'영어',math:'수학',korean:'국어'};
const MOMO='<span class="kr-momo-face" aria-hidden="true">🤖</span>';
const key=(label:string,action:string,extra='',cls='',disabled=false)=>`<button type="button" class="kr-key ${cls}" data-lab-action="${e(action)}" ${extra}${disabled?' disabled':''}>${label}</button>`;
const soft=(label:string,action:string,extra='',disabled=false)=>`<button type="button" class="kr-soft" data-lab-action="${e(action)}" ${extra}${disabled?' disabled':''}>${label}</button>`;

/** A child-size wording of the step. Falls back to the reviewed prompt when there is no shorter safe form. */
export function kidPrompt(q:LabStep):string{
 if(q.kind==='practice'){
  if(q.mode==='model')return '듣고 따라 말해요';
  if(q.mode==='recall')return '영어로 말해 봐요';
  if(q.mode==='read'||q.mode==='transfer-read')return q.id.endsWith('-sentence')?'문장을 읽어 봐요':'혼자 읽어 봐요';
 }
 if(q.kind==='spelling')return q.mode==='copy'?'보고 글자를 눌러요':'영어로 써 봐요';
 const constant=/^매번 (\d+)씩 커지는 규칙/.exec(q.prompt);if(constant)return `${constant[1]}씩 커져요. 빈칸은?`;
 const alternating=/^(\d+)을 더하고 (\d+)을 더하는 것을 번갈아/.exec(q.prompt);if(alternating)return `+${alternating[1]}, +${alternating[2]}가 번갈아 와요. 빈칸은?`;
 return q.prompt;
}
/** One line from Momo. It is also the live status of the step, so a wrong try never shows red or ×. */
function momoLine(q:LabStep,s:KidSessionView):string{
 if(s.pending)return s.pending.observation==='retry'?'괜찮아. 다음에 또 해 보자.':q.kind==='practice'?'잘했어!':'맞았어! 👏';
 if(s.revealed)return q.kind==='practice'?'같이 보고 따라 해 봐.':'같이 본 답을 눌러 봐.';
 if(s.hint)return '힌트를 보고 천천히 해 봐.';
 if(q.kind!=='practice'&&s.attempts>0&&s.feedback)return '다시 볼까? 힌트도 있어.';
 if(q.kind==='practice')return q.mode==='model'?'잘 듣고 따라 말해 봐.':q.mode==='recall'?'생각나는 대로 말해 봐.':'소리 내어 읽어 봐.';
 if(q.kind==='spelling')return '글자를 하나씩 눌러 봐.';
 if(q.kind==='choice')return '맞는 것을 골라 봐.';
 return '천천히 해도 괜찮아.';
}
function listenButton(reader:ReaderView|undefined,disabled:boolean,cls:string):string{
 const phase=reader?.phase;
 if(phase==='loading')return `<button type="button" class="${cls}" disabled>🔊 준비 중…</button>`;
 if(phase==='playing')return `<button type="button" class="${cls}" data-lab-action="reader-stop">■ 멈추기</button>`;
 if(phase==='blocked'&&reader?.canReplay)return `<button type="button" class="${cls}" data-lab-action="reader-replay"${disabled?' disabled':''}>▶ 소리 켜기</button>`;
 return `<button type="button" class="${cls}" data-lab-action="listen"${disabled?' disabled':''}>🔊 듣기</button>`;
}
function numberDock(q:Extract<LabStep,{kind:'number'}>,s:KidSessionView):string{
 const off=!!s.pending,extra=q.format==='time'?':':q.format==='date'?'-':'';
 const digit=(n:string)=>key(n,'digit',`data-digit="${n}"`,'',off);
 return `<form data-lab-form="answer" class="kr-answer"><label class="kr-sr" for="lab-answer">내가 생각한 답</label><input id="lab-answer" class="kr-input" name="answer" inputmode="none" autocomplete="off" maxlength="16" value="${e(s.input)}" placeholder="?" ${off?'disabled':''}><div class="kr-pad" aria-label="숫자 입력판">${digit('1')}${digit('2')}${digit('3')}${key('⌫','digit','data-digit="back" aria-label="한 글자 지우기"','kr-key-quiet',off)}${digit('4')}${digit('5')}${digit('6')}${extra?key(extra,'digit',`data-digit="${extra}"`,'',off):key('지우기','digit','data-digit="clear"','kr-key-quiet kr-key-small',off)}${digit('7')}${digit('8')}${digit('9')}<button type="submit" class="kr-key kr-key-ok" ${off?'disabled':''}>확인</button>${key('0','digit','data-digit="0"','kr-key-zero',off)}</div></form>`;
}
function spellingDock(q:Extract<LabStep,{kind:'spelling'}>,s:KidSessionView):string{
 const off=!!s.pending;
 return `<form data-lab-form="answer" class="kr-answer"><label class="kr-sr" for="lab-answer">영어 철자 쓰기</label><input id="lab-answer" class="kr-input kr-input-word" name="answer" lang="en" inputmode="none" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="24" value="${e(s.input)}" placeholder="?" ${off?'disabled':''}><div class="kr-letters" aria-label="영어 글자 입력판">${[...new Set(q.letters)].map(letter=>key(e(letter),'letter',`data-letter="${e(letter)}" lang="en"`,'',off)).join('')}${key('⌫','letter','data-letter="back" aria-label="한 글자 지우기"','kr-key-quiet',off)}</div><button type="submit" class="kr-main" ${off?'disabled':''}>확인</button></form>`;
}
/** The running step. `reader` is the phonics voice; it may be missing in tests. */
export function renderKidStep(s:KidSessionView,title:string,reader?:ReaderView):string{
 const lesson=s.lesson,total=lesson.steps.length,q=lesson.steps[s.index]!,last=s.index+1===total;
 if(q.kind==='dictation')return '';
 const top=`<div class="kr-top"><details class="kr-quit"><summary>✕ 그만하기</summary><div class="kr-quit-pop" role="group" aria-label="그만하기 확인"><p>여기서 그만할까요?<br><small>하던 것은 남지 않아요.</small></p><button type="button" class="kr-soft" data-lab-action="back">네, 그만해요</button><button type="button" class="kr-main kr-main-small" data-lab-action="stay">계속할래요</button></div></details><div class="kr-dots" role="progressbar" aria-label="${e(title)} 진행" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${s.index+1}">${lesson.steps.map((_,i)=>`<i class="${i<s.index?'done':i===s.index?'now':''}"></i>`).join('')}</div><button type="button" class="kr-pause" data-lab-action="pause">${s.paused?'계속':'쉬기'}</button></div>`;
 if(s.stale)return `<div class="kr">${top}<section class="kr-rest">${MOMO}<h1 class="kr-prompt">학습이 바뀌었어요</h1><p>엄마 아빠가 학습을 바꿨어요. 처음부터 다시 해 봐요.</p><button type="button" class="kr-main" data-lab-action="back">배우기로 돌아가기</button></section></div>`;
 if(s.paused)return `<div class="kr">${top}<section class="kr-rest">${MOMO}<h1 class="kr-prompt">잠깐 쉬어 가요</h1><p>준비되면 이어서 해요.</p><button type="button" class="kr-main" data-lab-action="pause">계속하기</button></section></div>`;
 const next=s.pending?`<button type="button" class="kr-main" data-lab-action="next">${last?'다 했어요! ✦':'다음 →'}</button>`:'';
 const helps=(model:string,listen=false)=>`<div class="kr-help">${listen&&q.readingKey?listenButton(reader,!!s.pending,'kr-soft'):''}${soft('💡 힌트','hint')}${soft(model,'model')}${q.kind!=='practice'&&(s.hint||s.revealed)?soft('넘어가기','review'):''}</div>`;
 const note=q.readingKey&&reader?.message?`<p class="kr-note" role="status">${e(reader.message)}</p>`:'';
 let stage='',dock='';
 if(q.kind==='practice'){
  const hidden=q.mode==='recall'&&!s.revealed,hideLabel=hidden&&q.visual?.kind==='word'&&q.visual.label.toLowerCase().includes(q.target.toLowerCase());
  stage=`${q.visual?renderLabVisual(q.visual,hideLabel):''}<p class="kr-word${hidden?' kr-word-hidden':''}" lang="en">${hidden?'?':e(q.target)}</p>${s.revealed?`<p class="kr-explain">${e(q.explanation)}</p>`:''}`;
  dock=`${note}<div class="kr-duo">${q.readingKey?listenButton(reader,!!s.pending,'kr-main kr-main-alt'):''}<button type="button" class="kr-main" data-lab-action="practice-next" data-step-id="${e(q.id)}">${last?'다 했어요! ✦':'다음 →'}</button></div>${q.mode==='recall'&&!s.revealed?`<div class="kr-help">${soft('💡 힌트','hint')}${soft('글자 보기','model')}</div>`:''}`;
 }else if(q.kind==='spelling'){
  const show=q.mode==='copy'||s.revealed;
  stage=`${q.visual?renderLabVisual(q.visual):''}${show?`<p class="kr-word" lang="en">${e(q.target)}</p>`:''}<div class="kr-ink"><canvas data-writing-pad width="640" height="180" aria-label="손글씨 연습판"></canvas><button type="button" class="kr-ink-clear" data-lab-action="ink-clear" aria-label="연습판 지우기">지우기</button></div>`;
  dock=`${spellingDock(q,s)}${note}${next||helps('답 보기',true)}`;
 }else if(q.kind==='number'){
  stage=q.visual?renderLabVisual(q.visual,false,s.revealed||!!s.pending):'';
  dock=`${numberDock(q,s)}${next||helps('풀이 보기')}`;
 }else if(q.kind==='choice'){
  stage=q.visual?renderLabVisual(q.visual,false,s.revealed||!!s.pending):'';
  dock=`<div class="kr-choices">${q.options.map(o=>`<button type="button" class="kr-choice" data-lab-action="choice" data-option-id="${e(o.id)}"${s.pending?' disabled':''}>${e(o.label)}</button>`).join('')}</div>${next||helps('답 보기',true)}`;
 }
 // Clock steps keep the same partial view the guardian test uses, so the picture never gives the answer away.
 if(q.kind!=='practice'&&q.visual?.kind==='clock'&&!s.revealed&&!s.pending){
  const v=q.visual;
  if(q.skillId.endsWith('.start')&&v.endHour!==undefined&&v.endMinute!==undefined)stage=renderLabVisual({kind:'clock',hour:v.endHour,minute:v.endMinute});
  else if(!q.skillId.endsWith('.duration'))stage=renderLabVisual({kind:'clock',hour:v.hour,minute:v.minute});
 }
 const extra=`${s.hint?`<p class="kr-hint">💡 ${e(q.hint)}</p>`:''}${q.kind!=='practice'&&(s.revealed||s.pending?.value!==undefined)?`<p class="kr-explain">${s.revealed&&!s.pending?`답은 <strong>${e(q.kind==='choice'?q.options.find(o=>o.id===q.answer)?.label??'':q.answer)}</strong> · `:''}${e(q.explanation)}</p>`:''}`;
 return `<div class="kr kr-${q.kind}" data-kid-step="${e(q.id)}">${top}<p class="kr-momo" role="status">${MOMO}<span>${e(momoLine(q,s))}</span></p><section class="kr-stage" aria-labelledby="lab-question-title"><h1 id="lab-question-title" class="kr-prompt">${e(kidPrompt(q))}</h1>${stage}${extra}</section><div class="kr-dock">${dock}</div></div>`;
}
/** End of a set: the star lands on this screen, today's two jobs show their checks, and both ways out weigh the same. */
export function renderKidSummary(v:KidSummaryView):string{
 const star=!v.saved?'':v.star?.state==='paid'?`<div class="kr-star-burst" data-testid="kid-star"><b aria-hidden="true">✦</b><strong>+${v.star.stars}</strong></div><p class="kr-star-line">별 ${v.star.stars}개를 받았어요! 이제 <strong>✦ ${v.balance}</strong>개</p>`:v.star?.state==='pending'?`<div class="kr-star-burst kr-star-wait" data-testid="kid-star"><b aria-hidden="true">✦</b><strong>+${v.star.stars}</strong></div><p class="kr-star-line">엄마 아빠가 확인하고 줄 거예요.</p>`:'<p class="kr-star-line">오늘도 한 걸음 더 나아갔어요.</p>';
 const status=v.saved?'':v.stale?'<p>학습이 바뀌어서 이번 기록은 남기지 못했어요.</p>':v.saving?'<p>기록하고 있어요…</p>':'<p>아직 기록하지 못했어요. 아래 버튼을 눌러 주세요.</p>';
 const jobs=v.jobs.length?`<ul class="kr-today" aria-label="오늘 한 것">${v.jobs.map(j=>`<li class="${j.done?'done':''}"><span class="kr-today-mark" aria-hidden="true">${j.done?'✓':'○'}</span><span class="kr-today-name">${SUBJECTS[j.subject]??'배우기'} · ${e(j.title)}</span>${j.done?'<span class="kr-today-state">했어요</span>':`<button type="button" class="kr-soft" data-action="start-lesson" data-id="${e(j.lessonId)}"${v.saving?' disabled':''}>하러 가기 ▶</button>`}</li>`).join('')}</ul>`:'';
 return `<section class="kr kr-summary"><div class="kr-summary-card"><span class="kr-summary-icon" aria-hidden="true">🤖</span><h1 class="kr-prompt">끝까지 해냈어요!</h1><p class="kr-summary-title">${e(v.title)}</p>${star}${v.detail??''}<div class="kr-save" role="status">${status}</div>${jobs}</div><div class="kr-dock">${!v.saved&&!v.saving&&!v.stale?'<button type="button" class="kr-main" data-lab-action="retry-save">다시 기록하기</button>':''}<div class="kr-duo"><button type="button" class="kr-main kr-main-alt" data-lab-action="restart"${v.saving||!v.saved&&!v.stale?' disabled':''}>한 번 더</button><button type="button" class="kr-main" data-nav="home"${v.saving?' disabled':''}>오늘은 여기까지</button></div></div></section>`;
}
