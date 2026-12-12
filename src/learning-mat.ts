/** Hands-on mats for the math sets (plan 03): bundles of ten the child lays, ties and unties, and plates the
 * child fills with the same number of things. The mat only helps the child find the number; the answer that is
 * checked and stored is still that number. Touch only (no dragging): every piece is a button of 40px or more. */
import type {LabVisual} from '../supabase/functions/_shared/learning-lab-content.ts';
import type {MatVisual} from '../supabase/functions/_shared/math-tracks.ts';
import {labEscape as e} from './learning-lab-visuals.ts';

export interface MatState {tens:number;ones:number;frame:number;out:number;plates:number[];note:string;}
export function isMat(v:LabVisual|undefined):v is MatVisual {return !!v&&(v.kind==='bundle-mat'||v.kind==='group-mat'||v.kind==='times');}
export function freshMat(v:MatVisual):MatState {
  return {tens:v.kind==='bundle-mat'?v.tens:0,ones:v.kind==='bundle-mat'?v.ones:0,frame:0,out:0,plates:v.kind==='group-mat'?Array.from({length:v.groups},()=>0):[],note:''};
}
/** The child lays the answer itself on a `build` mat; every other mat ends with the number pad. */
export const matBuilds=(v:MatVisual):boolean=>v.kind==='bundle-mat'&&v.mode==='build';
/** True when the hands-on part is finished and the number may be written. */
export function matReady(v:MatVisual,m:MatState):boolean {
  if(v.kind==='times')return true;
  if(v.kind==='group-mat')return m.plates.every(count=>count===v.size);
  if(v.mode==='tie')return m.ones+m.frame<10;
  if(v.mode==='take')return m.out===v.take;
  return m.ones<10;
}
export const matValue=(m:MatState):number=>m.tens*10+m.ones+m.frame;
/** What to do next, in the words of the mat. */
export function matTodo(v:MatVisual,m:MatState):string {
  if(v.kind==='group-mat'){const left=m.plates.filter(count=>count<v.size).length;return left?`${v.box}를 눌러서 ${v.size}개씩 담아요. 아직 ${left}개가 덜 찼어요.`:'';}
  if(v.kind!=='bundle-mat')return '';
  if(v.mode==='tie')return matReady(v,m)?'':'낱개를 눌러서 틀에 담아요. 10개가 차면 묶음이 돼요.';
  if(v.mode==='take')return matReady(v,m)?'':`${v.take}개를 덜어내요. 이제 ${v.take-m.out}개 더 덜어내면 돼요.`;
  return '';
}
/** One touch on the mat. Nothing here can be "wrong": a touch that does not fit only gets a friendly note. */
export function matTap(v:MatVisual,m:MatState,op:string,index=0):void {
  m.note='';
  if(op==='reset'){Object.assign(m,freshMat(v));return;}
  if(v.kind==='group-mat'){
    if(op==='plate'&&Number.isInteger(index)&&index>=0&&index<v.groups){
      if(m.plates[index]!<v.size)m.plates[index]!++;else m.note=`이 ${v.box}는 ${v.size}개가 다 찼어요.`;
    }
    return;
  }
  if(v.kind!=='bundle-mat')return;
  if(v.mode==='build'){
    if(op==='add-ten'){if(m.tens<9)m.tens++;}
    else if(op==='add-one'){
      m.ones++;
      if(m.ones>=10&&m.tens<9){m.ones-=10;m.tens++;m.note='낱개 10개가 모여서 묶음 하나가 됐어요!';}
      else if(m.ones>=10)m.ones=9;
    }
    else if(op==='ten'&&m.tens>0)m.tens--;
    else if(op==='one'&&m.ones>0)m.ones--;
    return;
  }
  if(v.mode==='tie'){
    if(op==='one'&&m.ones>0){
      m.ones--;m.frame++;
      if(m.frame===10){m.frame=0;m.tens++;m.note='10개를 묶었어요! 묶음이 하나 늘었어요.';}
    }else if(op==='frame'&&m.frame>0){m.frame--;m.ones++;}
    else if(op==='ten')m.note='묶음은 이미 10개가 묶여 있어요. 낱개를 눌러요.';
    return;
  }
  const need=v.take-m.out;
  if(need<=0){if(op==='one'||op==='ten')m.note='다 덜어냈어요. 남은 것을 세어 봐요.';return;}
  if(op==='one'&&m.ones>0){m.ones--;m.out++;}
  else if(op==='ten'&&m.tens>0){
    if(need>=10){m.tens--;m.out+=10;}
    else if(m.ones>=need)m.note='낱개를 눌러서 덜어내요.';
    else{m.tens--;m.ones+=10;m.note='묶음 하나를 풀었어요. 낱개 10개가 됐어요.';}
  }
}

