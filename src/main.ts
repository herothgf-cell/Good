import {LearningReader} from './learning-reader.ts';
import {timeRequestForm} from './time-coupons.ts';
import {LearningController} from './learning.ts';
import {LearningLabController,labRole} from './learning-lab.ts';
import {EnglishController} from './english.ts';
import {talkOpen} from '../supabase/functions/_shared/english.ts';
import {KoreanSpeaker} from './learning-speech.ts';
import {isLearningPublished} from '../supabase/functions/_shared/learning.ts';
import {LearningCoach} from './learning-coach.ts';
import {LearningRealtime} from './learning-realtime.ts';
import {updateRealtimePanel} from './learning-realtime-ui.ts';
import {canonical} from '../supabase/functions/_shared/service.ts';
import {canVisit,ruleEditor,rulePraiseForm,letterDetail,preview} from './experience.ts';
import {grantStarsForm,grantRewardForm,renameMemberForm} from './guardian.ts';
import {DemoRepository,CloudRepository,NoFamilyError,DEMO_MEMBERS,DEMO_KEY,type Backend,type Snapshot,type FamilyAction} from './backend.ts';
import {AuthClient,ApiError,validateConfig,shouldRetainPending,type Config} from './auth.ts';
import {normalizeInviteCode} from './invite-code.ts';
import {drawQuote,poolFor,dayKey,praiseDateFor,rulesFor,rulesVersion,unreadPraises,isGachaEnabled,couponTime,durationFromTitle,type Action,type Reward,type Role,type EarnOutcome,type EarnRuleId} from '../supabase/functions/_shared/domain.ts';
import {renderApp,rewardForm,rewardIconPicker,cloudLogin,childJoinForm,onboarding,h,roleName,icons,names,formatProbability,type Screen} from './ui.ts';
import {downloadText,ledgerCSV} from './export.ts';
import {applySubnav} from './subnav.ts';
declare global {interface Window {PRAISE_CONFIG?:Config;PRAISE_STANDALONE?:boolean}}
const root=document.querySelector<HTMLDivElement>('#app')!;
const modal=document.querySelector<HTMLDialogElement>('#modal')!;
const iconModal=document.createElement('dialog');iconModal.id='icon-modal';iconModal.className='icon-dialog';iconModal.setAttribute('aria-labelledby','icon-picker-title');document.body.append(iconModal);
let iconForm:HTMLFormElement|null=null,iconTrigger:HTMLElement|null=null,dirtyBase='';
function formSignature(){const f=modal.querySelector<HTMLFormElement>('#reward-form,#rule-form');return f?JSON.stringify([...new FormData(f).entries()]):'';}
function edited(){return !!dirtyBase&&formSignature()!==dirtyBase;}
function closeIcons(){iconModal.close();iconForm=null;iconTrigger?.focus();}
iconModal.addEventListener('cancel',event=>{event.preventDefault();closeIcons();});
iconModal.addEventListener('click',event=>{if(event.target===iconModal){const r=iconModal.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeIcons();}});
function recentIcons():string[]{try{return JSON.parse(localStorage.getItem('praise-star.recent-icons')??'[]').filter((x:unknown)=>typeof x==='string').slice(0,12);}catch{return [];}}
window.addEventListener('beforeunload',event=>{if(edited()){event.preventDefault();event.returnValue='';}});

const toastElement=document.querySelector<HTMLDivElement>('#toast')!;
const config=window.PRAISE_CONFIG??{supabaseUrl:'',supabaseAnonKey:''};
let configured=false,configurationError='';
try{configured=validateConfig(config);}catch(error){configurationError=error instanceof Error?error.message:'연결 설정을 확인해 주세요.';}
let mode:'demo'|'cloud'='demo';
let backend:Backend;let auth:AuthClient|null=null;let snapshot:Snapshot|null=null;
let rewardQuery='',rewardStatus='all';
let screen:Screen='home';let inventoryFilter='all';let busy=false;let refreshing=false;let lastSync='';let syncError='';let toastTimer:ReturnType<typeof setTimeout>;
let priorFocus:HTMLElement|null=null;let confirmAction:FamilyAction|null=null;
interface Pending {mode:'demo'|'cloud';familyId:string;actorId:string;requestId:string;action:FamilyAction}
let pending:Pending|null=null;let inviteCode='';let inviteRole='';let latestInvite:{code:string;expiresAt:string;role:Role}|null=null;
const err=(error:unknown)=>error instanceof Error?error.message:'처리하지 못했어요. 다시 확인해 주세요.';
function toast(message:string){clearTimeout(toastTimer);toastElement.textContent=message;toastElement.classList.add('show');toastTimer=setTimeout(()=>toastElement.classList.remove('show'),4300);}
const learning=new LearningController({snapshot:()=>snapshot,perform:action=>doAction(action),render,toast});
let legacyLearning=false;
const coach=new LearningCoach({identity:()=>snapshot?{familyId:snapshot.familyId,actorId:snapshot.me.id,role:snapshot.me.role,mode}:null,render,request:async(body,signal)=>{if(!auth||mode!=='cloud')throw new Error('가족 공유 보호자 계정에서 AI 연결을 테스트해 주세요.');return auth.apiTransient('/functions/v1/learning-coach',body,signal);}});
const realtime=new LearningRealtime({identity:()=>snapshot?{familyId:snapshot.familyId,actorId:snapshot.me.id,role:snapshot.me.role,mode}:null,render:()=>{if(!updateRealtimePanel(realtime.view()))render();},request:async(body,signal)=>{if(!auth||mode!=='cloud')throw new Error('가족 공유 보호자 계정에서 음성을 테스트해 주세요.');return auth.apiTransient('/functions/v1/learning-realtime',body,signal);}});
const reader=new LearningReader({identity:()=>snapshot?{familyId:snapshot.familyId,actorId:snapshot.me.id,role:snapshot.me.role,mode}:null,render,request:async(body,signal)=>{if(!auth||mode!=='cloud')throw new Error('가족 공유 보호자 계정에서 AI 음성을 사용해 주세요.');return auth.apiTransient('/functions/v1/learning-coach',body,signal);}});
const learningLab=new LearningLabController({snapshot:()=>snapshot,perform:action=>{const retry=!!pending&&!!snapshot&&pending.mode===mode&&pending.familyId===snapshot.familyId&&pending.actorId===snapshot.me.id&&canonical(pending.action)===canonical(action);return retry?doAction(undefined,true):doAction(action);},render,toast,coach,realtime,reader,speaker:new KoreanSpeaker(),claim:(ruleId,key,label)=>claimStars(ruleId,key,label)});
// Stars for a finished activity. Any failure (rule off, server not redeployed yet, offline) simply means no stars.
async function claimStars(ruleId:EarnRuleId,key:string,label?:string):Promise<EarnOutcome|null>{
 if(!snapshot)return null;
 try{const done=await backend.perform({type:'earn/claim',ruleId,key,...(label?{label}:{})},crypto.randomUUID());snapshot=done.snapshot;return (done.result.earn??null) as EarnOutcome|null;}catch{return null;}
}
const english=new EnglishController({snapshot:()=>snapshot,mode:()=>mode,render,toast,reader,claim:claimStars,perform:(action,requestId)=>doAction(action,false,requestId),
 realtime});
