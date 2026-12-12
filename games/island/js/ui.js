// 화면 위에 뜨는 것들: 알림, 대화 상자, 문제 풀이.
import {check} from './problems.js';
export const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const layer=()=>document.getElementById('layer');
export function toast(text,ms=2600){
  const box=document.getElementById('toasts'),t=document.createElement('div');
  t.className='toast';t.textContent=text;box.append(t);
  while(box.children.length>3)box.firstChild.remove();
  setTimeout(()=>t.remove(),ms);
}
let openCount=0;
export const dialogOpen=()=>openCount>0;
/** 대화 상자를 연다. 돌려주는 close()로 닫는다. data-close가 붙은 것을 누르면 닫힌다. */
export function sheet(html,{onClose,wide=false,label='알림'}={}){
  const wrap=document.createElement('div');wrap.className='sheet-wrap';
  wrap.innerHTML=`<section class="sheet${wide?' wide':''}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</section>`;
  let closed=false;
  const close=value=>{if(closed)return;closed=true;openCount--;wrap.remove();onClose?.(value);};
  wrap.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)close(b.dataset.close);});
  layer().append(wrap);openCount++;
  wrap.firstElementChild.tabIndex=-1;wrap.firstElementChild.focus({preventScroll:true});
  return {el:wrap.firstElementChild,close};
}
export function speak(word){
  try{const u=new SpeechSynthesisUtterance(word);u.lang='en-US';u.rate=.8;speechSynthesis.cancel();speechSynthesis.speak(u);}catch{/* 소리가 없어도 글자로 풀 수 있다 */}
}
const MOMO='<span class="momo-face" aria-hidden="true">🤖</span>';
/**
 * 문제 하나를 낸다. 틀려도 잃는 것이 없고, 힌트를 본 뒤 다시 풀거나 지나갈 수 있다.
 * 결과: 'solved'(스스로) | 'hinted'(힌트 받음) | 'shown'(답을 같이 봄) | 'skipped'
 */