const dots=(count:number,cls='')=>`<i${cls?` class="${cls}"`:''}></i>`.repeat(Math.max(0,count));
const piece=(op:string,label:string,body:string,cls:string,locked:boolean)=>`<button type="button" class="${cls}" data-lab-action="think-mat" data-op="${op}" aria-label="${e(label)}"${locked?' disabled':''}>${body}</button>`;
/** `locked`: the worked example is still talking, or the question is answered. `reveal`: say the counts aloud in text. */
export function renderMat(v:MatVisual,m:MatState,locked:boolean,reveal:boolean):string {
  const note=m.note?`<p class="mat-note" role="status">${e(m.note)}</p>`:'';
  const reset=locked?'':`<button type="button" class="lab-button lab-quiet mat-reset" data-lab-action="think-mat" data-op="reset">↺ 처음부터</button>`;
  if(v.kind==='times'){
    return `<div class="mat mat-times" role="img" aria-label="${v.size}개씩 ${v.groups}묶음">${Array.from({length:v.groups},(_,row)=>`<div class="mat-row"><span class="mat-row-items" style="--n:${v.size}">${`<span aria-hidden="true">${e(v.icon)}</span>`.repeat(v.size)}</span>${reveal?`<b>${v.size*(row+1)}</b>`:''}</div>`).join('')}<small>한 줄에 ${v.size}개 · ${v.groups}줄</small></div>`;
  }
  if(v.kind==='group-mat'){
    const full=matReady(v,m);
    return `<div class="mat mat-groups${full?' mat-done':''}"><div class="mat-plates">${m.plates.map((count,i)=>`<button type="button" class="mat-plate${count===v.size?' full':''}" data-lab-action="think-mat" data-op="plate" data-index="${i}" aria-label="${e(v.box)} ${i+1}: ${count}개 담음, ${v.size}개까지"${locked||count===v.size?' disabled':''}><span class="mat-plate-items" style="--n:${Math.min(v.size,5)}">${Array.from({length:v.size},(_,k)=>`<span class="${k<count?'in':'slot'}" aria-hidden="true">${k<count?e(v.icon):''}</span>`).join('')}</span>${reveal&&full?`<b>${v.size*(i+1)}</b>`:`<small>${count} / ${v.size}</small>`}</button>`).join('')}</div>${note}${full?`<p class="mat-note mat-ok" role="status">${v.size}개씩 ${v.groups}묶음을 다 담았어요.</p>`:''}${m.plates.some(count=>count>0)?reset:''}</div>`;
  }
  const mode=v.mode,off=locked||(mode==='take'&&m.out>=v.take);
  // Pieces of the second number of a sum are drawn in a second colour while they are still on the mat.
  const addTens=Math.min(v.add?.tens??0,m.tens),addOnes=Math.max(0,Math.min(v.add?.ones??0,m.ones));
  const tenLabel=mode==='build'?'묶음 하나 빼기':mode==='take'?'묶음 하나 덜어내기 또는 풀기':'10개 묶음';
  const oneLabel=mode==='build'?'낱개 하나 빼기':mode==='take'?'낱개 하나 덜어내기':'낱개 하나를 틀에 담기';
  const bundles=Array.from({length:m.tens},(_,i)=>piece('ten',tenLabel,dots(10),`mat-ten${i>=m.tens-addTens?' second':''}`,off||mode==='tie')).join('');
  const ones=Array.from({length:m.ones},(_,i)=>piece('one',oneLabel,'<i></i>',`mat-one${i>=m.ones-addOnes?' second':''}`,off)).join('');
  const counts=reveal||mode==='build'?`<p class="mat-count">묶음 <b>${m.tens}</b>개 · 낱개 <b>${m.ones+m.frame}</b>개</p>`:'';
  const frame=mode==='tie'?`<div class="mat-zone mat-frame-zone"><small>묶는 틀 · 10개가 차면 묶음이 돼요</small><button type="button" class="mat-frame" data-lab-action="think-mat" data-op="frame" aria-label="묶는 틀: ${m.frame}개 담음. 누르면 하나를 다시 꺼내요."${locked||!m.frame?' disabled':''}>${dots(m.frame,'in')}${dots(10-m.frame)}</button></div>`:'';
  const basket=mode==='take'?`<div class="mat-zone mat-basket"><small>🧺 덜어낸 것 <b>${m.out}</b> / ${v.take}</small><div class="mat-out">${`<span class="mat-ten small">${dots(10)}</span>`.repeat(Math.floor(m.out/10))}${`<span class="mat-one small"><i></i></span>`.repeat(m.out%10)}</div></div>`:'';
  const tools=mode==='build'&&!locked?`<div class="mat-tools">${piece('add-ten','10개 묶음 하나 놓기',`<span class="mat-ten small">${dots(10)}</span> ＋ 묶음`,'lab-button lab-secondary mat-tool',m.tens>=9)}${piece('add-one','낱개 하나 놓기','<span class="mat-one small"><i></i></span> ＋ 낱개','lab-button lab-secondary mat-tool',false)}</div>`:'';
  const empty=mode==='build'&&!m.tens&&!m.ones?'<p class="mat-empty">아래 단추를 눌러서 놓아요.</p>':'';
  return `<div class="mat mat-bundle mat-${mode}"><div class="mat-zone mat-board" aria-label="놓인 것"><div class="mat-tens">${bundles}</div><div class="mat-ones">${ones}</div>${empty}</div>${frame}${basket}${tools}${counts}${note}${m.tens!==v.tens||m.ones!==v.ones||m.frame||m.out?reset:''}</div>`;
}
