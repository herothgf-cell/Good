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
function bundlePic(icon,tens,ones,tied=true,tap=false){
  const dot=`<i>${icon}</i>`,row=tap?`<button class="ten tied" data-untie aria-label="묶음 풀기">${dot.repeat(10)}</button>`:`<span class="ten${tied?' tied':''}">${dot.repeat(10)}</span>`;
  return `<div class="bundle-pic">${row.repeat(tens)}<span class="ones">${dot.repeat(ones)}</span></div>`;
}
/** 같은 수 묶음 그림: 접시마다 per개씩. */
function groupPic(icon,groups,per){
  return `<div class="group-pic">${`<span class="plate">${`<i>${icon}</i>`.repeat(per)}</span>`.repeat(groups)||'<span class="plate none">접시를 놓아 봐</span>'}</div>`;
}
export function askProblem(p,{skip='그냥 지나가기',close=null,left=null}={}){
  return new Promise(resolve=>{
    let misses=0,input='',stage=p.kind==='label'?'choose':'',spelled='',done=false,note='';
    const view=sheet('',{label:'문제',onClose:()=>{window.removeEventListener('keydown',onKey);if(!done)resolve('skipped');}});
    const finish=result=>{done=true;view.close();resolve(result);};
    const hints=()=>p.hint.slice(0,misses).map((h,i)=>`<p class="hint">💡 ${i+1}단계: ${esc(h)}</p>`).join('');
    const mode=p.view??(p.kind==='pattern'?'pattern':p.kind==='label'?'label':'keypad');
    const m={tied:0,tens:0,ones:0,groups:0}; // 직접 만지는 문제의 지금 모습
    const body=()=>{
      if(mode==='tie'){const loose=p.n-m.tied*10;return `${bundlePic(p.icon,m.tied,0,true,true)}<div class="loose" aria-label="낱개 ${loose}개">${`<i>${p.icon}</i>`.repeat(loose)}</div><p class="count">묶음 <b>${m.tied}</b>개 · 낱개 <b>${loose}</b>개</p><div class="row manip"><button class="btn" data-tie>🧵 10개 묶기</button><button class="btn primary" data-check>다 묶었어!</button></div>`;}
      if(mode==='build')return `<p class="equation target">${p.n}</p>${bundlePic(p.icon,m.tens,m.ones)}<p class="count">묶음 <b>${m.tens}</b>개 · 낱개 <b>${m.ones}</b>개</p><div class="manip grid"><button class="btn" data-add="tens">＋ 묶음 (10개)</button><button class="btn" data-add="ones">＋ 낱개 (1개)</button><button class="btn ghost" data-sub="tens">－ 묶음</button><button class="btn ghost" data-sub="ones">－ 낱개</button></div><div class="row"><span></span><button class="btn primary" data-check>다 담았어!</button></div>`;
      if(mode==='make')return `${groupPic(p.icon,m.groups,p.dan)}<p class="equation long">${m.groups?`${Array(m.groups).fill(p.dan).join(' + ')} = <b class="blank">${m.groups*p.dan}</b>`:'접시 0개'}</p><p class="count">접시 <b>${m.groups}</b>개 · 만들 수 <b>${p.total}</b></p><div class="row manip"><button class="btn ghost" data-sub="groups">－ 접시 빼기</button><button class="btn" data-add="groups">＋ 접시 놓기</button><button class="btn primary" data-check>다 됐어!</button></div>`;
      if(mode==='pattern')return `<div class="pattern${p.numbers?' nums':''}">${p.seq.map(v=>`<span class="cell${v===null?' hole':''}">${v??'?'}</span>`).join('')}</div><div class="choices">${p.choices.map(c=>`<button class="choice big" data-answer="${esc(c)}">${c}</button>`).join('')}</div>`;
      if(mode==='label'){
        if(stage==='choose')return `<div class="label-top"><span class="label-icon">${p.icon}</span><button class="btn sound" data-speak aria-label="소리 듣기">🔊 듣기</button></div><div class="choices">${p.choices.map(c=>`<button class="choice word" data-answer="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
        return `<div class="label-top"><span class="label-icon">${p.icon}</span><button class="btn sound" data-speak aria-label="소리 듣기">🔊 듣기</button></div><p class="ask">글자 블록으로 이름표를 써 봐.</p><div class="slots">${p.word.split('').map((c,i)=>`<span class="slot">${spelled[i]??''}</span>`).join('')}</div><div class="choices letters">${p.letters.map((c,i)=>`<button class="choice letter" data-letter="${esc(c)}" data-i="${i}">${esc(c)}</button>`).join('')}</div>`;
      }
      const pic=p.pic?(p.pic.groups?groupPic(p.icon,p.pic.groups,p.pic.per):bundlePic(p.icon,p.pic.tens,p.pic.ones,p.pic.tied)):'';
      return `${pic}<p class="equation${p.equation.length>14?' long':''}">${esc(p.equation).replace('□',`<b class="blank">${input||'?'}</b>`)}</p><div class="keypad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button class="key" data-digit="${n}">${n}</button>`).join('')}<button class="key" data-back aria-label="지우기">⌫</button><button class="key" data-digit="0">0</button><button class="key ok" data-ok>확인</button></div>`;
    };
    /** 직접 만지는 문제: 누른 단추대로 모습을 바꾼다. */
    const manip=b=>{
      note='';
      if(b.dataset.tie!==undefined){if(p.n-m.tied*10>=10)m.tied++;else note='남은 건 10개가 안 돼서 묶을 수 없어. 낱개로 두자.';}
      else if(b.dataset.untie!==undefined)m.tied=Math.max(0,m.tied-1);
      else if(b.dataset.add==='tens'){if(m.tens<9)m.tens++;}
      else if(b.dataset.add==='ones'){m.ones++;if(m.ones>=10){m.ones=0;if(m.tens<9)m.tens++;note='낱개 10개가 모여서 묶음 하나가 됐어!';}}
      else if(b.dataset.add==='groups'){if(m.groups<10)m.groups++;}
      else if(b.dataset.sub)m[b.dataset.sub]=Math.max(0,m[b.dataset.sub]-1);
      else if(b.dataset.check!==undefined){
        const ok=mode==='tie'?m.tied===p.tens:mode==='build'?m.tens*10+m.ones===p.n:m.groups===p.k;
        return ok?right():wrong();
      }
      draw();
    };
    const draw=()=>{
      view.el.innerHTML=`<div class="say">${MOMO}<p>${esc(p.text)}</p></div>${body()}${note?`<p class="note">${esc(note)}</p>`:''}${hints()}<div class="row">${skip?`<button class="btn ghost" data-skip>${esc(skip)}</button>`:close?`<button class="btn ghost" data-skip>${esc(close)}</button>`:'<span></span>'}${left!==null?`<span class="left">오늘 남은 문제 ${left}개</span>`:''}</div>`;
    };
    const right=()=>{
      if(mode==='label'&&stage==='choose'){stage='spell';note='맞았어! 이제 글자로 써 보자.';draw();return;}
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
      if(done||mode!=='keypad')return;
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
      if(b.dataset.tie!==undefined||b.dataset.untie!==undefined||b.dataset.add||b.dataset.sub||b.dataset.check!==undefined)return manip(b);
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
    draw();if(mode==='label')setTimeout(()=>speak(p.word),350);
  });
}
/** 예/아니오 확인. */
export function confirmBox(text,yes='좋아',no='아니'){
  return new Promise(resolve=>{sheet(`<div class="say">${MOMO}<p>${esc(text)}</p></div><div class="row"><button class="btn ghost" data-close="no">${esc(no)}</button><button class="btn primary" data-close="yes">${esc(yes)}</button></div>`,{onClose:v=>resolve(v==='yes')});});
}