/** 묶음 그림: 묶인 10개(또는 한 줄에 10개)와 낱개. */
function bundlePic(p){
  const dot=`<i>${p.icon}</i>`,row=`<span class="ten${p.pic.tied?' tied':''}">${dot.repeat(10)}</span>`;
  return `<div class="bundle-pic" aria-hidden="true">${row.repeat(p.pic.tens)}<span class="ones">${dot.repeat(p.pic.ones)}</span></div>`;
}
export function askProblem(p,{skip='그냥 지나가기',close=null,left=null}={}){
  return new Promise(resolve=>{
    let misses=0,input='',stage=p.kind==='label'?'choose':'',spelled='',done=false,note='';
    const view=sheet('',{label:'문제',onClose:()=>{window.removeEventListener('keydown',onKey);if(!done)resolve('skipped');}});
    const finish=result=>{done=true;view.close();resolve(result);};
    const hints=()=>p.hint.slice(0,misses).map((h,i)=>`<p class="hint">💡 ${i+1}단계: ${esc(h)}</p>`).join('');
    const body=()=>{
      if(p.kind==='pattern')return `<div class="pattern${p.numbers?' nums':''}">${p.seq.map(v=>`<span class="cell${v===null?' hole':''}">${v??'?'}</span>`).join('')}</div><div class="choices">${p.choices.map(c=>`<button class="choice big" data-answer="${esc(c)}">${c}</button>`).join('')}</div>`;
      if(p.kind==='label'){
        if(stage==='choose')return `<div class="label-top"><span class="label-icon">${p.icon}</span><button class="btn sound" data-speak aria-label="소리 듣기">🔊 듣기</button></div><div class="choices">${p.choices.map(c=>`<button class="choice word" data-answer="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
        return `<div class="label-top"><span class="label-icon">${p.icon}</span><button class="btn sound" data-speak aria-label="소리 듣기">🔊 듣기</button></div><p class="ask">글자 블록으로 이름표를 써 봐.</p><div class="slots">${p.word.split('').map((c,i)=>`<span class="slot">${spelled[i]??''}</span>`).join('')}</div><div class="choices letters">${p.letters.map((c,i)=>`<button class="choice letter" data-letter="${esc(c)}" data-i="${i}">${esc(c)}</button>`).join('')}</div>`;
      }
      return `${p.pic?bundlePic(p):''}<p class="equation${p.equation.length>14?' long':''}">${esc(p.equation).replace('□',`<b class="blank">${input||'?'}</b>`)}</p><div class="keypad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button class="key" data-digit="${n}">${n}</button>`).join('')}<button class="key" data-back aria-label="지우기">⌫</button><button class="key" data-digit="0">0</button><button class="key ok" data-ok>확인</button></div>`;
    };
    const draw=()=>{
      view.el.innerHTML=`<div class="say">${MOMO}<p>${esc(p.text)}</p></div>${body()}${note?`<p class="note">${esc(note)}</p>`:''}${hints()}<div class="row">${skip?`<button class="btn ghost" data-skip>${esc(skip)}</button>`:close?`<button class="btn ghost" data-skip>${esc(close)}</button>`:'<span></span>'}${left!==null?`<span class="left">오늘 남은 문제 ${left}개</span>`:''}</div>`;
    };
    const right=()=>{
      if(p.kind==='label'&&stage==='choose'){stage='spell';note='맞았어! 이제 글자로 써 보자.';draw();return;}
      view.el.innerHTML=`<div class="say good">${MOMO}<p>${misses?'해냈어! 끝까지 풀었네.':'딩동! 스스로 풀었어!'}</p></div><p class="equation">${p.kind==='label'?`${p.icon} ${esc(p.word)}`:esc(p.equation??'').replace('□',`<b class="blank">${esc(p.answer)}</b>`)||p.answer}</p>`;
      done=true;setTimeout(()=>finish(misses?'hinted':'solved'),900);
    };
    const wrong=()=>{
      misses++;input='';
      if(misses>p.hint.length){
        view.el.innerHTML=`<div class="say">${MOMO}<p>같이 답을 볼까? 정답은 <b>${esc(p.answer)}</b> ${p.kind==='label'?'':'(이)야'}.</p></div>${hints()}<div class="row"><button class="btn primary" data-shown>알겠어</button></div>`;
        return;
      }
      note='아쉬워! 힌트를 보고 다시 해 보자.';draw();
    };
    const submit=()=>{if(input==='')return;check(p,input)?right():wrong();};
    function onKey(e){
      if(done||p.kind==='pattern'||p.kind==='label')return;
      if(/^\d$/.test(e.key)){if(input.length<3)input+=e.key;draw();e.preventDefault();}
      else if(e.key==='Backspace'){input=input.slice(0,-1);draw();e.preventDefault();}
      else if(e.key==='Enter'){submit();e.preventDefault();}
    }
    window.addEventListener('keydown',onKey);
    view.el.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||done)return;
      if(b.dataset.skip!==undefined)return finish('skipped');
      if(b.dataset.shown!==undefined)return finish('shown');
      if(b.dataset.speak!==undefined)return speak(p.word);
      if(b.dataset.digit!==undefined){if(input.length<3)input+=b.dataset.digit;note='';return draw();}
      if(b.dataset.back!==undefined){input=input.slice(0,-1);return draw();}
      if(b.dataset.ok!==undefined)return submit();
      if(b.dataset.letter!==undefined){
        if(b.dataset.letter===p.word[spelled.length]){spelled+=b.dataset.letter;note='';if(spelled===p.word)return right();return draw();}
        b.classList.add('shake');setTimeout(()=>b.classList.remove('shake'),350);
        if(misses<p.hint.length){misses++;draw();}
        return;
      }
      if(b.dataset.answer!==undefined)return check(p,b.dataset.answer)?right():wrong();
    });
    draw();if(p.kind==='label')setTimeout(()=>speak(p.word),350);
  });
}
/** 예/아니오 확인. */
export function confirmBox(text,yes='좋아',no='아니'){
  return new Promise(resolve=>{sheet(`<div class="say">${MOMO}<p>${esc(text)}</p></div><div class="row"><button class="btn ghost" data-close="no">${esc(no)}</button><button class="btn primary" data-close="yes">${esc(yes)}</button></div>`,{onClose:v=>resolve(v==='yes')});});
}
