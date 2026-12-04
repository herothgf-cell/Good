/** Phone-first child screens used once a guardian opens the new learning (plan 07): the star count in the top bar,
 * today's two jobs first, a one-line letter card, a two-column shop with the coupons inside it, and the
 * guardian's "today" card. Pure markup from the snapshot; every button uses actions the app already has. */
import type {View,Screen} from './ui.ts';
import {dayKey,rulesFor,unreadPraises,archivedPraises,isGachaEnabled,type State,type Reward} from '../supabase/functions/_shared/domain.ts';
import {learningLabFor,labChildFor,labChildLessons,labChildRunsOn,pendingLabRuns} from '../supabase/functions/_shared/learning-lab.ts';
import {LAB_CATALOG} from '../supabase/functions/_shared/learning-lab-content.ts';
import {getPhonicsUnit} from '../supabase/functions/_shared/phonics-curriculum.ts';
import {labToday,LAB_SUBJECT_NAMES} from './learning-lab.ts';
const e=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const DAY=86400000;
/** True when the child sees the new menu: a guardian opened at least one lab activity. */
export const isKid=(v:View):boolean=>v.snapshot.me.role==='child'&&labChildLessons(v.snapshot.state).length>0;

let seenBalance:{key:string;value:number}|null=null;
/** Star count that stays in the top bar on every child screen. It bumps once when the number goes up. */
export function starPill(v:View):string{
 const key=`${v.snapshot.familyId}/${v.snapshot.me.id}`,value=v.snapshot.state.balance;
 const up=seenBalance?.key===key&&value>seenBalance.value;seenBalance={key,value};
 return `<button type="button" class="star-pill${up?' star-pill-up':''}" data-nav="history" data-testid="star-pill" aria-label="내가 모은 별 ${value}개">✦ <b>${value}</b></button>`;
}
/** The seven Korean days of this week (Monday first) with whether the child finished anything on each. */
export function weekDays(state:State,now:string):{day:string;label:string;done:boolean;today:boolean}[]{
 const today=dayKey(now),start=new Date(`${today}T00:00:00Z`).getTime(),offset=(new Date(start).getUTCDay()+6)%7;
 const done=new Set((state.learningLab?.runs??[]).map(run=>run.day));
 return ['월','화','수','목','금','토','일'].map((label,i)=>{const day=new Date(start+(i-offset)*DAY).toISOString().slice(0,10);return {day,label,done:done.has(day),today:day===today};});
}
function week(state:State,now:string):string{
 const days=weekDays(state,now),count=days.filter(d=>d.done).length;
 return `<section class="kid-week" aria-label="이번 주에 배운 날 ${count}일"><span class="kid-week-title">이번 주</span><span class="kid-week-days">${days.map(d=>`<i class="${d.done?'done':''}${d.today?' today':''}"><small>${d.label}</small><b aria-hidden="true">${d.done?'✓':''}</b></i>`).join('')}</span></section>`;
}
/** Child home: Momo's one line, today's two big buttons, this week, then the letter, play and the rest. */
export function kidHome(v:View,game:string,weekly=''):string{
 const s=v.snapshot.state,now=new Date().toISOString(),jobs=labToday(v.snapshot,now),left=jobs.filter(j=>!j.done).length;
 const child=labChildFor(s),starLeft=child.starsPerSession>0&&labChildRunsOn(s,dayKey(now)).length<child.dailyLimit;
 const unread=unreadPraises(s),p=unread.at(-1),archived=archivedPraises(s).length;
 const line=!jobs.length?'오늘은 배우기에서 골라 보자!':left===jobs.length?`오늘은 ${['하나','두 가지','세 가지'][jobs.length-1]??'이것'}만 하자!`:left?'좋아, 하나 남았어!':'오늘 할 일 끝! 정말 멋져.';
 const today=`<section class="kid-today" aria-labelledby="today-title"><p class="kid-momo"><span aria-hidden="true">🤖</span><span id="today-title">${line}</span>${jobs.length?`<b class="today-count">${jobs.length-left} / ${jobs.length}</b>`:''}</p><div class="kid-jobs kid-jobs-${jobs.length}">${jobs.map(j=>`<button type="button" class="kid-job today-job kid-job-${j.subject}${j.done?' done':''}" data-action="start-lesson" data-id="${e(j.lessonId)}"><span class="kid-job-icon" aria-hidden="true">${j.done?'✓':e(j.icon)}</span><strong>${LAB_SUBJECT_NAMES[j.subject]} 한 번</strong><small>${e(j.title)}</small><span class="kid-job-go">${j.done?'한 번 더':`시작 ▶${starLeft?` · ✦${child.starsPerSession}`:''}`}</span></button>`).join('')}</div></section>`;
 const mail=p?`<button type="button" class="kid-line kid-mail has-new" data-action="open-letter" data-id="${e(p.id)}"><span aria-hidden="true">💌</span><span class="grow"><strong>${e(p.actorName)}의 칭찬 편지가 왔어요</strong><small>${unread.length>1?`새 편지 ${unread.length}통 · `:''}눌러서 읽어 봐요</small></span><b class="letter-stars">✦ +${p.stars}</b></button>${unread.length>1?'<button type="button" class="text-btn kid-more" data-nav="letters">새 편지 모두 보기 →</button>':''}`
  :`<button type="button" class="kid-line kid-mail" data-nav="letter-archive"><span aria-hidden="true">💌</span><span class="grow"><strong>칭찬 편지 보관함</strong><small>받은 편지 ${archived}통을 다시 볼 수 있어요</small></span><b aria-hidden="true">›</b></button>`;
 const goal=s.rewards.find(r=>r.id===s.goalRewardId&&r.active&&r.shop);
 const goalLine=goal?`<button type="button" class="kid-line" data-nav="shop"><span aria-hidden="true">${e(goal.icon)}</span><span class="grow"><strong>${e(goal.title)}</strong><small>${s.balance>=goal.cost?'별을 모두 모았어요!':`별 ${goal.cost-s.balance}개만 더 모으면 돼요`}</small></span><b aria-hidden="true">›</b></button>`:'';
 const rules=rulesFor(s).filter(r=>r.active).sort((a,b)=>Number(b.featured)-Number(a.featured)).slice(0,3);
 // Praise promises are information, not buttons: a plain list so nothing looks tappable.
 const promises=rules.length?`<section class="kid-promises" aria-labelledby="kid-promises-title"><div class="section-top"><h2 id="kid-promises-title">이렇게 하면 별을 받아요</h2><button type="button" class="text-btn" data-nav="earn">더 보기 →</button></div><ul>${rules.map(r=>`<li><span aria-hidden="true">${e(r.icon)}</span><span class="grow">${e(r.title)}</span><b>✦ ${r.stars}</b></li>`).join('')}</ul></section>`:'';
 return `<div class="kid-home">${today}${weekly||week(s,now)}${mail}${game}${goalLine}${promises}</div>`;
}
/** Shop and coupons share one tab in the child menu. */
export function kidShopTabs(v:View,active:Screen):string{
 const s=v.snapshot.state,ready=s.inventory.filter(c=>c.status==='available').length;
 const tab=(screen:Screen,label:string,count='')=>`<button type="button" data-nav="${screen}" class="${active===screen?'active':''}" ${active===screen?'aria-current="page"':''}>${label}${count}</button>`;
 return `<div class="kid-tabs" role="navigation" aria-label="상점 메뉴">${tab('shop','🎁 선물')}${isGachaEnabled(s)?tab('gacha','✦ 뽑기'):''}${tab('inventory','🎟 내 쿠폰',ready?` <b>${ready}</b>`:'')}</div>`;
}
function kidReward(r:Reward,v:View):string{
 const s=v.snapshot.state,sold=r.stock!==null&&r.stock<1,can=s.balance>=r.cost&&!sold,goal=r.id===s.goalRewardId;
 return `<article class="reward-card kid-reward${can?' can-buy':''}"><div class="kid-reward-art tone-${Math.max(0,s.rewards.indexOf(r))%6}"><span aria-hidden="true">${e(r.icon)}</span>${can?'<b class="kid-can">살 수 있어요</b>':''}<button type="button" class="goal-toggle ${goal?'active':''}" data-action="set-goal" data-id="${e(r.id)}" aria-label="${e(r.title)} 목표로 정하기" aria-pressed="${goal}">♡</button></div><h3>${e(r.title)}</h3><button type="button" class="kid-buy" data-action="buy" data-id="${e(r.id)}" ${!can||v.busy||v.pending?'disabled':''}><b>✦ ${r.cost}</b><span>${sold?'준비 중':can?'교환하기':`${r.cost-s.balance}개 더`}</span></button></article>`;
}
/** Two-column shop: picture, name and price. The exchange dialog shows the description before anything is spent. */
export function kidShop(v:View):string{
 const rewards=v.snapshot.state.rewards.filter(r=>r.active&&r.shop);
 return `${kidShopTabs(v,'shop')}<div class="page-heading kid-heading"><div><h1>선물 상점</h1><p>♡를 누르면 내 목표가 돼요.</p></div></div>${rewards.length?`<div class="kid-reward-grid">${rewards.map(r=>kidReward(r,v)).join('')}</div>`:'<div class="empty"><span>🎁</span><p>선물을 준비하고 있어요.</p></div>'}`;
}
/** Guardian home: what the child did today, where they are, and what is waiting. Shown once learning is open or used. */
export function guardianToday(v:View):string{
 const s=v.snapshot.state,lab=learningLabFor(s),child=labChildFor(s),runs=lab.runs??[];
 if(!child.enabled&&!runs.length)return '';
 const now=new Date().toISOString(),today=labChildRunsOn(s,dayKey(now)),waiting=pendingLabRuns(s).length,name=e(s.childName);
 const title=(id:string)=>LAB_CATALOG.find(l=>l.id===id)?.title??'학습';
 const byLesson=new Map<string,{count:number;review:number}>();
 for(const run of today){const row=byLesson.get(run.lessonId)??{count:0,review:0};row.count++;row.review+=run.review;byLesson.set(run.lessonId,row);}
 const did=[...byLesson].map(([id,row])=>`<li><span class="grow">${e(LAB_CATALOG.find(l=>l.id===id)?.icon??'📚')} ${e(title(id))} ${row.count}번</span>${row.review?`<small class="today-review">다시 연습 ${row.review}문제</small>`:'<small>끝까지 했어요</small>'}</li>`).join('');
 const unit=getPhonicsUnit(lab.settings.phonicsUnit??'01'),calc={'no-regroup':'받아올림·내림 없이','regroup':'받아올림·내림 포함','mixed':'섞어서'} as Record<string,string>;
 const open=labChildLessons(s),stage=[open.includes('english-phonics')&&unit?`파닉스 ${unit.number?unit.number+'단원 · ':''}${e(unit.title)}`:'',open.includes('math-calculation')?`덧셈 ${calc[lab.settings.addition]??''} · 뺄셈 ${calc[lab.settings.subtraction]??''}`:''].filter(Boolean);
 const days=weekDays(s,now);
 return `<section class="panel guardian-today" aria-labelledby="guardian-today-title"><div class="section-top"><h2 id="guardian-today-title">오늘 ${name}</h2><button type="button" class="button outline" data-nav="learning">학습 기록·설정</button></div>${today.length?`<ul class="guardian-today-list">${did}</ul>`:`<p class="guardian-today-empty">${child.enabled?'오늘은 아직 학습을 하지 않았어요.':'지금은 학습이 닫혀 있어요.'}</p>`}${stage.length?`<p class="guardian-today-stage"><b>지금 단계</b> ${stage.join(' / ')}</p>`:''}<div class="guardian-today-foot"><span class="kid-week-days" aria-label="이번 주에 배운 날 ${days.filter(d=>d.done).length}일">${days.map(d=>`<i class="${d.done?'done':''}${d.today?' today':''}"><small>${d.label}</small><b aria-hidden="true">${d.done?'✓':''}</b></i>`).join('')}</span>${waiting?`<span class="guardian-today-wait">확인할 별 ${waiting}건 ↓</span>`:'<span class="guardian-today-ok">확인할 별 없음</span>'}</div></section>`;
}