realtime.childTalk=()=>!!snapshot&&talkOpen(snapshot.state);
learningLab.english=english;
function leaveLearning(){learning.leave();learningLab.leave();english.leave();coach.leave();realtime.leave();}
function labActive():boolean{return !!snapshot&&screen==='learning'&&(snapshot.me.role==='admin'?!legacyLearning:labRole(snapshot)==='child');}
function learningView():string{if(!snapshot)return '';if(snapshot.me.role==='admin'&&!legacyLearning)return learningLab.render(snapshot);
 if(snapshot.me.role==='child'&&labRole(snapshot)==='child'){if(english.active(snapshot))return english.render(snapshot);const lab=learningLab.render(snapshot);return lab+(learningLab.focused(snapshot)||!isLearningPublished(snapshot.state)?'':learning.render(snapshot));}return (snapshot.me.role==='admin'?'<button class="button outline" data-action="learning-v2">← 새 학습 테스트로 돌아가기</button>':'')+learning.render(snapshot);}
function dialogError(message:string){const el=modal.querySelector<HTMLDivElement>('.dialog-error');if(el)el.textContent=message;else toast(message);}
function render(){if(!snapshot)return;const oldPraise=document.querySelector<HTMLFormElement>('#praise-form');const praiseDraft=screen==='praise'&&oldPraise?.dataset.actorId===snapshot.me.id?new FormData(oldPraise):null;reconcileGachaVisibility();reconcileLearningVisibility();root.innerHTML=renderApp({snapshot,screen,mode,busy,pending:!!pending,syncError,lastSync,inventoryFilter,rewardQuery,rewardStatus,learningHtml:screen==='learning'?learningView():undefined,focus:screen==='learning'&&(learningLab.focused(snapshot)||english.focused(snapshot))});applySubnav(root);document.title=`${snapshot.state.childName}의 칭찬 별나라`;if(praiseDraft){const f=document.querySelector<HTMLFormElement>('#praise-form');for(const [name,value] of praiseDraft){const el=f?.elements.namedItem(name);if(el instanceof RadioNodeList)el.value=String(value);else if(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)el.value=String(value);}f?.querySelector('textarea')?.dispatchEvent(new Event('input',{bubbles:true}));}if(labActive())learningLab.afterRender();}
function reconcileLearningVisibility():boolean{
 if(!snapshot)return false;
 const changed=learning.reconcile(snapshot);
 const labChanged=learningLab.reconcile(snapshot);
 if(snapshot.me.role!=='admin')legacyLearning=false;
 if(screen==='learning'&&!canVisit(snapshot.me.role,'learning',snapshot.state)){leaveLearning();screen='home';return true;}
 return changed||labChanged;
}
function reconcileGachaVisibility():boolean{
 if(!snapshot||snapshot.me.role!=='child'||isGachaEnabled(snapshot.state))return false;
 let changed=false;
 if(screen==='gacha'){screen='home';changed=true;}
 if(confirmAction?.type==='spend/draw'){closeModal(true);changed=true;}
 return changed;
}
function usageVersionFrom(element:HTMLElement):{usageVersion?:number}{
 const value=element.dataset.usageVersion;
 return value===undefined?{}:{usageVersion:Number(value)};
}
function visibleCoupon(source:HTMLElement,id:string){
 const coupon=snapshot?.state.inventory.find(item=>item.id===id);
 if(!coupon)return null;
 const time=couponTime(coupon);
 if(time&&source.dataset.usageVersion!==String(time.usageVersion)){
  render();toast('쿠폰 상태가 바뀌었어요. 남은 시간을 다시 확인해 주세요.');return null;
 }
 return coupon;
}
function updateMinuteSummary(form:HTMLFormElement){
 const input=form.querySelector<HTMLInputElement>('[name="minutes"]');
 const summary=form.querySelector<HTMLElement>('[data-minute-summary]');
 if(!input||!summary)return;
 const minutes=Number(input.value),quantity=Number(form.querySelector<HTMLInputElement>('[name="quantity"]')?.value??1);
 if(!Number.isSafeInteger(minutes)||minutes<1||minutes>Number(input.max)||!Number.isSafeInteger(quantity)||quantity<1||quantity>20){summary.textContent='시간과 쿠폰 수량을 확인해 주세요.';return;}
 summary.textContent=form.id==='coupon-minutes-form'?`${minutes}분 사용 완료 후 ${Number(form.dataset.remainingMinutes)-minutes}분이 남아요.`:`${minutes}분 × ${quantity}장 · 총 ${minutes*quantity}분 지급`;
}
function updateRewardTimeFields(form:HTMLFormElement,inferTitle=false){
 const fields=form.querySelector<HTMLElement>('.time-reward-fields');
 const checkbox=form.querySelector<HTMLInputElement>('[name="timeCoupon"]');
 const input=form.querySelector<HTMLInputElement>('[name="durationMinutes"]');
 const label=form.querySelector<HTMLElement>('.time-duration-field');
 const hint=form.querySelector<HTMLElement>('[data-duration-hint]');
 if(!fields||!checkbox||!input||!label)return;
 if(inferTitle&&fields.dataset.durationManual!=='true'){
  const duration=durationFromTitle(form.querySelector<HTMLInputElement>('[name="title"]')?.value??'');
  checkbox.checked=duration!==null;if(duration!==null)input.value=String(duration);
 }
 label.hidden=!checkbox.checked;input.disabled=!checkbox.checked;
 if(hint)hint.textContent=checkbox.checked?'필요한 시간만 나눠 지급하고 사용할 수 있어요.':'한 번 사용하면 완료되는 쿠폰이에요. 시간형으로 바꾸려면 위 항목을 켜 주세요.';
}
function pendingKey(){return snapshot?`praise-star.pending.${mode}.${snapshot.familyId}.${snapshot.me.id}`:'';}
function readPending(){const key=pendingKey();const raw=key?localStorage.getItem(key):null;try{pending=raw?JSON.parse(raw):null;}catch{pending=null;}}
function savePending(value:Pending|null){const key=pendingKey();if(!key)throw new Error('가족 정보를 먼저 확인해 주세요.');if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key);pending=value;}
function openModal(content:string){priorFocus=document.activeElement as HTMLElement;modal.innerHTML=`<button class="dialog-close" aria-label="창 닫기" data-action="close-modal">×</button>${content}<div class="dialog-error" role="alert"></div>`;const title=modal.querySelector('h2');if(title){title.id='modal-title';modal.setAttribute('aria-labelledby','modal-title');}else{modal.setAttribute('aria-label','안내');}dirtyBase=formSignature();if(!modal.open)modal.showModal();const first=modal.querySelector<HTMLElement>('[autofocus]');if(first)setTimeout(()=>first.focus(),0);}
function closeModal(force=false):boolean{if(busy)return false;if(iconModal.open){closeIcons();return false;}if(!force&&edited()&&!window.confirm('저장하지 않은 변경 내용이 있어요. 닫을까요?'))return false;modal.close();dirtyBase='';confirmAction=null;if(priorFocus?.isConnected)priorFocus.focus();else root.querySelector<HTMLElement>('.brand,.mobile-brand')?.focus();return true;}
function disableControls(disabled:boolean){document.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLTextAreaElement|HTMLSelectElement>('#app button,#app input,#app textarea,#app select,#modal button,#modal input,#modal textarea,#modal select').forEach(el=>{if(disabled){el.dataset.originalDisabled=String(el.disabled);el.disabled=true;}else if(el.dataset.originalDisabled!==undefined){el.disabled=el.dataset.originalDisabled==='true';delete el.dataset.originalDisabled;}});}
function confirm(title:string,detail:string,action:FamilyAction,label='확인'){confirmAction=action;openModal(`<div class="dialog-heading"><span class="eyebrow">ONE LITTLE MOMENT</span><h2>${title}</h2></div>${detail}<div class="dialog-actions"><button class="button outline" data-action="close-modal">돌아가기</button><button class="button primary" data-action="confirm-action">${label}</button></div>`);}
async function doAction(action?:FamilyAction,retry=false,fixedId?:string):Promise<boolean>{
  if(busy||!snapshot)return false;
  if(pending&&!retry){toast('먼저 이전 요청의 결과를 확인해 주세요.');return false;}
  const operation:Pending=retry&&pending?pending:{mode,familyId:snapshot.familyId,actorId:snapshot.me.id,requestId:fixedId??(action?.type==='learning-lab/complete-preview'||action?.type==='learning-lab/complete-child'?action.runId:crypto.randomUUID()),action:action!};
  if(!operation.action)return false;
  try{savePending(operation);}catch(error){toast(`요청을 안전하게 저장하지 못했어요. ${err(error)}`);return false;}
  busy=true;disableControls(true);
  try {
    const result=await backend.perform(operation.action,operation.requestId);
    snapshot=result.snapshot;if(operation.action.type==='praise/give')document.querySelector<HTMLFormElement>('#praise-form')?.reset();savePending(null);syncError='';lastSync=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date());
    busy=false;disableControls(false);closeModal(true);render();
    if(result.result.coupon){const coupon=result.result.coupon,time=couponTime(coupon);openModal(`<div class="celebration"><div class="eyebrow">A GIFT FROM YOUR LITTLE STARS</div><div class="celebration-stars">✧ ✦ ✧</div><span class="dialog-emoji">${h(coupon.icon)}</span><h2>${h(coupon.title)}</h2><p>${h(coupon.description)}<br>${time?`받은 ${time.totalMinutes}분 · 필요한 만큼 나눠 쓸 수 있어요.<br>`:''}쿠폰을 보관함에 안전하게 넣어 두었어요.</p><button class="button primary full" data-action="go-inventory">${snapshot?.me.role==='child'?'내 보관함':h(snapshot?.state.childName)+' 보관함'}으로 가기 →</button></div>`);}else toast(result.result.message);
    return true;
  } catch(error) {
    if(!shouldRetainPending(error)){try{savePending(null);}catch{/* Retain request key if the browser cannot remove it. */}}
    busy=false;disableControls(false);render();
    const message=err(error);if(modal.open){dialogError(message);if(pending&&!modal.querySelector('[data-action="retry-pending"]'))modal.querySelector('.dialog-error')?.insertAdjacentHTML('afterend','<button class="button primary full space-top" data-action="retry-pending">같은 요청 결과 확인</button>');}else toast(message);
    return false;
  }
}
async function refresh(quiet=false){if(busy||refreshing)return;refreshing=true;
  try {
    const fresh=await backend.load();
    if(!snapshot||fresh.familyId!==snapshot.familyId||fresh.revision>=snapshot.revision){
      const changed=!snapshot||fresh.revision!==snapshot.revision||fresh.me.role!==snapshot.me.role;
      const gachaChanged=snapshot?.me.role==='child'&&isGachaEnabled(snapshot.state)!==isGachaEnabled(fresh.state);
      const arrival=snapshot&&snapshot.me.role==='child'?unreadPraises(fresh.state).filter(p=>!snapshot!.state.praises.some(old=>old.id===p.id)).length:0;
      snapshot=fresh;readPending();
      const closedGacha=reconcileGachaVisibility();
      const learningChanged=reconcileLearningVisibility();
      if(arrival)toast(`💌 새 칭찬 편지 ${arrival}개가 도착했어요!`);
      lastSync=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date());syncError='';
      if(changed||gachaChanged||closedGacha||learningChanged||!quiet){
        const typing=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName??'');
        if(gachaChanged||closedGacha||learningChanged||!quiet||(!typing&&!modal.open))render();
      }
    }
  }
  catch(error){syncError=mode==='cloud'?`가족 기록 갱신 실패: ${err(error)}`:err(error);if(!quiet)render();}
  finally{refreshing=false;}}
