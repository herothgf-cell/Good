import type {LabAnswer,LabLesson,LabStep} from '../supabase/functions/_shared/learning-lab-content.ts';
import {labEscape as e} from './learning-lab-visuals.ts';
export type DictationStep=Extract<LabStep,{kind:'dictation'}>;
export interface DictationView {input:string;locked:boolean;hint:boolean;revealed:boolean;child:boolean;canSpeak:boolean;}
const button=(label:string,action:string,disabled:boolean,tone='secondary')=>`<button type="button" class="lab-button lab-${tone}" data-lab-action="${action}"${disabled?' disabled':''}>${label}</button>`;
/** Empty writing boxes, one per syllable, with a gap where the sentence has a space. Shown only as a hint. */
export function dictationBoxes(target:string):string {
 const words=target.replace(/[.,!?]/g,'').split(/\s+/).filter(Boolean);
 return `<div class="dictation-boxes" role="img" aria-label="${words.map(w=>[...w].length+'글자').join(', 띄고 ')}">${words.map(w=>`<span>${'<i></i>'.repeat([...w].length)}</span>`).join('')}</div>`;
}
/** The listen buttons, the Korean answer line, and (after a hint or the model) the scaffolds. */
export function renderDictation(q:DictationStep,v:DictationView):string {
 const shown=v.revealed||v.locked;
 return `<section class="dictation"><div class="dictation-picture" aria-hidden="true">${e(q.icon)}</div>`+
  `<div class="dictation-listen">${button('🔊 듣기','listen',v.locked,'primary')}${button('🐢 천천히','listen-slow',v.locked)}</div>`+
  (v.canSpeak?'':`<p class="lab-note" role="status">이 기기에서는 한국어 소리가 나오지 않아요. ${v.child?'엄마 아빠에게 읽어 달라고 하거나 ':'직접 읽어 주시거나 '}“정답 보고 따라 쓰기”를 눌러요.</p>`)+
  (shown?`<p class="dictation-target${v.locked?' dictation-right':''}" lang="ko">${v.locked?'✓ ':''}${e(q.target)}</p>`:v.hint?dictationBoxes(q.target):'')+
  `<form data-lab-form="answer" class="lab-answer-form dictation-form"><label for="lab-answer">${v.revealed&&!v.locked?'보고 따라 써요':'들은 대로 써요'}</label><div class="lab-answer-line"><input id="lab-answer" name="answer" lang="ko" inputmode="text" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="40" value="${e(v.input)}" ${v.locked?'disabled':''}><button type="submit" class="lab-button lab-primary" ${v.locked?'disabled':''}>확인</button></div></form></section>`;
}
/** What the child wrote today: ⭐ alone on the first try, ✓ with help, and words to meet again. */
export function renderDictationResult(lesson:LabLesson,answers:readonly LabAnswer[]):string {
 const rows=lesson.steps.flatMap(step=>{
  if(step.kind!=='dictation')return [];
  const answer=answers.find(a=>a.stepId===step.id),right=answer?.value!==undefined,alone=right&&answer!.attempts===1&&answer!.help==='none';
  return [`<li class="${alone?'alone':right?'helped':'again'}"><span aria-hidden="true">${alone?'⭐':right?'✓':'↻'}</span><strong lang="ko">${e(step.target)}</strong><small>${alone?'혼자서 한 번에':right?'도움받아 썼어요':'다음에 다시'}</small></li>`];
 });
 return rows.length?`<ul class="dictation-result" aria-label="오늘 쓴 말">${rows.join('')}</ul>`:'';
}
