// 타자 공방: 한글 두벌식 타자 연습. 글쇠의 자리(code)로 읽어서 한/영 상태와 상관없이 된다. 키보드가 있는 컴퓨터용.
import {LESSONS,ROWS,KEYS,SHIFT,FINGER,FINGER_NAME,PASS,strokes,partial,hit,round,score} from './hangul.js';
import {esc} from './ui.js';
let open=false;
export const typingOpen=()=>open;
const ROUND=8;
export function openTyping({state,onChange,onClear}){
  if(open)return;open=true;
  const root=document.getElementById('typing');root.hidden=false;
  let lesson=null,items=[],index=0,list=[],pos=0,hits=0,misses=0,startAt=0,missFlash='',wrongKey='';
  const close=()=>{open=false;root.hidden=true;root.innerHTML='';window.removeEventListener('keydown',onKey,true);};
  const keyboard=next=>{
    const key=code=>{const on=next?.code===code;return `<span class="tkey${on?' next':''}${wrongKey===code?' wrong':''} f${FINGER[code]}">${next?.shift&&on?SHIFT[code]:KEYS[code]}</span>`;};
    return `<div class="tboard">${ROWS.map((row,i)=>`<div class="trow r${i}">${i===2?`<span class="tkey wide${next?.shift?' next':''}">Shift</span>`:''}${row.map(key).join('')}${i===2?`<span class="tkey wide${next?.shift?' next':''}">Shift</span>`:''}</div>`).join('')}<div class="trow"><span class="tkey space${next?.code==='Space'?' next':''}">스페이스</span></div></div>`;
  };
  function menu(){
    lesson=null;
    root.innerHTML=`<header class="t-head"><h1>⌨️ 모모의 타자 공방</h1><button class="btn ghost" data-t="exit">← 섬으로</button></header><p class="t-sub">손가락을 기본 자리(ㅁㄴㅇㄹ · ㅓㅏㅣ)에 올리고, 화면에 빛나는 글쇠를 눌러 봐. 틀려도 괜찮아!</p><div class="t-list">${LESSONS.map((l,i)=>{const r=state.typing[l.id];return `<button class="t-card${r?.clear?' clear':''}" data-lesson="${l.id}"><b>${i+1}. ${esc(l.title)}</b><span>${esc(l.note)}</span><small>${r?`${r.clear?'✓ 통과 · ':''}최고 ${r.speed}타 · 정확도 ${r.accuracy}%`:'아직 안 해 봤어'}</small></button>`;}).join('')}</div>`;
  }
  function begin(id){
    lesson=LESSONS.find(l=>l.id===id);items=round(lesson,ROUND);index=0;hits=0;misses=0;startAt=0;load();
  }
  function load(){list=strokes(items[index]);pos=0;draw();}
  function draw(){
    const text=[...items[index]],next=list[pos],cur=next?.char??text.length;
    const shown=text.map((ch,i)=>i<cur?`<span class="done">${ch===' '?'&nbsp;':esc(ch)}</span>`:i===cur?`<span class="cur">${ch===' '?'␣':esc(ch)}</span>`:`<span>${ch===' '?'&nbsp;':esc(ch)}</span>`).join('');
    const typed=text.slice(0,cur).join('')+(next?partial(text[cur],next.step):'');
    const live=score(hits,misses,startAt?performance.now()-startAt:0);
    root.innerHTML=`<header class="t-head"><h1>${esc(lesson.title)}</h1><span class="t-stat">${index+1} / ${items.length} · 정확도 ${hits+misses?live.accuracy:100}% · ${live.speed}타</span><button class="btn ghost" data-t="menu">← 단계 고르기</button></header><div class="t-target${missFlash}">${shown}</div><div class="t-typed" aria-live="polite">${esc(typed)||'&nbsp;'}<i class="caret"></i></div><p class="t-finger">${next?`${next.shift?'Shift와 함께 ':''}<b>${next.code==='Space'?'스페이스':esc(next.jamo)}</b> · ${next.code==='Space'?'엄지':FINGER_NAME[FINGER[next.code]]??''}`:''}</p>${keyboard(next)}`;
  }
  function finish(){
    const r=score(hits,misses,performance.now()-startAt),pass=r.accuracy>=PASS,old=state.typing[lesson.id],first=pass&&!old?.clear;
    state.typing[lesson.id]={speed:Math.max(old?.speed??0,r.speed),accuracy:Math.max(old?.accuracy??0,r.accuracy),clear:pass||old?.clear===true};
    onChange();if(pass)onClear(lesson,first);
    const i=LESSONS.indexOf(lesson),nextLesson=LESSONS[i+1];
    root.innerHTML=`<header class="t-head"><h1>${esc(lesson.title)}</h1><button class="btn ghost" data-t="menu">← 단계 고르기</button></header><div class="t-result"><p class="big">${pass?'🎉 통과!':'💪 한 번 더 해 볼까?'}</p><p>정확도 <b>${r.accuracy}%</b> · 빠르기 <b>${r.speed}타</b> (1분에 치는 글쇠 수)</p><p class="t-sub">${pass?'천천히 정확하게 쳤어. 멋져!':`정확도 ${PASS}%가 넘으면 통과야. 빠르기보다 정확하게!`}</p><div class="menu"><button class="btn primary" data-lesson="${lesson.id}">다시 하기 (Enter)</button>${pass&&nextLesson?`<button class="btn" data-lesson="${nextLesson.id}">다음 단계: ${esc(nextLesson.title)}</button>`:''}</div></div>`;
    lesson=null;root.dataset.again=LESSONS[i].id;
  }
  function onKey(e){
    if(!open||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'){e.preventDefault();return lesson?menu():close();}
    if(!lesson){if(e.code==='Enter'&&root.dataset.again&&root.querySelector('.t-result')){e.preventDefault();begin(root.dataset.again);}return;}
    if(e.repeat||/^(Shift|Control|Alt|Meta|CapsLock|Tab)/.test(e.code)){if(e.code==='Tab')e.preventDefault();return;}
    e.preventDefault();
    const next=list[pos];if(!next)return;
    if(!startAt)startAt=performance.now();
    if(hit(next,e.code,e.shiftKey)){
      hits++;pos++;wrongKey='';missFlash='';
      if(pos>=list.length){index++;if(index>=items.length)return finish();return load();}
    }else{misses++;wrongKey=e.code;missFlash=' miss';}
    draw();
  }
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.t==='exit')close();else if(b.dataset.t==='menu')menu();else if(b.dataset.lesson)begin(b.dataset.lesson);
  };
  window.addEventListener('keydown',onKey,true);
  menu();
}