async function initialize(){leaveLearning();legacyLearning=false;root.innerHTML='<div class="loading"><span>✦</span>우리 가족의 별을 모으고 있어요.</div>';snapshot=null;pending=null;syncError='';
  try {
    if(mode==='cloud'){
      if(!configured){root.innerHTML=cloudLogin(false);return;}
      auth??=new AuthClient(config,localStorage);backend=new CloudRepository(auth);
      if(!auth.session()){root.innerHTML=cloudLogin(true,inviteCode);if(inviteRole==='child')switchLoginTab(true);return;}
      try{snapshot=await backend.load();}catch(error){if(error instanceof NoFamilyError){root.innerHTML=onboarding(!!auth.session()?.user.is_anonymous,inviteCode);return;}throw error;}
    }else{const actorId=localStorage.getItem('praise-star.demo-actor')??'child';const actor=DEMO_MEMBERS.find(m=>m.id===actorId)??DEMO_MEMBERS[0]!;backend=new DemoRepository(localStorage,actor);snapshot=await backend.load();}
    readPending();lastSync='';screen='home';render();
  }catch(error){root.innerHTML=`<div class="onboarding"><h1>기록을 불러오지 못했어요.</h1><div class="error-banner" role="alert">${h(err(error))}</div><p class="subtle space-top">기존 데이터는 자동으로 삭제하지 않았어요.</p><div class="button-row"><button class="button primary" data-action="reload-app">다시 불러오기</button>${mode==='cloud'?'<button class="button outline" data-action="logout">로그아웃 후 다시 연결</button>':'<button class="button outline" data-action="export-raw">체험 원본 백업</button><button class="button outline" data-action="reset-demo">체험판 초기화</button>'}</div></div>`;}
}
function switchLoginTab(child:boolean){const area=document.querySelector('#login-form-area');if(!area)return;document.querySelectorAll('.login-tabs>button').forEach((b,i)=>b.classList.toggle('active',child?i===1:i===0));area.innerHTML=child?childJoinForm(inviteCode):`<form id="login-form"><label>이메일<input type="email" name="email" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" minlength="6" required></label><button class="button primary full" type="submit">우리 가족으로 로그인</button><p class="small subtle">성인 계정은 먼저 Supabase 대시보드에서 생성해 주세요.</p></form>`;}
function setupHelp(){openModal(`<div class="dialog-heading"><span class="eyebrow">FAMILY CONNECTION</span><h2>가족 공유를 연결하려면</h2><p>체험판을 가족 공유로 가장하지 않아요. 실제 서버 연결이 필요해요.</p></div><div class="dialog-help"><p>① 무료 Supabase 프로젝트에 동봉한 데이터베이스 설정과 Edge Function을 적용해요.</p><p>② 보호자 이메일 계정을 만들고 아이용 익명 인증을 켜요.</p><p>③ 공개 URL과 <strong>공개 키</strong>로 웹앱을 배포해요. 서버 비밀 키는 입력하지 않아요.</p><p>④ 보호자로 로그인해 가족을 만들고, 초대 코드를 발급해요.</p><br><p>프로젝트의 <code>docs/technical/DEPLOYMENT.md</code>에 실행 명령과 화면별 설정이 있어요.</p></div><button class="button primary full space-top" data-action="${configured?'use-cloud':'close-modal'}">${configured?'가족 공유 로그인으로 이동':'체험 계속하기'}</button>`);}
async function adminOperation(run:()=>Promise<void>){if(busy)return;busy=true;disableControls(true);try{await run();}catch(error){if(modal.open)dialogError(err(error));else{const errorBox=document.querySelector('#auth-error');if(errorBox)errorBox.textContent=err(error);else toast(err(error));}}finally{busy=false;disableControls(false);}}
function navigate(next:Screen,filter?:string){if(busy||!snapshot)return;if(!canVisit(snapshot.me.role,next,snapshot.state)){toast(next==='gacha'?'지금은 뽑기를 이용할 수 없어요.':'이 화면은 보호자만 사용할 수 있어요.');return;}if(!closeModal())return;if(screen==='learning'&&next!=='learning'){leaveLearning();legacyLearning=false;}if(next==='inventory')inventoryFilter=filter??(snapshot.me.role==='admin'?'requested':'all');screen=next;render();window.scrollTo({top:0,behavior:'instant'});}
// A child device stays a child device: leaving it needs a guardian's own password,
// so the child cannot reach the guardian login screen alone.
function childDevice(){return mode==='cloud'&&(!!auth?.session()?.user.is_anonymous||snapshot?.me.role==='child');}
function childLogoutForm(){return `<form id="child-logout-form" autocomplete="off"><div class="dialog-heading"><span class="eyebrow">보호자 확인</span><h2>보호자만 로그아웃할 수 있어요</h2><p>아이 기기의 연결을 끊으려면 보호자 계정의 이메일과 비밀번호를 직접 입력해 주세요.</p></div><label>보호자 이메일<input type="email" name="guardianEmail" autocomplete="off" autocapitalize="off" required></label><label>보호자 비밀번호<input type="password" name="guardianSecret" autocomplete="new-password" minlength="6" required></label><button class="button primary full" type="submit">확인하고 로그아웃</button><button class="button outline full space-top" type="button" data-action="close-modal">계속 사용하기</button></form>`;}
function openRolePicker(){openModal(`<div class="dialog-heading"><span class="eyebrow">DEMO ROLE SWITCH</span><h2>누구의 화면으로 볼까요?</h2><p>체험용 역할 전환이에요. 실제 공유 모드에서는 로그인 권한으로 구분해요.</p></div><div class="role-picker">${(snapshot?.members??DEMO_MEMBERS).map(m=>`<button class="role-button" data-demo-role="${h(m.id)}"><span>${m.role==='child'?'🌟':m.id==='grandma'?'👵':m.id==='dad'?'🧑':'👩'}</span><span><strong>${h(m.name)}</strong><small>${roleName(m.role)}</small></span></button>`).join('')}</div>`);}
function extractInvite(){try{if(location.hash.startsWith('#join=')){const q=new URLSearchParams(location.hash.slice(1));const code=normalizeInviteCode(q.get('join')??'');if(code){inviteCode=code;inviteRole=q.get('role')??'';sessionStorage.setItem('praise-star.invite',JSON.stringify({code,role:inviteRole}));}history.replaceState(null,'',location.pathname+location.search);}else{const saved=JSON.parse(sessionStorage.getItem('praise-star.invite')??'null');if(saved){inviteCode=saved.code;inviteRole=saved.role;}}}catch{/* A private browser may not allow session persistence. */}}
async function handleClick(event:MouseEvent){const source=(event.target as Element).closest<HTMLElement>('[data-en-action],[data-lab-action],[data-learning-action],[data-nav],[data-action],[data-demo-role],[data-filter],[data-template]');if(!source||busy)return;
 if(source.dataset.enAction){if(labActive())await english.handleClick(source);return;}
 if(source.dataset.labAction){if(labActive())await learningLab.handleClick(source);return;}
 if(source.dataset.learningAction){if(screen==='learning'&&snapshot&&canVisit(snapshot.me.role,'learning',snapshot.state))await learning.handleClick(source);return;}
 if(source.dataset.nav){navigate(source.dataset.nav as Screen,source.dataset.inventoryStatus);return;}
 if(source.dataset.filter){inventoryFilter=source.dataset.filter;render();return;}
 if(source.dataset.demoRole){if(mode!=='demo')return;localStorage.setItem('praise-star.demo-actor',source.dataset.demoRole);closeModal();await initialize();return;}
 if(source.dataset.template){const area=document.querySelector<HTMLTextAreaElement>('#praise-reason');if(area){area.value=source.dataset.template;area.dispatchEvent(new Event('input',{bubbles:true}));area.focus();}return;}
 const action=source.dataset.action,id=source.dataset.id;
 switch(action){
  case 'learning-legacy':if(snapshot?.me.role==='admin'){leaveLearning();legacyLearning=true;render();}break;
  case 'learning-v2':if(snapshot?.me.role==='admin'){leaveLearning();legacyLearning=false;render();}break;
  case 'open-letter':{const p=snapshot?.state.praises.find(p=>p.id===id);if(p&&snapshot)openModal(letterDetail(p,snapshot.me.role==='child',snapshot.state.readPraiseIds?.includes(p.id)??false));break;}
  case 'read-letter':if(id&&snapshot?.me.role==='child')await doAction({type:'letters/read',ids:[id]});break;
  case 'edit-rule':if(snapshot?.me.role==='admin')openModal(ruleEditor(rulesFor(snapshot.state).find(r=>r.id===id)));break;
  case 'give-rule':{if(!snapshot||snapshot.me.role==='child')return;const r=rulesFor(snapshot.state).find(r=>r.id===id&&r.active);if(r)openModal(rulePraiseForm(r));break;}
  case 'praise-date-today':case 'praise-date-yesterday':{const input=source.closest('form')?.querySelector<HTMLInputElement>('[name="praiseDate"]');if(input){input.value=dayKey(new Date(Date.now()-(action==='praise-date-yesterday'?86400000:0)).toISOString());input.dispatchEvent(new Event('input',{bubbles:true}));}break;}
  case 'move-rule-up':case 'move-rule-down':{
   if(snapshot?.me.role!=='admin'||!id)break;
   const version=Number(source.dataset.listVersion);
   if(version!==rulesVersion(snapshot.state)){render();toast('행동 목록이 바뀌었어요. 최신 순서에서 다시 선택해 주세요.');break;}
   const order=rulesFor(snapshot.state).map(r=>r.id),from=order.indexOf(id),to=from+(action==='move-rule-up'?-1:1);
   if(from<0||to<0||to>=order.length)break;
   [order[from],order[to]]=[order[to]!,order[from]!];
   if(await doAction({type:'rule/reorder',ruleIds:order,version}))document.querySelector<HTMLElement>(`[data-rule-id="${CSS.escape(id)}"] [data-action="edit-rule"]`)?.focus();break;
  }
  case 'delete-rule':{
   if(snapshot?.me.role!=='admin'||!id)break;const r=rulesFor(snapshot.state).find(r=>r.id===id);if(!r)break;
   confirm('행동을 삭제할까요?',`<p class="dialog-help"><strong>${h(r.title)}</strong>를 행동 목록에서 없애요.<br>이미 보낸 칭찬 편지와 지급한 별은 삭제되지 않아요.</p>`,{type:'rule/delete',ruleId:id,version:Number(source.dataset.ruleVersion),listVersion:Number(source.dataset.listVersion)},'행동 삭제');break;
  }
  case 'preview-child':if(snapshot?.me.role==='admin')openModal(preview(snapshot.state));break;
  case 'toggle-gacha':if(snapshot?.me.role==='admin'){await doAction({type:'gacha/set-enabled',enabled:source.dataset.enabled==='true'});document.querySelector<HTMLElement>('[data-action="toggle-gacha"]')?.focus();}break;
  case 'start-lesson':if(snapshot&&id&&labRole(snapshot)==='child'){navigate('learning');if(screen==='learning'){if(id==='english-phonics')await english.open('start');else if(id==='english-conversation')await english.open('talk');else await learningLab.open(id);}}break;
  case 'lab-confirm':case 'lab-dismiss':if(snapshot?.me.role==='admin'&&id)await doAction({type:'learning-lab/confirm-child',runId:id,give:action==='lab-confirm'});break;
  case 'earn-confirm':case 'earn-dismiss':if(snapshot?.me.role==='admin'&&id){const note=action==='earn-confirm'?source.closest('article')?.querySelector<HTMLInputElement>('[name="earnNote"]')?.value.trim():'';await doAction({type:action==='earn-confirm'?'earn/confirm':'earn/dismiss',awardId:id,...(note?{note}:{})});}break;
  case 'simulate-draw':{if(snapshot?.me.role!=='admin')return;const pool=poolFor(snapshot.state);if(!pool.length){toast('뽑기 가능한 보상과 재고를 확인해 주세요.');break;}let ticket=crypto.getRandomValues(new Uint32Array(1))[0]!/4294967296*pool.reduce((n,i)=>n+i.weight,0);let selected=pool[pool.length-1]!.reward;for(const item of pool){if(ticket<item.weight){selected=item.reward;break;}ticket-=item.weight;}openModal(`<div class="preview-label">시험 결과 · 실제 지급 아님</div><div class="celebration"><span class="dialog-emoji">${h(selected.icon)}</span><h2>${h(selected.title)}</h2><p>별·재고·쿠폰·뽑기 횟수는 바뀌지 않았어요.</p></div><button class="button primary full" data-action="close-modal">확인</button>`);break;}
  case 'reverse-grant':case 'revoke-coupon':if(snapshot?.me.role==='admin'&&id){const title=action==='reverse-grant'?'별 지급 오류 정정':'미사용 선물 지급 취소';openModal(`<form id="correction-form" data-kind="${action==='reverse-grant'?'stars/reverse':'coupon/revoke'}" data-id="${h(id)}"${source.dataset.usageVersion!==undefined?` data-usage-version="${h(source.dataset.usageVersion)}"`:''}><div class="dialog-heading"><h2>${title}</h2><p>원래 기록을 지우지 않고 정정 이력을 남겨요. 벌점용 회수가 아니에요.</p></div><label>정정 사유<textarea name="reason" maxlength="180" required rows="3" autofocus></textarea></label><button class="button primary full" type="submit">정정 내용 확인</button></form>`);}break;
  case 'grant-stars':if(snapshot?.me.role==='admin')openModal(grantStarsForm(snapshot.state.childName));break;
  case 'grant-reward':if(snapshot?.me.role==='admin'){const r=snapshot.state.rewards.find(r=>r.id===id);if(r&&r.active&&(r.stock===null||r.stock>0))openModal(grantRewardForm(r,snapshot.state.childName));}break;
  case 'rename-member':if(snapshot?.me.role==='admin'){const m=snapshot.members.find(m=>m.id===id);if(m)openModal(renameMemberForm(m));}break;
  case 'set-coupon-minutes':{const form=source.closest('form');const input=form?.querySelector<HTMLInputElement>('[name="minutes"]');if(form&&input){input.value=source.dataset.minutes??'';updateMinuteSummary(form);input.focus();}break;}
  case 'close-modal':closeModal();break;
  case 'switch-role':if(mode==='demo')openRolePicker();break;
  case 'account-info':if(snapshot)openModal(`<div class="dialog-heading"><h2>${h(snapshot.me.name)}의 계정</h2><p>현재 권한은 ${roleName(snapshot.me.role)}예요. ${childDevice()?'로그아웃은 보호자 확인이 필요해요.':'공유 기기에서는 사용 후 로그아웃해 주세요.'}</p></div><button class="button outline full" data-action="logout">이 기기 로그아웃</button>`);break;
  case 'more-menu':if(snapshot){const list:Screen[]=snapshot.me.role==='admin'?['praise','manage','family','history']:snapshot.me.role==='giver'?['praise','family','history']:['family','history'];openModal(`<div class="dialog-heading"><h2>함께하는 가족</h2></div><div class="role-picker">${list.map(t=>`<button class="role-button" data-nav="${t}"><span>${icons[t]}</span><strong>${names[t]}</strong></button>`).join('')}</div>${mode==='demo'?'<button class="button outline full space-top" data-action="switch-role">체험 역할 바꾸기</button>':''}`);}break;
  case 'set-goal':if(id)await doAction({type:'goal/set',rewardId:id});break;
  case 'buy':{if(snapshot?.me.role!=='child'){toast('실제 교환은 아이 화면에서만 할 수 있어요.');return;}const r=snapshot?.state.rewards.find(r=>r.id===id);if(!r||!snapshot)return;confirm('이 선물로 교환할까요?',`<div class="confirm-card"><span class="dialog-emoji">${h(r.icon)}</span><h3>${h(r.title)}</h3><p>${h(r.description)}</p><div class="confirm-amount">✦ ${snapshot.state.balance}<small>→</small>${snapshot.state.balance-r.cost}<small>개</small></div></div><p class="dialog-help">별 ${r.cost}개를 사용하고 쿠폰을 받아요. 실제 사용할 때 보호자의 승인이 필요해요.</p>`,{type:'spend/shop',rewardId:r.id,version:r.version},`별 ${r.cost}개로 교환`);break;}
  case 'draw':{if(!snapshot||snapshot.me.role!=='child')return;if(!isGachaEnabled(snapshot.state)){render();return;}const s=snapshot.state;const pool=poolFor(s);confirm('반짝 선물 상자를 열까요?',`<div class="confirm-card"><span class="dialog-emoji">🎁</span><h3>별 ${s.box.cost}개로 선물 하나</h3><p>확률을 한 번 더 확인해 주세요.</p></div><div class="odds-list">${pool.map(i=>`<div class="odds-row"><span class="odds-icon">${h(i.reward.icon)}</span><div class="grow"><strong>${h(i.reward.title)}</strong></div><b>${formatProbability(i.probability)}%</b></div>`).join('')}</div><p class="dialog-help space-top">확정 상점에서 원하는 선물을 고를 수도 있어요. 결과는 화면을 닫아도 보관함에 남아요.</p>`,{type:'spend/draw',quote:drawQuote(s)},'이 확률로 한 번 열기');break;}
  case 'confirm-action':if(confirmAction)await doAction(confirmAction);break;
  case 'retry-pending':await doAction(undefined,true);break;
  case 'go-inventory':navigate('inventory','all');break;
  case 'coupon/request':{if(!id||snapshot?.me.role!=='child')break;const coupon=visibleCoupon(source,id);if(!coupon)break;if(couponTime(coupon))openModal(timeRequestForm(coupon));else await doAction({type:'coupon/request',id});break;}
  case 'use-coupon-direct':{if(!id||snapshot?.me.role!=='admin')break;const coupon=visibleCoupon(source,id);if(!coupon)break;if(couponTime(coupon))openModal(timeRequestForm(coupon,true));else confirm('이 쿠폰을 사용 완료할까요?',`<div class="confirm-card"><h3>${h(coupon.icon)} ${h(coupon.title)}</h3><p>아이의 사용 요청 없이 바로 처리해요.</p></div><p class="dialog-help">사용 완료한 쿠폰은 되돌릴 수 없어요.</p>`,{type:'coupon/use-direct',id},'네, 사용 완료');break;}
  case 'coupon/cancel':case 'coupon/approve':if(id)await doAction({type:action,id,...usageVersionFrom(source)});break;
  case 'reject-coupon':if(id)openModal(`<div class="dialog-heading"><h2>다음에 사용할 수 있도록</h2><p>쿠폰은 사라지지 않고 다시 요청할 수 있어요.</p></div><form id="reject-form" data-id="${h(id)}"${source.dataset.usageVersion!==undefined?` data-usage-version="${h(source.dataset.usageVersion)}"`:''}><label>아이에게 남길 안내<textarea name="note" maxlength="180" rows="3" required autofocus>이번 주말에 함께 사용해요.</textarea></label><button class="button primary full" type="submit">쿠폰을 보관함으로 돌려주기</button></form>`);break;
  case 'complete-coupon':{if(!id||snapshot?.me.role!=='admin')break;const coupon=visibleCoupon(source,id);if(!coupon)break;const time=couponTime(coupon);if(time&&time.requestedMinutes!==null)confirm(`${time.requestedMinutes}분 사용을 마쳤나요?`,`<div class="confirm-card"><h3>${h(coupon.title)}</h3><p>승인한 ${time.requestedMinutes}분만 차감해요.</p><p>남은 ${time.remainingMinutes}분 → ${time.remainingMinutes-time.requestedMinutes}분</p></div><p class="dialog-help">실제로 이용한 뒤 사용 완료를 눌러 주세요. 남은 시간은 다음에 다시 쓸 수 있어요.</p>`,{type:'coupon/use',id,...usageVersionFrom(source)},`${time.requestedMinutes}분 사용 완료`);else confirm('선물을 전달했나요?','<p class="dialog-help">실제로 선물을 주거나 함께 활동을 마친 뒤 사용 완료로 표시해 주세요.</p>',{type:'coupon/use',id},'네, 사용 완료');break;}
  case 'open-icon-picker':{iconForm=modal.querySelector<HTMLFormElement>('#reward-form,#rule-form');if(!iconForm)return;iconTrigger=source;const selected=iconForm.querySelector<HTMLInputElement>('[name="icon"]')?.value??'🎁';iconModal.innerHTML=rewardIconPicker(selected,'전체',recentIcons());iconModal.showModal();iconModal.querySelector<HTMLButtonElement>('.reward-icon-choice.selected,.reward-icon-choice')?.focus();break;}
  case 'icon-category':{if(!iconModal.open||!iconForm)return;const category=source.dataset.iconCategory??'전체';const selected=iconForm.querySelector<HTMLInputElement>('[name="icon"]')?.value??'🎁';iconModal.innerHTML=rewardIconPicker(selected,category,recentIcons());iconModal.querySelector<HTMLButtonElement>(`[data-icon-category="${category}"]`)?.focus();break;}
  case 'select-reward-icon':{const hidden=iconForm?.querySelector<HTMLInputElement>('[name="icon"]');if(hidden&&source.dataset.icon){hidden.value=source.dataset.icon;const symbol=iconForm?.querySelector('.selected-reward-icon');if(symbol)symbol.textContent=source.dataset.icon;try{localStorage.setItem('praise-star.recent-icons',JSON.stringify([source.dataset.icon,...recentIcons().filter(x=>x!==source.dataset.icon)].slice(0,12)));}catch{}}closeIcons();break;}
  case 'back-to-reward-form':closeIcons();break;
  case 'edit-reward':{const reward=snapshot?.state.rewards.find(r=>r.id===id);openModal(rewardForm(reward));break;}
  case 'toggle-reward':{const reward=snapshot?.state.rewards.find(r=>r.id===id);if(reward)await doAction({type:'reward/save',reward:{...reward,active:!reward.active}});break;}
  case 'reverse-praise':if(id)openModal(`<div class="dialog-heading"><h2>입력 오류만 정정해요</h2><p>벌점이나 행동에 대한 벌칙으로 사용하지 않아요. 원래 기록과 정정 사유는 남겨 둬요.</p></div><form id="reverse-form" data-id="${h(id)}"><label>정정 사유<textarea name="reason" maxlength="180" rows="3" placeholder="예: 같은 칭찬을 실수로 두 번 입력했어요" required autofocus></textarea></label><button class="button primary full" type="submit">오류 정정 기록하기</button></form>`);break;
  case 'invite-child':if(mode==='demo'){setupHelp();}else openModal('<div class="dialog-heading"><h2>연준이 기기 추가</h2><p>기존 연준이 프로필에 새 기기를 연결합니다.</p></div><form id="invite-form"><input type="hidden" name="role" value="child"><button class="button primary full" type="submit">일회용 코드 발급</button></form>');break;
  case 'invite':if(mode==='demo'){setupHelp();}else openModal(`<div class="dialog-heading"><h2>우리 가족에게 초대 보내기</h2><p>한 번만 사용할 수 있고 48시간 뒤 만료돼요. 가족에게만 전달해 주세요.</p></div><form id="invite-form"><label>초대할 가족의 역할<select name="role"><option value="giver">칭찬 가족 — 칭찬 지급과 기록 보기</option><option value="admin">보호자 — 보상 편집과 사용 승인도 가능</option><option value="child">연준이 기기 — 기존 연준이 프로필 공유</option></select></label><button class="button primary full" type="submit">일회용 초대 만들기</button></form>`);break;
  case 'copy-invite':if(latestInvite){try{await navigator.clipboard.writeText(latestInvite.code);toast('초대 코드를 복사했어요.');}catch{toast('자동 복사를 사용할 수 없어요. 표시된 코드를 선택해서 복사해 주세요.');}}break;
  case 'copy-invite-link':if(latestInvite){const link=`${location.origin}${location.pathname}#join=${latestInvite.code}&role=${latestInvite.role}`;try{await navigator.clipboard.writeText(link);toast('초대 링크를 복사했어요.');}catch{dialogError('자동 복사가 허용되지 않아요. 표시된 초대 코드를 직접 복사해 주세요.');}}break;
  case 'remove-member':if(id&&snapshot){const member=snapshot.members.find(m=>m.id===id);openModal(`<div class="dialog-heading"><h2>이 가족의 연결을 해제할까요?</h2><p>${h(member?.name)}은(는) 더 이상 가족 기록에 접근하지 못해요. 이전 칭찬 기록은 유지돼요.</p></div><div class="dialog-actions"><button class="button outline" data-action="close-modal">취소</button><button class="button primary" data-action="confirm-remove" data-id="${h(id)}">연결 해제</button></div>`);}break;
  case 'confirm-remove':if(id&&backend instanceof CloudRepository)await adminOperation(async()=>{snapshot=await (backend as CloudRepository).removeMember(id);busy=false;closeModal();render();toast('가족 연결을 해제했어요.');});break;
  case 'revoke-invites':openModal('<div class="dialog-heading"><h2>미사용 초대를 모두 취소할까요?</h2><p>이미 참여한 가족은 영향을 받지 않아요.</p></div><div class="dialog-actions"><button class="button outline" data-action="close-modal">돌아가기</button><button class="button primary" data-action="confirm-revoke">초대 취소</button></div>');break;
  case 'confirm-revoke':if(backend instanceof CloudRepository)await adminOperation(async()=>{await (backend as CloudRepository).revokeInvites();busy=false;closeModal();toast('미사용 초대를 취소했어요.');});break;
  case 'refresh':await refresh();toast(syncError||'가족 기록을 새로 확인했어요.');break;
  case 'connect-cloud':setupHelp();break;
  case 'use-cloud':mode='cloud';localStorage.setItem('praise-star.mode',mode);closeModal();await initialize();break;
  case 'use-demo':mode='demo';localStorage.setItem('praise-star.mode',mode);closeModal();await initialize();break;
  case 'adult-login-tab':switchLoginTab(false);break;
  case 'child-login-tab':switchLoginTab(true);break;
  case 'logout':if(childDevice()){openModal(childLogoutForm());break;}await auth?.logout();closeModal();snapshot=null;await initialize();break;
  case 'reload-app':await initialize();break;
  case 'export-json':if(snapshot){const value={app:'praise-star',version:'0.1.0',exportedAt:new Date().toISOString(),mode,state:snapshot.state,members:snapshot.members.map(m=>({name:m.name,role:m.role}))};downloadText(`칭찬별나라_백업_${dayKey(new Date().toISOString())}.json`,JSON.stringify(value,null,2),'application/json;charset=utf-8');toast('기록을 저장했어요. 가족 정보가 포함되니 안전하게 보관해 주세요.');}break;
  case 'export-csv':if(snapshot){downloadText(`칭찬별나라_별기록_${dayKey(new Date().toISOString())}.csv`,ledgerCSV(snapshot.state),'text/csv;charset=utf-8');toast('별 거래 기록을 CSV로 저장했어요.');}break;
  case 'export-raw':downloadText('칭찬별나라_체험원본.json',localStorage.getItem(DEMO_KEY)??'{}','application/json');break;
  case 'reset-demo':if(mode==='demo')openModal('<div class="dialog-heading"><h2>체험 기록을 초기화할까요?</h2><p>이 브라우저의 체험 기록만 지워지고 예시 데이터로 돌아가요. 필요한 기록은 먼저 내보내 주세요.</p></div><div class="dialog-actions"><button class="button outline" data-action="close-modal">취소</button><button class="button primary" data-action="confirm-reset-demo">초기화</button></div>');break;
  case 'confirm-reset-demo':if(mode==='demo'){if(snapshot)localStorage.removeItem(pendingKey());localStorage.removeItem(DEMO_KEY);closeModal();await initialize();toast('체험 예시 데이터로 돌아왔어요.');}break;
 }
}
document.addEventListener('click',event=>{handleClick(event).catch(error=>toast(err(error)));});
document.addEventListener('submit',event=>{const form=event.target as HTMLFormElement;if(!(form instanceof HTMLFormElement))return;event.preventDefault();if(busy)return;
 if(form.dataset.enForm){if(labActive())void english.handleSubmit(form).catch(error=>toast(err(error)));return;}
 if(form.dataset.labForm){if(labActive())void learningLab.handleSubmit(form).catch(error=>toast(err(error)));return;}
 if(form.dataset.learningForm){if(screen==='learning'&&snapshot&&canVisit(snapshot.me.role,'learning',snapshot.state))void learning.handleSubmit(form).catch(error=>toast(err(error)));return;}
 const data=new FormData(form);const value=(key:string)=>String(data.get(key)??'');const number=(key:string)=>Number(value(key));
 (async()=>{switch(form.id){
  case 'rule-praise-form':await doAction({type:'praise/rule',ruleId:form.dataset.id!,version:Number(form.dataset.version),praiseDate:value('praiseDate')});break;
  case 'rule-form':{const rule={id:form.dataset.id||crypto.randomUUID(),title:value('title'),description:value('description'),icon:value('icon'),stars:number('stars'),dailyLimit:number('dailyLimit'),active:data.has('active'),featured:data.has('featured'),...(form.dataset.id?{version:Number(form.dataset.version)}:{})};await doAction({type:'rule/save',rule});break;}
  case 'correction-form':{const kind=form.dataset.kind;if(kind==='stars/reverse'||kind==='coupon/revoke')confirm('정정 내용을 기록할까요?',`<p class="dialog-help">${h(value('reason'))}</p>`,{type:kind,id:form.dataset.id!,reason:value('reason'),...usageVersionFrom(form)},'정정 기록');break;}
  case 'grant-stars-form':{const stars=number('stars'),reason=value('reason').trim();confirm('별을 직접 지급할까요?',`<div class="confirm-card"><h3>✦ +${h(stars)}개</h3><p>${h(reason)}</p><p>지급 후 ${(snapshot?.state.balance??0)+stars}개</p></div>`,{type:'stars/grant',stars,reason},'별 지급');break;}
  case 'grant-reward-form':{
   const r=snapshot?.state.rewards.find(r=>r.id===form.dataset.id);if(!r)break;
   const reason=value('reason').trim(),quantity=number('quantity'),input=form.querySelector<HTMLInputElement>('[name="minutes"]'),minutes=input?number('minutes'):undefined;
   if(!Number.isSafeInteger(quantity)||quantity<1||quantity>20||(r.stock!==null&&quantity>r.stock)){dialogError('지급 개수 또는 남은 재고를 확인해 주세요.');break;}
   if(minutes!==undefined&&(!Number.isSafeInteger(minutes)||minutes<1||minutes>Number(input!.max))){dialogError(`지급할 시간은 1~${input!.max}분 사이의 정수로 입력해 주세요.`);break;}
   confirm('이 선물을 직접 지급할까요?',`<div class="confirm-card"><h3>${h(r.icon)} ${h(r.title)}</h3><p>${minutes===undefined?`쿠폰 ${quantity}장`:`한 장당 ${minutes}분 × ${quantity}장 · 총 ${minutes*quantity}분`} · 별 차감 없음</p><p>${h(reason)}</p></div>`,{type:'reward/grant',rewardId:r.id,version:Number(form.dataset.version),reason,quantity,...(minutes===undefined?{}:{minutes})},'선물 지급');break;
  }
  case 'coupon-minutes-form':{
   const minutes=number('minutes'),remaining=Number(form.dataset.remainingMinutes);
   if(!Number.isSafeInteger(minutes)||minutes<1||minutes>remaining){dialogError(`사용할 시간은 1~${remaining}분 사이의 정수로 입력해 주세요.`);break;}
   await doAction({type:form.dataset.direct?'coupon/use-direct':'coupon/request',id:form.dataset.id!,minutes,...usageVersionFrom(form)});break;
  }
  case 'rename-member-form':await doAction({type:'member/rename',userId:form.dataset.id!,expectedName:form.dataset.expectedName!,displayName:value('displayName')});break;
  case 'praise-form':{const action:Action={type:'praise/give',stars:number('stars'),category:value('category'),reason:value('reason'),praiseDate:value('praiseDate')};const duplicate=snapshot?.state.praises.some(p=>!p.reversed&&p.actorId===snapshot?.me.id&&p.reason===action.reason.trim()&&praiseDateFor(p)===action.praiseDate);if(duplicate)confirm('선택한 날짜에 같은 칭찬을 이미 남겼어요','<p class="dialog-help">다른 행동에 대한 추가 칭찬인지 확인해 주세요. 실수라면 돌아가서 수정할 수 있어요.</p>',action,'추가 칭찬이 맞아요');else await doAction(action);break;}
  case 'reward-form':{const reward:Omit<Reward,'version'>&{version?:number}={id:form.dataset.id||crypto.randomUUID(),title:value('title'),description:value('description'),icon:value('icon'),cost:number('cost'),stock:data.has('unlimited')?null:number('stock'),active:data.has('active'),shop:data.has('shop'),gacha:data.has('gacha'),durationMinutes:data.has('timeCoupon')?number('durationMinutes'):null};if(form.dataset.id)reward.version=Number(form.dataset.version);await doAction({type:'reward/save',reward});break;}
  case 'box-form':{const items=[...data.entries()].filter(([key,val])=>key.startsWith('weight-')&&Number(val)>0).map(([key,val])=>({rewardId:key.slice(7),weight:Number(val)}));await doAction({type:'box/save',box:{title:value('title'),cost:number('cost'),dailyLimit:number('dailyLimit'),items}});break;}
  case 'earn-form':await doAction({type:'earn/save-settings',settings:{gameMenu:data.has('gameMenu'),chapterStars:number('chapterStars'),gameMode:value('gameMode') as 'instant'|'confirm',learningMode:value('learningMode') as 'instant'|'confirm',dailyCap:number('dailyCap')},version:Number(form.dataset.version)});break;
  case 'earn-rules-form':{const rules:Record<string,{on:boolean;stars:number}>={};for(const [key,val] of data.entries())if(key.startsWith('stars-'))rules[key.slice(6)]={on:data.has('on-'+key.slice(6)),stars:Number(val)};await doAction({type:'earn/save-rules',rules,version:Number(form.dataset.version)});break;}
  case 'profile-form':await doAction({type:'profile/save',familyName:value('familyName'),childName:value('childName')});break;
  case 'reverse-form':await doAction({type:'praise/reverse',id:form.dataset.id!,reason:value('reason')});break;
  case 'reject-form':await doAction({type:'coupon/reject',id:form.dataset.id!,note:value('note'),...usageVersionFrom(form)});break;
  case 'child-logout-form':await adminOperation(async()=>{if(!auth)return;await auth.verifyAdult(value('guardianEmail'),value('guardianSecret'));form.reset();await auth.logout();busy=false;closeModal(true);snapshot=null;await initialize();});break;
  case 'login-form':await adminOperation(async()=>{auth??=new AuthClient(config,localStorage);await auth.login(value('email'),value('password'));form.reset();busy=false;await initialize();});break;
  case 'child-join-form':await adminOperation(async()=>{auth??=new AuthClient(config,localStorage);if(auth.session()&&!auth.session()?.user.is_anonymous)throw new Error('보호자 계정을 먼저 로그아웃해 주세요.');if(!auth.session())await auth.anonymous();const cloud=new CloudRepository(auth);snapshot=await cloud.joinFamily(value('code'),value('name'));sessionStorage.removeItem('praise-star.invite');inviteCode='';backend=cloud;busy=false;render();});break;
  case 'create-family-form':if(backend instanceof CloudRepository)await adminOperation(async()=>{snapshot=await (backend as CloudRepository).createFamily(value('familyName'),value('childName'),value('displayName'));busy=false;render();});break;
  case 'join-family-form':if(backend instanceof CloudRepository)await adminOperation(async()=>{snapshot=await (backend as CloudRepository).joinFamily(value('code'),value('displayName'));sessionStorage.removeItem('praise-star.invite');inviteCode='';busy=false;render();});break;
  case 'invite-form':if(backend instanceof CloudRepository)await adminOperation(async()=>{latestInvite=await (backend as CloudRepository).invite(value('role') as Role);busy=false;const invite=latestInvite!;openModal(`<div class="dialog-heading"><h2>가족 초대가 준비됐어요</h2><p>${roleName(invite.role)} 초대 · 한 번만 사용 · 48시간 후 만료</p></div><div class="invite-code">${h(invite.code)}</div><p class="dialog-help">${invite.role==='child'?'새 기기에서 “아이 기기 연결”을 선택하고 기기 이름과 코드를 입력하세요. 별과 선물은 연준이 프로필에서 공유해요.':'성인 가족은 보호자가 Supabase에서 계정을 먼저 생성한 뒤 로그인하고 이 초대를 사용해요.'}</p><div class="button-row"><button class="button primary" data-action="copy-invite">코드 복사</button><button class="button outline" data-action="copy-invite-link">초대 링크 복사</button></div>`);});break;
 }})().catch(error=>{if(modal.open)dialogError(err(error));else toast(err(error));});
});
document.addEventListener('input',event=>{const target=event.target as HTMLInputElement;if(target.name==='rewardQuery'){rewardQuery=target.value;const start=target.selectionStart,end=target.selectionEnd;render();const input=document.querySelector<HTMLInputElement>('[name="rewardQuery"]');input?.focus();if(start!==null&&end!==null)input?.setSelectionRange(start,end);return;}const form=target.closest('form');
 if(form?.id==='grant-reward-form'||form?.id==='coupon-minutes-form')updateMinuteSummary(form);
 if(form?.id==='reward-form'){
  if(target.name==='durationMinutes'){const fields=form.querySelector<HTMLElement>('.time-reward-fields');if(fields)fields.dataset.durationManual='true';}
  if(target.name==='title')updateRewardTimeFields(form,true);
 }
 if(form?.id==='praise-form'){const datePreview=document.querySelector('#praise-preview-date');if(datePreview)datePreview.textContent='칭찬일자 · '+(form.querySelector<HTMLInputElement>('[name="praiseDate"]')?.value??'');const data=new FormData(form);const message=String(data.get('reason')??'');const text=document.querySelector('#praise-preview-text');const stars=document.querySelector('#praise-preview-stars');const count=document.querySelector('#reason-count');if(text)text.textContent=message||'작은 도전도 멋진 칭찬이 돼요.';if(stars)stars.textContent=`✦ ${String(data.get('stars'))}개`;if(count)count.textContent=`${message.length} / 180`;}
 if(form?.id==='box-form'){const total=[...new FormData(form).entries()].filter(([key])=>key.startsWith('weight-')).reduce((sum,[,v])=>sum+(Number(v)||0),0);const label=document.querySelector('#weight-total');if(label){label.textContent=`합계 ${total}%`;label.classList.toggle('invalid',total!==100);}}
});
document.addEventListener('change',event=>{const target=event.target as HTMLInputElement;if(target.name==='rewardStatus'){rewardStatus=target.value;render();document.querySelector<HTMLSelectElement>('[name="rewardStatus"]')?.focus();return;}if(target.name==='timeCoupon'&&target.form){const fields=target.form.querySelector<HTMLElement>('.time-reward-fields');if(fields)fields.dataset.durationManual='true';updateRewardTimeFields(target.form);}if(target.name==='unlimited'){const stock=target.form?.querySelector<HTMLInputElement>('[name="stock"]');if(stock)stock.disabled=target.checked;}if(target.name==='stars')target.dispatchEvent(new Event('input',{bubbles:true}));});
modal.addEventListener('cancel',event=>{event.preventDefault();closeModal();});
modal.addEventListener('click',event=>{if(event.target===modal){const r=modal.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal();}});
window.addEventListener('storage',event=>{if(mode==='demo'&&event.key===DEMO_KEY&&snapshot)void refresh(true);});
window.addEventListener('focus',()=>{if(snapshot)void refresh(true);});
window.addEventListener('online',()=>{if(snapshot&&mode==='cloud')void refresh();});
window.addEventListener('offline',()=>{if(snapshot&&mode==='cloud'){syncError='오프라인이에요. 연결 전에는 별을 지급하거나 사용할 수 없어요.';render();}});
setInterval(()=>{if(mode==='cloud'&&snapshot&&!document.hidden)void refresh(true);},15000);
try{extractInvite();mode=configured&&localStorage.getItem('praise-star.mode')!=='demo'?'cloud':'demo';if(configured&&inviteCode)mode='cloud';void initialize();if(configurationError)setTimeout(()=>toast(configurationError),300);}catch(error){root.innerHTML=`<div class="onboarding"><h1>브라우저 저장 기능이 필요해요.</h1><p>${h(err(error))}</p><p>파일을 다운로드한 뒤 Chrome 또는 Edge에서 열어 주세요. 비공개 모드에서는 저장을 허용해야 해요.</p></div>`;}
// App-shell caching is optional; API responses and credentials are never cached by this worker.
if(!window.PRAISE_STANDALONE&&location.protocol==='https:'&&'serviceWorker' in navigator)void navigator.serviceWorker.register('./sw.js').catch(()=>{});
