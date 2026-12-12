/** Screens for plan 03: calculation ladder, thinking and inference sets.
 * Design rules from the plan: one question per screen, clues stay visible, no timer, a wrong answer costs
 * nothing and offers "one step", and the child touches every clue before the answers unlock. */
import type {MatState} from './learning-mat.ts';
import type {LabStep,LabVisual,LabHelp} from '../supabase/functions/_shared/learning-lab-content.ts';
import {artLabel,type Art,type Cell,type ColorName,type ShapeName,type ThinkVisual} from '../supabase/functions/_shared/math-tracks.ts';
import {labEscape as e} from './learning-lab-visuals.ts';

const FILL:Record<ColorName,string>={red:'#e5484d',blue:'#3b82f6',yellow:'#f5c518',green:'#2fa36b',purple:'#8b5cf6',orange:'#f08c2e'};
const SHAPE_PATH:Record<ShapeName,string>={
  circle:'<circle cx="32" cy="32" r="26"/>',
  square:'<rect x="7" y="7" width="50" height="50" rx="4"/>',
  triangle:'<path d="M32 6 60 56H4Z"/>',
  star:'<path d="M32 4l8.2 18.3 19.8 2.1-14.8 13.4 4.2 19.6L32 47.3 14.6 57.4l4.2-19.6L4 24.4l19.8-2.1Z"/>',
  heart:'<path d="M32 57C10 41 4 30 4 20a13 13 0 0 1 28-5 13 13 0 0 1 28 5c0 10-6 21-28 37Z"/>',
  diamond:'<path d="M32 3 58 32 32 61 6 32Z"/>',
};
function shapeSvg(shape:ShapeName,color:ColorName,px:number):string {
  return `<svg class="think-shape" viewBox="0 0 64 64" width="${px}" height="${px}" aria-hidden="true"><g fill="${FILL[color]}" stroke="#2c2440" stroke-width="2.5" stroke-linejoin="round">${SHAPE_PATH[shape]}</g></svg>`;
}
function polySvg(cells:Cell[],color:ColorName,holes:Cell[]=[],unit=22):string {
  const all=[...cells,...holes],w=Math.max(...all.map(c=>c[0]))+1,h=Math.max(...all.map(c=>c[1]))+1;
  const rect=(c:Cell,hole:boolean)=>`<rect x="${c[0]*unit+2}" y="${c[1]*unit+2}" width="${unit}" height="${unit}" ${hole?'fill="#fff" stroke="#8a8399" stroke-dasharray="4 3"':`fill="${FILL[color]}" stroke="#2c2440"`} stroke-width="2"/>`;
  return `<svg class="think-poly" viewBox="0 0 ${w*unit+4} ${h*unit+4}" width="${w*unit+4}" height="${h*unit+4}" aria-hidden="true">${cells.map(c=>rect(c,false)).join('')}${holes.map(c=>rect(c,true)).join('')}</svg>`;
}
/** Draws one picture. `big` is for the question area, the default size is for answer buttons. */
export function renderArt(art:Art,big=false):string {
  if(art.t==='emoji')return `<span class="think-emoji${big?' big':''}" aria-hidden="true">${e(art.v)}</span>`;
  if(art.t==='text')return `<strong class="think-word${big?' big':''}">${e(art.v)}</strong>`;
  if(art.t==='person')return `<span class="think-person"><span class="think-face" aria-hidden="true">${e(art.face)}</span><span class="think-wear" aria-hidden="true">${art.wear.map(e).join(' ')||'&nbsp;'}</span></span>`;
  if(art.t==='poly')return polySvg(art.cells,art.color,art.holes,art.holes?30:big?26:20);
  const px=(big?[40,54,68]:[30,40,50])[(art.size??2)-1]!,count=art.n??1;
  return count>1?`<span class="think-many">${Array.from({length:count},()=>shapeSvg(art.shape,art.color,big?30:24)).join('')}</span>`:shapeSvg(art.shape,art.color,px);
}
function blocksSvg(heights:number[][]):string {
  const S=34,D=15,rows=heights.length,cols=Math.max(...heights.map(r=>r.length)),top=Math.max(...heights.flat());
  const width=cols*S+rows*D+6,height=top*S+rows*D+6,base=height-3;
  let body='';
  heights.forEach((row,r)=>{
    const shift=(rows-1-r)*D;
    row.forEach((stack,c)=>{
      for(let k=0;k<stack;k++){
        const x=3+c*S+shift,y=base-shift-(k+1)*S;
        body+=`<g stroke="#2c2440" stroke-width="2" stroke-linejoin="round"><path d="M${x} ${y}l${D} ${-D}h${S}l${-D} ${D}Z" fill="#ffe08a"/><path d="M${x+S} ${y}l${D} ${-D}v${S}l${-D} ${D}Z" fill="#d99a1c"/><rect x="${x}" y="${y}" width="${S}" height="${S}" fill="#f5c048"/></g>`;
      }
    });
  });
  return `<svg class="think-blocks" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="쌓기 블록 그림">${body}</svg>`;
}
export function isThinkVisual(v:LabVisual):v is ThinkVisual {return ['pairs','tiles','lines','blocks','scene'].includes(v.kind);}
/** `glow` lights the tiles or rows of hint ①. */
export function renderThinkVisual(v:ThinkVisual,glow:readonly number[]=[]):string {
  const lit=(i:number)=>glow.includes(i)?' think-glow':'';
  if(v.kind==='pairs')return `<div class="think-pairs">${v.rows.map(([a,b],i)=>`<div class="think-pair${lit(i)}${b?'':' think-ask-row'}" role="img" aria-label="${e(artLabel(a))} → ${e(b?artLabel(b):'빈칸')}"><span class="think-cell">${renderArt(a,true)}</span><b aria-hidden="true">→</b><span class="think-cell${b?'':' think-blank'}">${b?renderArt(b,true):'?'}</span></div>`).join('')}</div>`;
  if(v.kind==='tiles'){
    const single=v.items.length===1;
    return `<div class="think-tiles${v.cols?` think-grid think-cols-${v.cols}`:single?' think-single':' think-strip'}">${v.items.map((item,i)=>`<span class="think-cell${item?'':' think-blank'}${lit(i)}" role="img" aria-label="${item?e(artLabel(item)):'빈칸'}">${item?renderArt(item,single||!!v.cols):'?'}</span>`).join('')}</div>`;
  }
  if(v.kind==='lines')return `<div class="think-lines">${v.lines.map((line,i)=>`<p class="think-line${lit(i)}">${e(line)}</p>`).join('')}</div>`;
  if(v.kind==='blocks')return `<div class="think-blocks-wrap">${blocksSvg(v.heights)}</div>`;
  return `<div class="think-scene${lit(0)}"><span aria-hidden="true">${e(v.icon)}</span><p>${e(v.caption)}</p></div>`;
}

