import type {RealtimeView} from './learning-realtime.ts';
import {labEscape as e} from './learning-lab-visuals.ts';
import {TALK_SCENES,talkKo} from '../supabase/functions/_shared/english-bank.ts';
const button=(label:string,action:string,tone='secondary',disabled=false)=>`<button type="button" class="lab-button lab-${tone}" data-lab-action="${action}"${disabled?' disabled':''}>${label}</button>`;
const EMPTY='<p class="voice-log-empty">대화를 시작하면 주고받은 말이 여기에 차례로 남아요.</p>';
/** The talk so far: AI on the left, the speaker on the right. Provider text is always escaped. */
export function renderRealtimeLog(v:RealtimeView):string{
 const scene=TALK_SCENES.find(item=>item.id===v.scene);
 return v.messages.map(m=>{const ko=m.role==='assistant'&&m.text?(scene&&talkKo(scene,'ai',m.text))||m.ko||'':'';return `<article class="voice-line voice-line-${m.role}"><strong>${m.role==='assistant'?'AI 친구':'나'}</strong><p${m.role==='assistant'?' lang="en"':''}>${m.text?e(m.text):m.pending?'🎙 받아 적는 중…':'🎙 (말한 내용을 글로 받지 못했어요)'}</p>${ko?`<small class="voice-ko" lang="ko">${e(ko)}</small>`:''}</article>`;}).join('')||EMPTY;
}
export function renderRealtimePanel(v:RealtimeView):string{
 const titles={idle:'말로 만나는 영어 친구',checking:'연결 설정을 확인해요',ready:'대화할 준비가 됐어요',connecting:'AI 친구를 만나고 있어요',listening:'당신의 이야기를 듣고 있어요',thinking:'듣고, 생각하고 있어요',speaking:'AI 친구가 말하고 있어요','audio-blocked':'AI 소리를 켜 주세요',ended:'대화를 마쳤어요',error:'연결을 확인해 주세요'};
 const time=`${Math.floor(v.remainingSeconds/60)}:${String(v.remainingSeconds%60).padStart(2,'0')}`;
 return `<section class="voice-panel voice-${v.phase}" data-voice-layout="${v.phase}/${v.active}/${v.voice}/${v.scene}" aria-labelledby="voice-title"><div class="voice-topline"><span class="voice-label">REALTIME · 음성으로 주고받기</span><span class="voice-private">보호자 전용</span></div><h1 id="voice-title">실시간 음성 대화</h1><p class="voice-intro">한 번 시작하면 버튼 없이 말로 이어가요. 7살 첫 회화에 맞춰 짧고 천천히 말하고, AI가 한 말은 한글로도 보여요.</p><div class="voice-orb" aria-hidden="true"><div class="voice-waves">${Array.from({length:5},(_,i)=>`<i style="--wave:${i}"></i>`).join('')}</div></div><h2 class="voice-phase">${e(titles[v.phase])}</h2><p class="voice-message" role="status">${e(v.message)}</p><div class="voice-controls">${v.active?button('■ 대화 종료','realtime-stop','primary'):button(v.messages.length?'● 대화 이어서 시작':'● 대화 시작','realtime-start','primary',v.phase==='checking')}${v.phase==='audio-blocked'?button('🔊 소리 켜기','realtime-audio','secondary'):''}</div><div class="voice-metrics"><span>남은 시간 <strong data-voice-time>${time}</strong></span><span>AI 응답 <strong data-voice-count>${v.responses} / 40</strong></span></div><div class="voice-log" role="log" aria-live="polite" aria-label="주고받은 대화">${renderRealtimeLog(v)}</div><div class="voice-options voice-topics"><span>주제</span>${[{id:'any',icon:'🎲',title:'골고루'},...TALK_SCENES].map(item=>`<button type="button" class="lab-button lab-${v.scene===item.id?'selected':'quiet'}" data-lab-action="realtime-scene" data-value="${e(item.id)}"${v.active||v.phase==='checking'?' disabled':''}>${e(item.icon)} ${e(item.title.split(' · ')[0]!)}</button>`).join('')}</div><div class="voice-options"><span>목소리</span>${button('Marin','realtime-marin',v.voice==='marin'?'selected':'quiet',v.active||v.phase==='checking')}${button('Cedar','realtime-cedar',v.voice==='cedar'?'selected':'quiet',v.active||v.phase==='checking')}${button('연결 다시 확인','realtime-check','quiet',v.active||v.phase==='checking')}</div><p class="voice-footnote">실제 사람이 아닌 AI와 대화합니다. 성인 보호자의 목소리로만 테스트해 주세요.<br>AI가 말할 때는 마이크를 잠시 닫아요. 화면을 나가면 연결을 종료하고 대화 기록도 지워요.<br>최대 5분 · 하루 시작 6회 · API 사용 요금 발생 · 별 지급 없음</p></section>`;
}

/** Update captions/countdown in place, preserving audio, focus and the rest of the app. */
export function updateRealtimePanel(v:RealtimeView):boolean {
 const panel=document.querySelector<HTMLElement>('.voice-panel');if(!panel)return false;
 const layout=`${v.phase}/${v.active}/${v.voice}/${v.scene}`;
 if(panel.dataset.voiceLayout!==layout){
  const focus=document.activeElement instanceof HTMLElement&&panel.contains(document.activeElement)?document.activeElement.dataset.labAction:undefined;
  panel.outerHTML=renderRealtimePanel(v);
  const log=document.querySelector<HTMLElement>('.voice-panel .voice-log');if(log)log.scrollTop=log.scrollHeight;
  if(focus&&/^realtime-[a-z]+$/.test(focus))document.querySelector<HTMLButtonElement>(`.voice-panel [data-lab-action="${focus}"]:not(:disabled)`)?.focus({preventScroll:true});
 }else{
  const set=(selector:string,text:string)=>{const node=panel.querySelector(selector);if(node&&node.textContent!==text)node.textContent=text;};
  set('.voice-message',v.message);
  const log=panel.querySelector<HTMLElement>('.voice-log'),html=renderRealtimeLog(v);
  if(log&&log.dataset.voiceLog!==html){const pinned=log.scrollHeight-log.clientHeight-log.scrollTop<60;log.innerHTML=html;log.dataset.voiceLog=html;if(pinned)log.scrollTop=log.scrollHeight;}
  set('[data-voice-time]',`${Math.floor(v.remainingSeconds/60)}:${String(v.remainingSeconds%60).padStart(2,'0')}`);set('[data-voice-count]',`${v.responses} / 40`);
 }
 return true;
}