/** Everything the screen remembers about the current question; reset on every new question. */
export interface ThinkUi {
  demo:boolean;walk:number;asked:boolean;clues:number[];pick:string|null;wrong:string[];order:string[];hint:0|1|2|3;
  reason:'none'|'ask'|'right'|'wrong';
  /** Where the pieces of a hands-on mat are now; made on the first look at the question. */
  mat?:MatState;
}
export function freshThinkUi(demo:boolean):ThinkUi {return {demo,walk:demo?1:0,asked:false,clues:[],pick:null,wrong:[],order:[],hint:0,reason:'none'};}
export const HINT_HELP:readonly LabHelp[]=['none','replay','hint','model'];
/** True when the answers may be touched: the worked example is over, and (outside light mode) every clue was touched. */
export function thinkUnlocked(q:LabStep,ui:ThinkUi,light:boolean):boolean {
  const walk=q.think?.walk.length??0,clues=q.think?.clues?.length??0;
  if(ui.demo)return ui.walk>=walk;
  if(light||!clues)return true;
  return ui.asked&&ui.clues.length>=clues;
}
/** Tells what probably went wrong in a two-number sum, so the next hint can point at it. */
export function calcSlip(prompt:string,input:string):string {
  const m=prompt.match(/^(\d+) ([+−]) (\d+) = \?$/),n=Number(input);
  if(!m||!Number.isInteger(n))return '';
  const a=Number(m[1]),b=Number(m[3]),add=m[2]==='+',answer=add?a+b:a-b;
  if(add&&a%10+b%10>=10&&n===answer-10)return '일의 자리에서 10이 넘었어요. 십 하나를 더 올려 볼까요?';
  if(add&&b>=10&&n===a+b%10)return '일의 자리는 맞았어요. 십의 자리도 더해요.';
  if(!add&&a%10<b%10&&n===Math.abs(Math.floor(a/10)-Math.floor(b/10))*10+Math.abs(a%10-b%10))return '일의 자리는 위의 수에서 아래 수를 빼요. 모자라면 십 하나를 빌려 와요.';
  if(!add&&a%10<b%10&&n===answer+10)return '십 하나를 일 10개로 바꿨으니, 십의 자리가 하나 줄어요.';
  if(!add&&b>=10&&n===a-b%10)return '일의 자리는 맞았어요. 십의 자리도 빼요.';
  return '';
}
interface ThinkView {q:LabStep;ui:ThinkUi;pending:boolean;light:boolean;inference:boolean;child:boolean;last:boolean;feedback:string;numberForm:string;visual:string;}
const button=(label:string,action:string,extra='',tone='secondary',disabled=false)=>`<button type="button" class="lab-button lab-${tone}" data-lab-action="${action}" ${extra}${disabled?' disabled':''}>${label}</button>`;
function option(o:{id:string;label:string;art?:Art},v:ThinkView,open:boolean,answer:string):string {
  const {ui,pending}=v,chosen=ui.pick===o.id,wrong=ui.wrong.includes(o.id),lead=(ui.demo||ui.hint===3)&&o.id===answer&&open&&!pending;
  const locked=!open||pending||wrong||((ui.demo||ui.hint===3)&&o.id!==answer);
  const showName=!o.art||o.art.t==='person'||(o.art.t==='emoji'&&!!o.art.label&&o.art.label.endsWith('.'));
  return `<button type="button" class="think-option${chosen?' chosen':''}${wrong?' wrong':''}${lead?' lead':''}${pending&&o.id===answer?' right':''}" data-lab-action="think-pick" data-option-id="${e(o.id)}" aria-label="${e(o.label)}" aria-pressed="${chosen}"${locked?' disabled':''}>${o.art?renderArt(o.art):''}${showName?`<small>${e(o.label)}</small>`:''}</button>`;
}
/** The whole question card of a track step. The caller supplies the number pad and the drawn visual. */
export function renderThinkStep(v:ThinkView):string {
  const {q,ui,pending,light}=v,think=q.think,clues=think?.clues??[],walk=think?.walk??[],open=thinkUnlocked(q,ui,light);
  const gated=v.inference&&!ui.demo&&!light&&clues.length>0,hands=q.visual?.kind==='bundle-mat'||q.visual?.kind==='group-mat';
  const say=ui.demo?'모모가 먼저 풀어 볼게요. 잘 봐요.':think?.say??'';
  const strip=v.inference&&!ui.demo?`<ol class="think-steps" aria-label="말하고, 묻고, 확인하기">${gated?`<li class="${ui.asked||pending?'done':'now'}">① 무엇을 찾나요</li><li class="${pending||(ui.asked&&ui.clues.length>=clues.length)?'done':ui.asked?'now':''}">② 단서</li>`:''}<li class="${pending?'done':open&&ui.pick?'now':''}">${gated?'③ ':''}맞나요?</li></ol>`:'';
  const clueList=clues.length?`<div class="think-clues" aria-label="단서">${clues.map((clue,i)=>{const used=ui.clues.includes(i)||(ui.demo&&ui.walk>i)||pending;return `<button type="button" class="think-clue${used?' used':''}${ui.hint>=1&&i===0&&!used?' think-glow':''}" data-lab-action="think-clue" data-index="${i}"${gated&&!ui.asked?' disabled':''}><span aria-hidden="true">${used?'✓':'👆'}</span> ${e(clue)}</button>`;}).join('')}</div>`:'';
  const demo=ui.demo&&!pending?`<div class="think-walk" role="status">${walk.slice(0,ui.walk).map((line,i)=>`<p><b>${i+1}</b> ${e(line)}</p>`).join('')}${ui.walk<walk.length?button('다음 ▶','think-walk','','primary'):`<p class="think-now">${hands?'이제 직접 해 봐요.':q.kind==='number'?'이제 답을 숫자로 눌러 봐요.':q.kind==='order'?'이제 빛나는 것부터 차례로 눌러 봐요.':'이제 빛나는 답을 눌러 봐요.'}</p>`}</div>`:'';
  let answers='';
  if(q.kind==='choice'){
    const people=q.options.some(o=>o.art?.t==='person');
    answers=`<div class="think-options${people?' think-people':''} think-count-${q.options.length}">${q.options.map(o=>option(o,v,open,q.answer)).join('')}</div>`;
    if(v.inference&&!ui.demo&&ui.pick&&!pending)answers+=`<div class="think-check" role="status"><p>${clues.length?'이 답이 단서에 맞나요?':'이 답이 맞는지 한 번 더 봐요.'}</p><div class="lab-actions">${button('맞아요! 확인 ✓','think-check','','primary')}${button('다시 볼래요','think-unpick','','quiet')}</div></div>`;
  }else if(q.kind==='order'){
    const placed=ui.order.map(id=>q.items.find(item=>item.id===id)!),done=pending||placed.length===q.items.length;
    const show=pending||ui.hint===3?q.answer.split(',').map(id=>q.items.find(item=>item.id===id)!):placed;
    answers=`<div class="think-slots" aria-label="내가 놓은 순서"><small>${e(q.slots[0])}</small>${q.items.map((_,i)=>{const item=show[i];return `<span class="think-slot${item?' filled':''}">${item?`${item.art?renderArt(item.art):''}<small>${e(item.label)}</small>`:i+1}</span>`;}).join('<b aria-hidden="true">→</b>')}<small>${e(q.slots[1])}</small></div>`+
      (pending?'':`<div class="think-options think-cards think-count-${q.items.length}">${q.items.map(item=>{const lead=ui.demo&&open&&q.answer.split(',')[ui.order.length]===item.id;return `<button type="button" class="think-option${lead?' lead':''}" data-lab-action="think-place" data-item-id="${e(item.id)}" aria-label="${e(item.label)}"${!open||ui.order.includes(item.id)||ui.hint===3||(ui.demo&&!lead)?' disabled':''}>${item.art?renderArt(item.art):''}<small>${e(item.label)}</small></button>`;}).join('')}</div><div class="lab-actions">${ui.hint===3?button('이 순서로 확인 ✓','think-order-model','','primary'):button('이 순서로 확인 ✓','think-order-check','','primary',!done)}${button('↺ 다시 놓기','think-order-reset','','quiet',!ui.order.length||ui.hint===3)}</div>`);
  }else answers=open?v.numberForm:'';
  const hints=!pending&&!ui.demo?`${ui.hint>=1&&think?`<p class="lab-hint">👀 ${e(think.look)}</p>`:''}${ui.hint>=2?`<p class="lab-hint">💡 ${e(q.hint)}</p>`:''}${ui.hint>=3?`<div class="lab-model think-model"><p>${e(q.explanation)}</p>${q.kind==='number'?`<p>답: <strong>${e(q.answer)}</strong> · ${q.visual?.kind==='bundle-mat'&&q.visual.mode==='build'?'그대로 놓아 봐요.':'숫자를 눌러서 써 봐요.'}</p>`:q.kind==='choice'?'<p>빛나는 답을 눌러 봐요.</p>':''}</div>`:''}`:'';
  const reason=pending&&think?.reason&&ui.reason!=='none'?`<div class="think-reason" role="status"><p>${e(think.reason.prompt)}</p>${ui.reason==='ask'?`<div class="think-reason-options">${think.reason.options.map(o=>`<button type="button" class="lab-button lab-choice" data-lab-action="think-reason" data-option-id="${e(o.id)}">${e(o.label)}</button>`).join('')}</div>`:`<p class="think-reason-answer">${ui.reason==='right'?'맞아요! ':'이유는 이거예요: '}<strong>${e(think.reason.options.find(o=>o.id===think.reason!.answer)!.label)}</strong></p>`}</div>`:'';
  const next=pending&&ui.reason!=='ask'?button(v.last?(v.child?'다 했어요! ✦':'활동 마치고 기록하기'):'다음 →','next','','primary'):'';
  const hintLabel=['💡 한 단계 보기','💡 한 단계 더 보기','💡 같이 답 보기'][ui.hint];
  const help=!pending&&!ui.demo?`<div class="lab-actions think-help">${hintLabel?button(hintLabel,'think-hint','','quiet'):''}${ui.hint===3?button(v.child?'다음에 다시 할래요':'다시 연습으로 넘어가기','review','','quiet'):''}</div>`:'';
  const ask=gated&&!ui.asked?`<div class="think-ask">${button('👆 무엇을 찾는지 먼저 읽어요','think-ask','','primary')}</div>`:'';
  return `${say?`<p class="think-say"><span aria-hidden="true">🤖</span> ${ui.demo?'':'모모: '}${e(say)}</p>`:''}<h1 id="lab-question-title" class="${ui.asked?'think-read':''}">${e(q.prompt)}</h1>${v.visual}${clueList}${strip}${ask}${demo}${answers}${hints}${reason}<div class="lab-feedback" role="status">${e(v.feedback)}</div>${next}${help}`;
}
