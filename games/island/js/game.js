// 모모의 블록 섬: 옆에서 보는 2D 블록 세계. 걷고, 캐고, 만들고, 짓는다. 문제는 도구이지 문이 아니다.
import {W,H,T,TILE,ITEMS,SEA,SPAWN,BENCH_X,DESK_X,VILLAGER_X,generate,surface,bridgePlan,housePlan,growPlan,HOUSE_CX,canMine,mineTime,canPlace,afterMine,diff,applyDiff,planNeeds} from './world.js';
import {calcProblem,bundleProblem,patternProblem,timesProblem,TIMES_PASS,labelProblem,reviewProblem,nextKind,remainingToday,countProblem,LABELS,CALC_LEVELS,LEVEL_NOTE} from './problems.js';
import {QUESTS,RECIPES,activeQuest,questProgress,canCraft,craft} from './quests.js';
import {load,store,fresh,SAVE_KEY,TEST_KEY} from './save.js';
import {makeTiles,drawMomo,drawTori,drawKong,drawMob} from './art.js';
import {MOBS,WAVES,MAX_ACTIVE,wavePlan,warmth,reward,houseLevel} from './defense.js';
import {toast,sheet,askProblem,confirmBox,dialogOpen,esc} from './ui.js';
import {openTyping,typingOpen} from './typing.js';
import {flush} from './stars.js';
import {GEAR,SLOTS,BAR,stats,equip,unequip,own,barAdd,barSet,barClean} from './gear.js';

const TEST=new URLSearchParams(location.search).has('test'),KEY=TEST?TEST_KEY:SAVE_KEY;
let S=load(localStorage,KEY);
const base=generate();
let grid=applyDiff(generate(),S.diff);
const canvas=document.getElementById('view'),g=canvas.getContext('2d');
const tiles=makeTiles();
const REACH=4.6,DAY=300,NIGHT_FROM=215,NIGHT_TO=290;
const player={x:S.px,y:S.py,vx:0,vy:0,w:.7,h:1.5,ground:false,face:1,phase:0};
const cam={x:player.x,y:player.y-2};
const keys={left:false,right:false,jump:false};
let ts=40,cw=0,ch=0,dpr=1,started=false,time=0,mine=null,goal=null,pointer=null,kong=null,hasKeyboard=matchMedia('(hover:hover) and (pointer:fine)').matches;
const particles=[],floats=[];
const maxBreath=()=>stats(S.gear).breath; // 물속에서 숨을 참을 수 있는 초 (잠수 헬멧을 쓰면 늘어난다)
let breath=12;
const tool=()=>stats(S.gear).pick,digTime=t=>mineTime(t,tool())*stats(S.gear).mine;
const plans={bridge:{cells:bridgePlan()},house:housePlan(),house2:growPlan(2),house3:growPlan(3),house4:growPlan(4)};
let lastToolToast=0,stuck=0,sessionNote=false;

// ---------- 소리 (작은 삑 소리만) ----------
let actx=null;
function beep(freq,len=.07,type='square',vol=.04){
  if(!S.settings.sound)return;
  try{
    actx??=new (window.AudioContext||window.webkitAudioContext)();
    const o=actx.createOscillator(),v=actx.createGain();o.type=type;o.frequency.value=freq;v.gain.value=vol;
    v.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+len);o.connect(v).connect(actx.destination);o.start();o.stop(actx.currentTime+len);
  }catch{/* 소리 없이도 논다 */}
}
const jingle=()=>[523,659,784,1047].forEach((f,i)=>setTimeout(()=>beep(f,.14,'triangle',.06),i*90));

// ---------- 세계 ----------
const at=(x,y)=>x<0||x>=W||y<0||y>=H?T.BEDROCK:grid[y*W+x];
const solid=(x,y)=>TILE[at(x,y)].solid;
/** 새 블록은 빈 빠른 칸에 들어가고, 고른 것이 없으면 그것을 든다. */
const barTold=new Set();
function stock(item){if(!ITEMS[item]?.place)return;if(barAdd(S.bar,item)<0&&!barTold.has(item)){barTold.add(item);setTimeout(()=>toast(`🎒 ${ITEMS[item].icon} ${ITEMS[item].name}: 빠른 칸이 꽉 찼어. 가방에서 빠른 칸에 넣어 줘.`,4500),900);}if(!S.sel&&S.bar.includes(item))S.sel=item;}
function tidy(){barClean(S.bar,S.inv);if(!S.sel||!S.bar.includes(S.sel))S.sel=S.bar.find(Boolean)??null;}
const give=(item,n=1)=>{S.inv[item]=(S.inv[item]??0)+n;stock(item);};
function persist(){
  S.px=player.x;S.py=player.y;S.diff=diff(base,grid);
  if(kong?.hidden)S.hidden=kong.hidden;else S.hidden=null;
  store(localStorage,S,KEY);
}
function resize(){
  dpr=Math.min(2,window.devicePixelRatio||1);cw=window.innerWidth;ch=window.innerHeight;
  canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);
  ts=Math.round(Math.max(30,Math.min(56,Math.min(cw/10,ch/9))));
}
const toWorld=(sx,sy)=>({x:(sx-cw/2)/ts+cam.x,y:(sy-ch*.55)/ts+cam.y});
const toScreen=(wx,wy)=>({x:(wx-cam.x)*ts+cw/2,y:(wy-cam.y)*ts+ch*.55});
const inReach=(tx,ty)=>Math.hypot(tx+.5-player.x,ty+.5-(player.y-.8))<=REACH;
function overlapsPlayer(tx,ty){return tx+1>player.x-player.w/2&&tx<player.x+player.w/2&&ty+1>player.y-player.h&&ty<player.y;}

// ---------- 움직임 ----------
function moveX(dx){
  player.x+=dx;const top=Math.floor(player.y-player.h+.01),bot=Math.floor(player.y-.01);
  let blocked=false;
  if(dx>0){const r=Math.floor(player.x+player.w/2);for(let y=top;y<=bot;y++)if(solid(r,y)){player.x=r-player.w/2-.001;blocked=true;}}
  else if(dx<0){const l=Math.floor(player.x-player.w/2);for(let y=top;y<=bot;y++)if(solid(l,y)){player.x=l+1+player.w/2+.001;blocked=true;}}
  return blocked;
}
function moveY(dy){
  player.y+=dy;const l=Math.floor(player.x-player.w/2),r=Math.floor(player.x+player.w/2);
  player.ground=false;
  if(dy>=0){const b=Math.floor(player.y);for(let x=l;x<=r;x++)if(solid(x,b)&&player.y-dy<=b+.001){player.y=b;player.vy=0;player.ground=true;}}
  else{const t=Math.floor(player.y-player.h);for(let x=l;x<=r;x++)if(solid(x,t)){player.y=t+1+player.h+.001;player.vy=0;}}
}
function physics(dt){
  let dir=(keys.right?1:0)-(keys.left?1:0),auto=false;
  if(dir||keys.jump)goal=null;
  if(goal&&!dir){
    const dx=goal.tx+.5-player.x;
    const arrived=goal.kind==='walk'?Math.abs(dx)<.3:goal.kind==='near'?Math.abs(dx)<2.2&&inReach(goal.tx,goal.ty):inReach(goal.tx,goal.ty);
    if(arrived){const done=goal;goal=null;if(done.kind!=='walk')act(done.tx,done.ty,false,done.ent);}
    else{dir=dx>0?1:-1;auto=true;goal.t=(goal.t??0)+dt;if(goal.t>6)goal=null;}
  }
  const water=at(Math.floor(player.x),Math.floor(player.y-.6))===T.WATER,jumpV=stats(S.gear).jump;
  const speed=water?3:5.2;
  player.vx=dir*speed;if(dir)player.face=dir;
  player.vy+=(water?9:34)*dt;if(water)player.vy=Math.min(player.vy,2.2);else player.vy=Math.min(player.vy,22);
  // 물 위로 머리가 나왔을 때(발만 물속): 헤엄 대신 힘껏 뛰어 둑 위로 올라선다.
  const wading=!water&&at(Math.floor(player.x),Math.floor(player.y-.05))===T.WATER;
  // 사다리: 붙어 있으면 떨어지지 않고, ▲ 를 누르면 올라간다. 손을 놓으면 천천히 미끄러져 내려온다.
  const ladder=!water&&(at(Math.floor(player.x),Math.floor(player.y-.7))===T.LADDER||at(Math.floor(player.x),Math.floor(player.y-.05))===T.LADDER);
  if(ladder)player.vy=keys.jump?-4.6:Math.min(player.vy,1.3);
  else if(keys.jump&&(player.ground||water||wading)){player.vy=water?-4.2:-jumpV;player.ground=false;}
  const blocked=moveX(player.vx*dt);
  // 벽에 막히면 알아서 폴짝 뛴다(작은 화면에서 계단 오르기를 쉽게).
  if(blocked&&dir&&(player.ground||water||wading)){player.vy=water?-4.6:-jumpV;player.ground=false;stuck+=dt;}else if(!blocked)stuck=0;
  if(auto&&stuck>1.6){goal=null;stuck=0;}
  moveY(player.vy*dt);
  if(dir&&player.ground)player.phase+=dt;else if(!dir)player.phase=0;
  if(player.y>H-1){player.x=SPAWN.x;player.y=SPAWN.y;}
}

// ---------- 숨 ----------
const headUnder=()=>at(Math.floor(player.x),Math.floor(player.y-1.3))===T.WATER;
/** 가장 가까운 뭍(물 위의 설 수 있는 자리). */
function nearestShore(){
  const px=Math.floor(player.x);
  for(let d=0;d<W;d++)for(const x of [px-d,px+d]){
    if(x<1||x>=W-1)continue;
    for(let y=3;y<=SEA;y++){
      if(!solid(x,y))continue;
      if(!solid(x,y-1)&&!solid(x,y-2)&&at(x,y-1)!==T.WATER)return {x:x+.5,y};
      break;
    }
  }
  return {x:SPAWN.x,y:SPAWN.y};
}
function breathing(dt){
  breath=Math.min(breath,maxBreath());
  if(!headUnder()){breath=Math.min(maxBreath(),breath+dt*5);return;}
  const before=breath;breath-=dt;
  if(breath<=3&&Math.ceil(breath)!==Math.ceil(before))beep(880,.08,'triangle',.05);
  if(Math.floor(before*2)!==Math.floor(breath*2))particles.push({x:player.x,y:player.y-1.4,vx:(Math.random()-.5)*.6,vy:-1.5,life:.7,color:'rgba(255,255,255,.8)',float:true});
  if(breath>0)return;
  // 숨이 다하면 다치지 않고 가까운 뭍으로 올라온다(잃는 것 없음).
  const s=nearestShore();player.x=s.x;player.y=s.y;player.vx=player.vy=0;goal=null;mine=null;breath=maxBreath();
  toast('🫧 숨이 차서 뭍으로 올라왔어. 숨을 쉬고 다시 들어가자!',3500);
}

// ---------- 캐기와 놓기 ----------
function burst(tx,ty,color){for(let i=0;i<7;i++)particles.push({x:tx+.5,y:ty+.5,vx:(Math.random()-.5)*5,vy:-Math.random()*5,life:.5+Math.random()*.3,color});}
const COLOR={[T.GRASS]:'#57b44a',[T.DIRT]:'#8a5a3a',[T.STONE]:'#8d939e',[T.TRUNK]:'#7b4f2c',[T.LEAF]:'#3f9a45',[T.SAND]:'#e8d48a',[T.COPPER]:'#d9803a',[T.CRYSTAL]:'#5fd6e8',[T.PLANK]:'#d79a55',[T.BRICK]:'#9aa0ab',[T.GLASS]:'#bfeaf7',[T.LAMP]:'#f2b84b'};
function gain(item,n,tx,ty){
  const first=!(S.mined[item]>0)&&!(S.inv[item]>0);
  give(item,n);floats.push({x:tx+.5,y:ty,text:`+${n} ${ITEMS[item].icon}`,life:1});
  if(first&&S.settings.english&&LABELS.some(l=>l.item===item&&!S.labels.includes(l.id)))setTimeout(()=>{toast(`🏷 ${ITEMS[item].name}에 이름표를 붙일 수 있어! (📖 도감)`);document.getElementById('dex').classList.add('pulse');},600);
  hud();
}
function breakTile(tx,ty){
  const t=at(tx,ty),drop=TILE[t].drop;
  grid[ty*W+tx]=afterMine(grid,tx,ty);burst(tx,ty,COLOR[t]??'#fff');beep(180,.08,'square',.05);
  if(drop){S.mined[drop]=(S.mined[drop]??0)+1;gain(drop,1,tx,ty);}
  if(t===T.TRUNK)dropLeaves(tx,ty);
}
/** 줄기가 사라지면 붙어 있던 잎도 진다(줄기에서 두 칸 안에 있는 잎만 남는다). */
function dropLeaves(tx,ty){
  for(let y=ty-4;y<=ty+3;y++)for(let x=tx-4;x<=tx+4;x++){
    if(at(x,y)!==T.LEAF)continue;
    let held=false;
    for(let dy=-2;dy<=2&&!held;dy++)for(let dx=-2;dx<=2;dx++)if(at(x+dx,y+dy)===T.TRUNK){held=true;break;}
    if(!held){grid[y*W+x]=T.AIR;if(Math.random()<.4)burst(x,y,COLOR[T.LEAF]);}
  }
}
function place(tx,ty){
  const item=S.sel,t=ITEMS[item]?.place;
  if(!t||!(S.inv[item]>0)||!canPlace(grid,tx,ty)||(TILE[t].solid&&overlapsPlayer(tx,ty)))return false;
  grid[ty*W+tx]=t;S.inv[item]--;beep(420,.05,'triangle',.05);
  if(!(S.inv[item]>0))tidy();
  hud();return true;
}
const TORI={x:VILLAGER_X+.5,y:surface(VILLAGER_X)};
function entityAt(wx,wy){
  const under=at(Math.floor(wx),Math.floor(wy));if(under===T.BENCH||under===T.DESK)return null; // 작업대와 책상이 먼저
  if(Math.abs(wx-TORI.x)<.7&&wy>TORI.y-1.7&&wy<TORI.y+.1)return 'tori';
  if(kong&&Math.abs(wx-kong.x)<.8&&wy>kong.y-1.3&&wy<kong.y+.2)return 'kong';
  if(D)for(const m of D.mobs){const k=MOBS[m.kind].big?1.5:1;if(m.mood!=='home'&&Math.abs(wx-m.x)<.9*k&&wy>m.y-1.5*k&&wy<m.y+.3)return m;}
  return null;
}
/** 화면의 한 칸을 눌렀을 때. 멀면 걸어가서 한다. */
function act(tx,ty,drag,ent=null){
  if(tx<0||tx>=W||ty<0||ty>=H)return;
  const t=at(tx,ty),special=ent||t===T.BENCH||t===T.DESK;
  if(!inReach(tx,ty)||(special&&Math.abs(tx+.5-player.x)>2.5)){
    if(!drag)goal={tx,ty,ent,t:0,kind:special?'near':(t!==T.AIR&&t!==T.WATER)||S.sel?'act':'walk'};
    return;
  }
  if(t===T.BENCH)return benchSheet();
  if(t===T.DESK)return startTyping();
  if(ent==='tori')return questSheet(true);
  if(ent==='kong')return kongSheet();
  if(ent&&typeof ent==='object')return soothe(ent);
  if(t!==T.AIR&&t!==T.WATER){
    if(TILE[t].hard===undefined)return;
    if(!canMine(t,tool())){
      if(time-lastToolToast>2.5){lastToolToast=time;toast(S.pick>=TILE[t].tool?'🎒 가방에서 곡괭이를 장착하면 캘 수 있어.':TILE[t].tool===1?'⛏️ 나무 곡괭이가 있어야 캘 수 있어. 작업대에서 만들자!':'⚒️ 돌 곡괭이가 있어야 캘 수 있어.');}
      return;
    }
    if(!mine||mine.tx!==tx||mine.ty!==ty)mine={tx,ty,p:0};
    return;
  }
  if(S.sel&&S.inv[S.sel]>0){if(!place(tx,ty)&&!drag&&!overlapsPlayer(tx,ty))goal={tx,ty,kind:'walk',t:0};}
  else if(!drag)goal={tx,ty,kind:'walk',t:0};
}
function mining(dt){
  if(!mine)return;
  const t=at(mine.tx,mine.ty);
  if(!inReach(mine.tx,mine.ty)||!canMine(t,tool())||t===T.AIR||t===T.WATER){mine=null;return;}
  mine.p+=dt;player.face=mine.tx+.5>=player.x?1:-1;
  if(Math.floor(mine.p*8)!==Math.floor((mine.p-dt)*8))beep(240,.03,'square',.02);
  if(mine.p>=digTime(t)){breakTile(mine.tx,mine.ty);mine=null;if(pointer?.down)act(pointer.tx,pointer.ty,true);}
}

// ---------- 문제 ----------
const problemsLeft=()=>remainingToday(S.log,Date.now(),S.settings.limit);
function record(p,outcome){
  S.log=countProblem(S.log,Date.now());S.log.recent=[...(S.log.recent??[]),p.kind].slice(-6);
  // 학습 기록용: 게임에서 스스로 / 힌트 받음 (단계 판정에는 쓰지 않는다)
  S.results=[...S.results,{kind:p.kind,level:p.level??null,outcome,at:Date.now()}].slice(-60);
  if(p.kind==='times'&&p.dan===S.times.dan&&(outcome==='solved'||outcome==='hinted')){ // 구구단: 한 단을 넉넉히 맞히면 다음 단이 열린다
    S.times.n++;
    if(S.times.n>=TIMES_PASS&&S.times.dan<9){S.times={dan:S.times.dan+1,n:0};setTimeout(()=>toast(`✖️ ${S.times.dan-1}단을 잘 알게 됐어! 이제 ${S.times.dan}단이 나와.`,4500),1200);}
  }
  if(p.kind==='calc'){
    if(p.review&&(outcome==='solved'||outcome==='hinted'))S.missed=S.missed.filter(m=>m.equation!==p.equation);
    else if(!p.review&&(outcome==='hinted'||outcome==='shown')&&!S.missed.some(m=>m.equation===p.equation))S.missed=[...S.missed,{equation:p.equation,answer:p.answer,hint:p.hint,icon:p.icon}].slice(-5);
  }
}
async function ask(p,skip,close=null){
  const outcome=await askProblem(p,{skip,close,left:problemsLeft()});
  if(outcome!=='skipped')record(p,outcome);
  if(outcome==='solved'||outcome==='hinted')jingle();
  return outcome;
}
function benchProblem(){
  return problemOf(nextKind(S.settings.times?['calc','pattern','bundle','times']:['calc','pattern','bundle'],S.log.recent));
}
function problemOf(kind){
  if(kind==='times'&&!S.settings.times)kind='calc';
  return kind==='calc'?calcProblem(S.settings.calc):kind==='pattern'?patternProblem(S.settings.pattern):kind==='times'?timesProblem(S.times.dan,S.times.n):bundleProblem();
}

// ---------- 작업대 ----------
const costText=cost=>Object.entries(cost).map(([k,n])=>`<span class="${(S.inv[k]??0)>=n?'':'lack'}">${ITEMS[k].icon} ${S.inv[k]??0}/${n}</span>`).join(' ');
function benchSheet(){
  const rows=RECIPES.filter(r=>!(r.gear&&S.owned.includes(r.gear))&&(!r.after||S.done.includes(r.after))).map(r=>{
    const ok=canCraft(r,S.inv,S.pick,S.owned),out=r.out?Object.entries(r.out).map(([k,n])=>`${ITEMS[k].icon}×${n}`).join(' '):'장비';
    return `<button class="recipe" data-recipe="${r.id}" ${ok?'':'disabled'}><span class="r-icon">${r.icon}</span><span class="r-main"><b>${esc(r.name)}</b> <small>${out}</small><br><span class="cost">${costText(r.cost)}</span>${r.needs&&S.pick<r.needs?`<small> · ${['','나무','돌'][r.needs]} 곡괭이 먼저</small>`:''}</span></button>`;
  }).join('');
  const view=sheet(`<header class="sheet-head"><h2>🔨 작업대</h2><button class="btn ghost" data-close>× 닫기</button></header><p class="sub">만들 때 문제를 하나 풀어. 스스로 맞히면 더 많이 만들어져!</p><div class="recipes">${rows}</div>`,{label:'작업대',wide:true});
  view.el.addEventListener('click',async e=>{
    const b=e.target.closest('[data-recipe]');if(!b)return;
    const r=RECIPES.find(x=>x.id===b.dataset.recipe);if(!r||!canCraft(r,S.inv,S.pick,S.owned))return;
    view.close();
    let bonus=false;
    if(problemsLeft()>0){
      const outcome=await ask(benchProblem(),null,'× 다음에 만들기');
      if(outcome==='skipped')return benchSheet(); // 풀지 않으면 만들지 않는다
      bonus=outcome==='solved'||outcome==='hinted';
    }
    if(!canCraft(r,S.inv,S.pick,S.owned))return;
    const gained=craft(r,S.inv,bonus);if(r.tool)S.pick=Math.max(S.pick,r.tool);if(r.gear)own(S,r.gear,false);
    for(const k of Object.keys(gained))stock(k);
    const got=Object.entries(gained).map(([k,n])=>`${ITEMS[k].icon}×${n}`).join(' ');
    toast(r.gear?`${r.icon} ${r.name} 완성! 🎒 가방에 들어갔어.${bonus&&got?` 재료도 아꼈어 ${got}`:''}`:`${got} 만들었어!${bonus?' (문제 보너스 포함)':''}`);
    beep(660,.12,'triangle',.06);hud();persist();checkQuests();
    if(r.gear){jingle();return bagSheet(r.gear);} // 새 장비는 가방을 열어 직접 장착하게 한다
    if(!dialogOpen()&&RECIPES.some(x=>canCraft(x,S.inv,S.pick,S.owned)))benchSheet();
  });
}

// ---------- 퀘스트 ----------
const questCtx=()=>({mined:S.mined,pick:tool(),grid,nights:S.nights,boss:S.boss}); // 곡괭이 퀘스트는 장착까지 해야 끝난다
function checkQuests(){
  const q=activeQuest(S.done);if(!q||dialogOpen()||D)return;
  if(!questProgress(q,questCtx()).done)return;
  S.done.push(q.id);for(const [k,n] of Object.entries(q.gift))give(k,n);
  if(!TEST&&!S.starSent.includes(q.id)&&!S.starQueue.includes(q.id))S.starQueue.push(q.id);
  jingle();hud();persist();sendStars();
  const gift=Object.entries(q.gift).map(([k,n])=>`${ITEMS[k].icon}×${n}`).join(' '),next=activeQuest(S.done);
  sheet(`<div class="say good"><span class="momo-face">🎉</span><p><b>「${esc(q.title)}」 완료!</b><br>토리가 선물을 줬어: ${gift}</p></div>${next?`<p class="sub">다음 부탁: <b>${esc(next.title)}</b><br>${esc(next.text)}</p>`:'<p class="sub">시작 섬의 부탁을 모두 끝냈어! 밤마다 집을 지키고, 마음껏 더 지어 봐.</p>'}<div class="row"><button class="btn primary" data-close>좋아!</button></div>`,{label:'퀘스트 완료'});
}
function questSheet(fromTori=false){
  const q=activeQuest(S.done);
  if(!q)return sheet(`<div class="say"><span class="momo-face">🧑‍🌾</span><p>부탁을 다 들어줘서 고마워! 새 섬으로 가는 배를 만들고 있어. 그동안 자유롭게 지어 봐.</p></div><div class="row"><button class="btn primary" data-close>알겠어</button></div>`,{label:'퀘스트'});
  const p=questProgress(q,questCtx()),plan=q.plan?plans[q.plan]:null;
  const needs=plan?Object.entries(planNeeds(plan.cells)).map(([k,n])=>`${ITEMS[k].icon} ${ITEMS[k].name} ${n}개`).join(', '):'';
  sheet(`<div class="say"><span class="momo-face">${fromTori?'🧑‍🌾':'📜'}</span><p><b>${esc(q.title)}</b> (${S.done.length+1}/${QUESTS.length})<br>${esc(q.text)}</p></div><div class="bar"><i style="width:${Math.round(p.have/p.need*100)}%"></i><span>${p.have} / ${p.need}</span></div>${needs?`<p class="sub">설계도에 필요한 것: ${needs}</p>`:''}${q.plan?.startsWith('house')?`<label class="check"><input type="checkbox" id="plan-hint" ${S.settings.hint?'checked':''}> 오른쪽 반도 보여 주기 (힌트)</label>`:''}<div class="row"><button class="btn primary" data-close>알겠어</button></div>`,{label:'퀘스트',onClose:()=>persist()}).el.addEventListener('change',e=>{if(e.target.id==='plan-hint')S.settings.hint=e.target.checked;});
}

// ---------- 밤 친구 ----------
const nightAmount=()=>{const c=S.clock;return c<NIGHT_FROM-15?0:c<NIGHT_FROM?(c-NIGHT_FROM+15)/15:c<NIGHT_TO?1:Math.max(0,1-(c-NIGHT_TO)/(DAY-NIGHT_TO));};
function dayNight(dt){
  const before=S.clock;S.clock=(S.clock+dt)%DAY;S.played+=dt;
  if(before<NIGHT_FROM&&S.clock>=NIGHT_FROM&&houseLevel(S.done)>0){if(!D)nightAsk();}
  else if(before<NIGHT_FROM&&S.clock>=NIGHT_FROM&&!kong){
    let x=Math.max(14,Math.min(W-14,Math.round(player.x+(player.face>0?5:-5))));
    while(x>=DESK_X-2&&x<=VILLAGER_X+2)x+=player.x>BENCH_X?1:-1; // 작업대, 책상, 토리 앞은 비워 둔다
    let y=0;while(y<H-1&&!solid(x,y))y++;
    if(y<=SEA){
      const top=Object.entries(S.inv).filter(([,n])=>n>=4).sort((a,b)=>b[1]-a[1])[0];
      let hidden=null;if(top){hidden={item:top[0],n:3};S.inv[top[0]]-=3;hud();}
      kong={x:x+.5,y,hidden,friend:false};
      toast(hidden?`🌙 밤이야! 콩콩이가 ${ITEMS[hidden.item].icon} 3개를 숨겼어. 찾아가서 달래 보자.`:'🌙 밤이야! 콩콩이가 놀러 왔어.',4000);
    }
  }
  if(kong&&S.clock<NIGHT_FROM-15&&before>S.clock){leaveKong('☀️ 아침이야! 콩콩이가 돌아갔어.');}
  if(!sessionNote&&time>15*60){sessionNote=true;toast('⏰ 15분쯤 놀았어. 잠깐 쉬었다 할까? (☰ 쉬기 · 저장)',6000);}
}
function leaveKong(text){
  if(!kong)return;
  if(kong.hidden){give(kong.hidden.item,kong.hidden.n);text+=` 숨긴 ${ITEMS[kong.hidden.item].icon}도 돌려줬어.`;}
  kong=null;hud();toast(text,3500);
}
async function kongSheet(){
  if(!kong)return;
  if(kong.friend)return toast('💜 콩콩이는 이제 친구야!');
  const what=kong.hidden?`${ITEMS[kong.hidden.item].icon} ${kong.hidden.n}개를 숨기고 장난치고 있어.`:'심심해서 놀러 왔대.';
  const canAsk=problemsLeft()>0;
  const pick=await new Promise(res=>sheet(`<div class="say"><span class="momo-face">👾</span><p>콩콩이가 ${what}<br>${canAsk?'문제를 풀어 주면 좋아해서 친구가 돼!':'쓰다듬어 주면 좋아해.'}</p></div><div class="row"><button class="btn ghost" data-close="pat">그냥 달래기</button>${canAsk?'<button class="btn primary" data-close="solve">문제 풀어 주기</button>':''}</div>`,{label:'콩콩이',onClose:res}));
  if(!kong||!pick)return;
  let friend=false;
  if(pick==='solve'){const outcome=await ask(reviewProblem(S.settings.calc,S.missed),'그냥 달래기');friend=outcome==='solved'||outcome==='hinted';}
  if(!kong)return;
  if(kong.hidden){give(kong.hidden.item,kong.hidden.n+(friend?2:0));kong.hidden=null;}
  if(friend){kong.friend=true;S.friends++;toast('💜 콩콩이가 친구가 됐어! 재료를 돌려주고 2개 더 줬어.',3500);}else toast('콩콩이가 재료를 돌려줬어.');
  hud();persist();
}

// ---------- 밤 지키기 ----------
// 집을 지은 뒤의 밤: 콩콩이들이 양쪽에서 장난치러 온다. 달래거나(문제), 재우거나(졸음 등불), 막는다(울타리, 벽).
let D=null;
const REACH_HOME=()=>(houseLevel(S.done)>=2?5:3)+.9;
function nightAsk(){
  const first=S.nights===0;
  sheet(`<div class="say"><span class="momo-face">🌙</span><p><b>밤이야!</b> 콩콩이들이 집에 장난치러 온대.<br>${first?'콩콩이를 눌러서 달래 주면 돼. 못 막아도 괜찮아, 잃는 건 없어!':'울타리와 졸음 등불을 놓아 두면 더 쉬워.'}</p></div><div class="row"><button class="btn ghost" data-close="sleep">😴 그냥 자기</button><button class="btn primary" data-close="go">🏠 밤 지키기</button></div>`,{label:'밤 지키기',onClose:v=>{
    if(v==='go')return startDefense();
    S.clock=2;toast('☀️ 푹 자고 일어났어. 아침이야!');
  }});
}
function startDefense(){
  if(D)return;
  const level=Math.max(1,houseLevel(S.done)),max=warmth(level);
  if(kong)leaveKong('콩콩이가 친구들을 부르러 갔어.');
  if(Math.abs(player.x-HOUSE_CX)>9){player.x=HOUSE_CX+.5;player.y=21;player.vx=player.vy=0;}
  goal=null;mine=null;S.clock=NIGHT_FROM+25;
  D={waves:wavePlan(S.nights,level),wi:0,queue:[],mobs:[],warm:max,max,level,spawnT:1.5,pause:0,calmed:0,boss:false,bells:{},things:[],scan:9,side:1};
  D.queue=[...D.waves[0]];
  toast(`🌙 밤 지키기 시작! 물결 1/${WAVES}`,3000);
}
/** 집 둘레에 놓인 방어 물건과 등불의 자리. */
function scanThings(){
  D.things=[];
  for(let y=4;y<30;y++)for(let x=HOUSE_CX-18;x<=HOUSE_CX+18;x++){const t=at(x,y);if(t===T.SNOOZE||t===T.BELL||t===T.LAMP)D.things.push({x,y,t});}
}
function spawnMob(kind){
  D.side=-D.side;const def=MOBS[kind],x=HOUSE_CX+D.side*13+.5;
  let y=3;while(y<H-1&&!solid(Math.floor(x),y))y++;
  const m={kind,x,y,dir:-D.side,mood:'walk',t:0,asks:def.asks??1,seen:new Set(),naps:0,wait:0,lure:null};
  if(def.lured){const lamps=D.things.filter(k=>k.t===T.LAMP&&(k.x-HOUSE_CX)*D.side>REACH_HOME()&&Math.abs(k.x-HOUSE_CX)<13);if(lamps.length)m.lure=lamps.sort((a,b)=>Math.abs(b.x-HOUSE_CX)-Math.abs(a.x-HOUSE_CX))[0].x+.5;}
  D.mobs.push(m);
}
function sendHome(m,text,friend=false){
  if(m.mood==='home')return;
  m.mood='home';m.t=0;m.dir=m.x<HOUSE_CX?-1:1;D.calmed++;m.happy=!text.startsWith('😝');
  if(m.kind==='boss'&&friend)D.boss=true;
  floats.push({x:m.x,y:m.y-1.6,text,life:1.6});
}
function mobs(dt){
  D.scan+=dt;if(D.scan>1){D.scan=0;scanThings();}
  for(const k of Object.keys(D.bells))D.bells[k]-=dt;
  for(const m of D.mobs){
    const def=MOBS[m.kind];m.t+=dt;
    if(m.mood==='home'){m.x+=m.dir*3*dt;continue;}
    if(m.mood==='sleep'){if(m.t>7){if(m.naps>=2)sendHome(m,'😴 푹 자고 돌아갔어');else{m.mood='walk';m.t=0;}}continue;}
    if(m.mood==='watch'){if(m.t>8)sendHome(m,'✨ 빛 구경 잘했어');continue;}
    if(m.mood==='stop'){if(m.t>(m.wall?5:4)){if(m.wall)sendHome(m,'🧱 막혀서 돌아갔어');else{m.mood='walk';m.t=0;}}continue;}
    // 졸음 등불과 친구 종
    for(const k of D.things){
      const key=k.x+','+k.y;if(Math.abs(k.x+.5-m.x)>2.6||Math.abs(k.y-m.y)>4)continue;
      if(k.t===T.SNOOZE&&!def.awake&&!m.seen.has(key)){m.seen.add(key);m.naps++;m.mood='sleep';m.t=0;beep(330,.2,'sine',.04);break;}
      if(k.t===T.BELL&&!def.big&&S.friends>0&&!(D.bells[key]>0)){D.bells[key]=20;beep(1320,.25,'triangle',.06);sendHome(m,'🔔 친구가 데려갔어 💜');break;}
    }
    if(m.mood!=='walk')continue;
    const target=m.lure??HOUSE_CX+.5;m.dir=target>m.x?1:-1;
    if(m.lure!==null&&Math.abs(m.lure-m.x)<.8){m.mood='watch';m.t=0;continue;}
    if(Math.abs(m.x-(HOUSE_CX+.5))<REACH_HOME()){ // 집에 닿았다: 장난치고 돌아간다
      D.warm=Math.max(0,D.warm-def.cost);D.calmed--;sendHome(m,`😝 장난! 온기 -${def.cost}`);beep(160,.2,'sawtooth',.04);continue;
    }
    const nx=Math.floor(m.x+m.dir*.55),row=Math.floor(m.y)-1,fence=at(nx,row)===T.FENCE,fkey='f'+nx;
    if(fence&&!def.hops&&!m.seen.has(fkey)){m.seen.add(fkey);m.mood='stop';m.wall=false;m.t=0;continue;}
    const up=def.hops?5:3;
    if(nx!==Math.floor(m.x)){
      let y=Math.max(1,row-up+1);while(y<H-1&&!solid(nx,y))y++;
      if(Math.floor(m.y)-y>up-1){m.mood='stop';m.wall=true;m.t=0;continue;} // 높은 벽은 못 넘는다
      m.x+=m.dir*def.speed*dt;if(Math.floor(m.x)===nx)m.y=y;
    }else m.x+=m.dir*def.speed*dt;
  }
  D.mobs=D.mobs.filter(m=>!(m.mood==='home'&&m.t>2.5));
  if(D.warm<=0&&!D.mobs.some(m=>m.mood!=='home'))return endDefense();
  if(D.warm<=0){for(const m of D.mobs)if(m.mood!=='home'){m.mood='home';m.t=0;m.dir=m.x<HOUSE_CX?-1:1;}D.queue=[];return;}
  if(D.pause>0){D.pause-=dt;return;}
  const active=D.mobs.filter(m=>m.mood!=='home').length;
  if(D.queue.length){D.spawnT-=dt;if(D.spawnT<=0&&active<MAX_ACTIVE){spawnMob(D.queue.shift());D.spawnT=3.5;}}
  else if(!D.mobs.length){
    D.wi++;if(D.wi>=D.waves.length)return endDefense();
    D.queue=[...D.waves[D.wi]];D.pause=2.5;D.spawnT=.5;toast(`🌙 물결 ${D.wi+1}/${WAVES}${D.queue.includes('boss')?' · 대장 콩콩이가 온다!':''}`,3000);
  }
}
async function soothe(m){
  if(!D||m.mood==='home')return;
  const def=MOBS[m.kind];
  if(problemsLeft()<=0){S.friends++;return sendHome(m,'💜 쓰다듬어 줬어',true);}
  const p=def.prob==='calc'?reviewProblem(S.settings.calc,S.missed):problemOf(def.prob);
  const outcome=await ask({...p,text:`${def.name}: "${p.text}"`},'그냥 두기');
  if(!D||m.mood==='home'||outcome==='skipped')return;
  if(outcome==='shown')return sendHome(m,'🙂 같이 풀고 돌아갔어');
  m.asks--;
  if(m.asks>0){floats.push({x:m.x,y:m.y-1.8,text:'한 번 더!',life:1.4});return;}
  S.friends++;
  if(def.gift){give('copper',1);hud();}
  sendHome(m,def.gift?'💜 친구! 🟠 선물':'💜 친구가 됐어!',true);
}
function endDefense(){
  const d=D;D=null;
  const kept=d.warm>0,gift=reward(d.warm,d.max,d.level);
  for(const [k,n] of Object.entries(gift))give(k,n);
  S.nights++;if(d.boss)S.boss++;S.clock=2;
  jingle();hud();persist();
  const got=Object.entries(gift).map(([k,n])=>`${ITEMS[k].icon}×${n}`).join(' ');
  sheet(`<div class="say good"><span class="momo-face">☀️</span><p><b>${kept?'집을 지켜 냈어!':'콩콩이들이 실컷 놀다 갔어.'}</b><br>${kept?`남은 온기 ${d.warm}/${d.max}`:'괜찮아, 집은 그대로야. 울타리와 졸음 등불을 더 놓아 보자.'} · 돌려보낸 친구 ${Math.max(0,d.calmed)}마리${d.boss?' · 대장 콩콩이도 달랬어!':''}</p></div><p class="sub">아침 선물: ${got}</p><div class="row"><button class="btn primary" data-close>좋아!</button></div>`,{label:'아침',onClose:()=>setTimeout(checkQuests,200)});
}

// ---------- 도감과 이름표 ----------
function labelOpen(l){return l.item?(S.mined[l.item]>0||S.inv[l.item]>0):l.id==='sun'?S.played>120:l.id==='bug'?S.friends>0:S.done.includes('island-q06');}
function dexSheet(){
  document.getElementById('dex').classList.remove('pulse');
  const cards=LABELS.map(l=>{
    const has=S.labels.includes(l.id),open=labelOpen(l);
    return `<button class="dex-card${has?' has':''}" data-label="${l.id}" ${open&&!has&&S.settings.english?'':'disabled'}><span class="d-icon">${open?l.icon:'❔'}</span><b>${has?esc(l.word):open?'이름표 붙이기':'아직 못 만났어'}</b><small>${open?esc(l.ko):''}</small></button>`;
  }).join('');
  const view=sheet(`<header class="sheet-head"><h2>📖 섬 도감</h2><button class="btn ghost" data-close>× 닫기</button></header><p class="sub">이름표 ${S.labels.length}/${LABELS.length} · 친구가 된 콩콩이 ${S.friends}마리${S.settings.english?'':' · 영어 이름표는 꺼져 있어요'}</p><div class="dex">${cards}</div>`,{label:'도감',wide:true});
  view.el.addEventListener('click',async e=>{
    const b=e.target.closest('[data-label]');if(!b||b.disabled)return;
    const l=LABELS.find(x=>x.id===b.dataset.label);view.close();
    if(problemsLeft()<=0)return toast('오늘 문제는 다 했어. 이름표는 내일 붙이자!');
    const outcome=await ask(labelProblem(l.id),'나중에 하기');
    if(outcome==='solved'||outcome==='hinted'){
      S.labels.push(l.id);if(l.item)give(l.item,3);
      toast(`🏷 ${l.icon} ${l.word} 이름표를 붙였어!${l.item?` ${ITEMS[l.item].icon}×3 선물`:''}`,3200);hud();persist();
    }
    dexSheet();
  });
}

// ---------- 가방과 장비 ----------
function bagSheet(fresh=null){
  if(!Object.hasOwn(GEAR,fresh??''))fresh=null;
  let picked=null,note=fresh?`새 장비 ${GEAR[fresh].icon} ${GEAR[fresh].name}! 반짝이는 칸을 눌러서 장착해 봐.`:'장비를 누르면 입거나 벗어. 블록을 누른 다음 빠른 칸을 누르면 그 칸에 들어가.';
  let checkLater=false;
  const view=sheet('',{label:'가방과 장비',wide:true,onClose:()=>{hud();persist();if(checkLater)setTimeout(checkQuests,200);}});
  const draw=()=>{
    tidy();
    const st=stats(S.gear);
    const gear=SLOTS.map(sl=>{const id=S.gear[sl.id],g=GEAR[id];return `<button class="gslot${g?' on':''}" data-slot="${sl.id}" aria-label="${sl.name} ${g?g.name+' 벗기':'비어 있음'}"><span class="g-icon">${g?g.icon:'·'}</span><small>${g?esc(g.name):sl.name}</small></button>`;}).join('');
    const spare=S.owned.filter(id=>S.gear[GEAR[id].slot]!==id).map(id=>`<button class="cell gear${fresh===id?' new':''}" data-gear="${id}" aria-label="${GEAR[id].name} 장착"><span>${GEAR[id].icon}</span><small>장비</small></button>`);
    const items=Object.keys(ITEMS).filter(k=>S.inv[k]>0).map(k=>`<button class="cell${picked===k?' picked':''}" data-item="${k}" aria-label="${ITEMS[k].name} ${S.inv[k]}개"><span>${ITEMS[k].icon}</span><b>${S.inv[k]}</b></button>`);
    const cells=[...spare,...items];while(cells.length<15||cells.length%5)cells.push('<span class="cell empty"></span>');
    const bar=S.bar.map((k,i)=>`<button class="cell bar${k&&S.sel===k?' on':''}" data-bar="${i}" aria-label="빠른 칸 ${i+1}${k?' '+ITEMS[k].name:''}"><span>${k?ITEMS[k].icon:''}</span>${k?`<b>${S.inv[k]}</b>`:`<small>${i+1}</small>`}</button>`).join('');
    view.el.innerHTML=`<header class="sheet-head"><h2>🎒 가방</h2><button class="btn ghost" data-close>× 닫기</button></header><h3>장비</h3><div class="gear-row">${gear}</div><p class="sub stat">⛏️ 곡괭이 ${['없음','나무','돌','구리'][st.pick]} · 🫧 숨 ${st.breath}초 · ⏱ 캐기 ${st.mine<1?'빠름':'보통'} · 🦘 뛰기 ${st.jump>12.6?'높이':'보통'}</p><h3>가방</h3><div class="bag-grid">${cells.join('')}</div><h3>빠른 칸</h3><div class="bag-grid bar-row">${bar}</div><p class="note bag-note">${esc(note)}</p>`;
  };
  view.el.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.dataset.close!==undefined)return;
    if(b.dataset.slot){const id=S.gear[b.dataset.slot];if(id&&unequip(S,b.dataset.slot)){note=`${GEAR[id].name}을(를) 벗어서 가방에 넣었어.`;mine=null;}else note='비어 있는 자리야. 작업대에서 장비를 만들 수 있어.';}
    else if(b.dataset.gear){const g=GEAR[b.dataset.gear];if(equip(S,b.dataset.gear)){if(fresh===b.dataset.gear)fresh=null;checkLater=true;note=`${g.icon} ${g.name} 장착! ${g.note}`;beep(660,.1,'triangle',.05);}}
    else if(b.dataset.item){const k=b.dataset.item;if(ITEMS[k].place){picked=picked===k?null:k;note=picked?`${ITEMS[k].name}: 넣을 빠른 칸을 눌러 줘.`:'골랐던 것을 내려놓았어.';}else{picked=null;note=`${ITEMS[k].icon} ${ITEMS[k].name} ${S.inv[k]}개. 작업대에서 만드는 재료야.`;}}
    else if(b.dataset.bar!==undefined){
      const i=Number(b.dataset.bar);
      if(picked){barSet(S.bar,i,picked);S.sel=picked;note=`${ITEMS[picked].name}을(를) 빠른 칸 ${i+1}에 넣었어.`;picked=null;}
      else if(S.bar[i]){S.sel=S.bar[i];note=`${ITEMS[S.sel].name}을(를) 손에 들었어.`;}
      else note='빈 칸이야. 가방에서 블록을 먼저 눌러 줘.';
    }
    draw();hud();
  });
  draw();
}

// ---------- 메뉴 ----------
function startTyping(){
  if(!hasKeyboard)return toast('⌨️ 타자 공방은 키보드가 있는 컴퓨터에서 할 수 있어.');
  openTyping({state:S,onChange:()=>persist(),onClear(lesson,first){
    if(!first)return;
    give('crystal',2);give('lamp',1);hud();toast(`⌨️ 「${lesson.title}」 첫 통과! 💎×2 🏮×1 선물`,3500);
    const id=`island-${lesson.id}`;if(!TEST&&!S.starSent.includes(id)&&!S.starQueue.includes(id))S.starQueue.push(id);
    persist();sendStars();
  }});
}
function menuSheet(){
  persist();
  const view=sheet(`<header class="sheet-head"><h2>☰ 쉬기 · 저장</h2><button class="btn ghost" data-close>× 계속하기</button></header><p class="sub">지금까지 한 것을 저장했어요.${TEST?' (보호자 테스트: 별과 아이의 섬에 영향 없음)':''}</p><div class="menu"><button class="btn" data-do="home">🏠 공방으로 돌아가기</button><button class="btn" data-do="dex">📖 도감 · 이름표</button><button class="btn" data-do="typing">⌨️ 타자 공방${hasKeyboard?'':' (컴퓨터에서)'}</button>${houseLevel(S.done)>0&&!D?'<button class="btn" data-do="night">🌙 밤 지키기 하러 가기</button>':''}<button class="btn" data-do="sound">${S.settings.sound?'🔊 소리 켜짐':'🔇 소리 꺼짐'}</button><button class="btn" data-do="reset">↺ 처음부터 하기</button><button class="btn" data-do="guardian">🔒 보호자 설정</button><a class="btn" href="../../">← 별나라로 나가기</a></div>`,{label:'메뉴'});
  view.el.addEventListener('click',e=>{
    const b=e.target.closest('[data-do]');if(!b)return;view.close();
    if(b.dataset.do==='home'){player.x=SPAWN.x;player.y=SPAWN.y;player.vy=0;goal=null;toast('🏠 공방으로 돌아왔어.');}
    else if(b.dataset.do==='dex')dexSheet();
    else if(b.dataset.do==='night')startDefense();
    else if(b.dataset.do==='typing')startTyping();
    else if(b.dataset.do==='reset')confirmBox(RESET_ASK,'처음부터','그만두기').then(ok=>{if(ok){resetIsland();toast('새 섬에서 다시 시작해!');setTimeout(()=>questSheet(true),300);}});
    else if(b.dataset.do==='sound'){S.settings.sound=!S.settings.sound;persist();menuSheet();}
    else guardianGate();
  });
}
/** 섬, 가방, 퀘스트를 처음으로. 설정, 타자 기록, 이름표, 이미 알린 별은 남긴다. */
function resetIsland(){
  const keep={settings:S.settings,starSent:S.starSent,starQueue:S.starQueue,typing:S.typing,labels:S.labels};
  S=Object.assign(fresh(),keep);grid=generate();kong=null;D=null;mine=null;goal=null;breath=maxBreath();
  player.x=SPAWN.x;player.y=SPAWN.y;player.vx=player.vy=0;hud();persist();
}
const RESET_ASK='섬을 처음부터 다시 할까? 지은 것과 가방, 부탁이 모두 처음으로 돌아가. (받은 별과 이름표는 그대로야)';
function guardianGate(){
  const a=6+Math.floor(Math.random()*4),b=6+Math.floor(Math.random()*4);
  const view=sheet(`<header class="sheet-head"><h2>🔒 보호자 확인</h2><button class="btn ghost" data-close>× 닫기</button></header><p class="sub">${a} × ${b} 의 답을 적어 주세요.</p><form class="row"><input class="field" inputmode="numeric" name="n" autocomplete="off" aria-label="답"><button class="btn primary">확인</button></form>`,{label:'보호자 확인'});
  view.el.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const ok=Number(new FormData(e.target).get('n'))===a*b;view.close();ok?guardianSheet():toast('답이 달라요.');});
}
function guardianSheet(){
  const recent=S.results.slice(-20),self=recent.filter(r=>r.outcome==='solved').length;
  const view=sheet(`<header class="sheet-head"><h2>보호자 설정</h2><button class="btn ghost" data-close>× 닫기</button></header><form id="guardian"><label>계산 단계<select name="calc">${CALC_LEVELS.map(l=>`<option value="${l}" ${S.settings.calc===l?'selected':''}>${l} · ${LEVEL_NOTE[l]}</option>`).join('')}</select></label><label>무늬·수 규칙 단계<select name="pattern">${[[1,'1 · 짧은 무늬, 끝 칸'],[2,'2 · 가운데 칸, 수 규칙 섞임'],[3,'3 · 긴 무늬, 번갈아 커지는 수']].map(([v,t])=>`<option value="${v}" ${S.settings.pattern===v?'selected':''}>${t}</option>`).join('')}</select></label><label class="check"><input type="checkbox" name="times" ${S.settings.times?'checked':''}> 구구단 문제 내기 (지금 ${S.times.dan}단, ${S.times.n}/${TIMES_PASS})</label><label>구구단 단<select name="dan">${[2,3,4,5,6,7,8,9].map(v=>`<option value="${v}" ${S.times.dan===v?'selected':''}>${v}단${v===2?' (처음)':''}</option>`).join('')}</select></label><label>하루 문제 수 (0이면 문제 없이 놀기)<input class="field" name="limit" type="number" min="0" max="30" value="${S.settings.limit}"></label><label class="check"><input type="checkbox" name="english" ${S.settings.english?'checked':''}> 영어 이름표 문제 내기</label><p class="sub">오늘 푼 문제 ${S.settings.limit-problemsLeft()}개 · 최근 ${recent.length}문제 중 스스로 ${self}개 · 퀘스트 ${S.done.length}/${QUESTS.length}</p><div class="row"><button type="button" class="btn ghost" data-reset>섬 처음부터</button><button class="btn primary">저장</button></div></form>`,{label:'보호자 설정'});
  view.el.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);S.settings.calc=String(f.get('calc'));S.settings.pattern=Number(f.get('pattern'))||2;S.settings.limit=Math.max(0,Math.min(30,Math.floor(Number(f.get('limit'))||0)));S.settings.english=f.has('english');S.settings.times=f.has('times');{const dan=Number(f.get('dan'));if(dan>=2&&dan<=9&&dan!==S.times.dan)S.times={dan,n:0};}persist();view.close();toast('설정을 저장했어요.');});
  view.el.querySelector('[data-reset]').addEventListener('click',async()=>{
    view.close();
    if(!await confirmBox(RESET_ASK,'처음부터','그만두기'))return;
    resetIsland();toast('새 섬에서 다시 시작해요.');
  });
}

// ---------- 별 ----------
let sending=false,starWait=0;
async function sendStars(){
  if(TEST||sending||!S.starQueue.length)return;
  sending=true;
  try{
    await flush(window,S.starQueue,(id,earn)=>{
      S.starQueue=S.starQueue.filter(x=>x!==id);S.starSent.push(id);persist();
      if(earn&&Number.isSafeInteger(earn.stars)&&earn.stars>0){
        if(earn.status==='paid'){toast(`⭐ 별 ${earn.stars}개를 받았어요!`,4500);jingle();}
        else if(earn.status==='pending')toast(`⭐ 별 ${earn.stars}개는 보호자가 확인해 줄 거예요.`,4500);
      }
    });
  }finally{sending=false;}
}

// ---------- 화면 위 표시 ----------
function hud(){
  const q=activeQuest(S.done),chip=document.getElementById('quest');
  if(q){const p=questProgress(q,questCtx());chip.innerHTML=`<b>📜 ${esc(q.title)}</b><span>${p.have}/${p.need}</span>`;}else chip.innerHTML='<b>🏝️ 자유롭게 짓기</b>';
  tidy();
  const held=GEAR[S.gear.tool],spare=S.owned.some(id=>!S.gear[GEAR[id].slot]),bagBtn=document.getElementById('bagbtn');
  bagBtn.innerHTML=`🎒${held?`<b class="badge">${held.icon}</b>`:spare?'<b class="badge">❗</b>':''}`;bagBtn.classList.toggle('pulse',spare);
  bagBtn.setAttribute('aria-label',`가방과 장비${held?` (${held.name} 장착 중)`:spare?' (장착할 장비가 있어요)':''}`);
  document.getElementById('bag').innerHTML=Object.keys(ITEMS).filter(k=>S.inv[k]>0&&!ITEMS[k].place).map(k=>`<span class="chip" title="${ITEMS[k].name}">${ITEMS[k].icon} ${S.inv[k]}</span>`).join('');
  document.getElementById('hotbar').innerHTML=S.bar.map((k,i)=>k?`<button class="slot${S.sel===k?' on':''}" data-item="${k}" aria-label="${ITEMS[k].name} ${S.inv[k]}개" aria-pressed="${S.sel===k}"><canvas width="16" height="16" data-tile="${ITEMS[k].place}"></canvas><b>${S.inv[k]}</b></button>`:`<span class="slot empty" aria-label="빈 빠른 칸 ${i+1}"></span>`).join('');
  for(const c of document.querySelectorAll('#hotbar canvas'))c.getContext('2d').drawImage(tiles[c.dataset.tile],0,0);
}

// ---------- 길 안내 ----------
let treeAt=null,treeScan=-9;
/** 지금 부탁을 하려면 가야 할 곳. 가방에서 장착만 하면 되는 때는 안내하지 않는다(가방 버튼이 반짝인다). */
function questTarget(){
  const q=activeQuest(S.done);if(!q?.where)return null;
  const bench={x:BENCH_X+.5,label:'작업대'};
  if(q.where.kind==='tree'){
    if(time-treeScan>1){treeScan=time;treeAt=null;let best=1e9;for(let i=0;i<grid.length;i++)if(grid[i]===T.TRUNK){const d=Math.abs(i%W+.5-player.x);if(d<best){best=d;treeAt=i%W+.5;}}}
    return treeAt===null?null:{x:treeAt,label:q.where.label};
  }
  if(/pick/.test(q.id==='island-q02'?'pick1':q.id==='island-q05'?'pick2':'')&&S.owned.includes(q.id==='island-q02'?'pick1':'pick2'))return null;
  if(q.plan){ // 놓을 블록이 하나도 없으면 먼저 작업대로
    const missing=plans[q.plan].cells.filter(c=>grid[c.y*W+c.x]!==c.t);
    if(missing.length&&!missing.some(c=>S.inv[TILE[c.t].drop]>0))return {...bench,label:'작업대에서 블록 만들기'};
  }
  return {x:q.where.x+.5,label:q.where.label};
}
function guide(){
  const t=questTarget();if(!t||dialogOpen()||D)return;
  const dx=t.x-player.x,bob=Math.sin(time*5)*4,size=Math.max(14,ts*.36);
  g.font=`800 ${Math.round(ts*.34)}px system-ui`;g.lineWidth=4;g.strokeStyle='rgba(29,36,51,.85)';g.fillStyle='#ffe27a';
  const sx=toScreen(t.x,0).x;
  if(sx>size*2&&sx<cw-size*2){ // 화면 안: 그 자리 위에서 아래를 가리킨다
    if(Math.abs(dx)<1.5)return;
    let y=0;const tx=Math.floor(t.x);while(y<H-1&&at(tx,y)===T.AIR)y++;
    const py=toScreen(0,y).y-ts*1.1+bob;
    g.beginPath();g.moveTo(sx,py);g.lineTo(sx-size*.8,py-size);g.lineTo(sx+size*.8,py-size);g.closePath();g.stroke();g.fill();
    g.textAlign='center';g.strokeText(t.label,sx,py-size-8);g.fillStyle='#fff';g.fillText(t.label,sx,py-size-8);
    return;
  }
  const right=dx>0,ex=right?cw-size-10+bob:size+10-bob,ey=ch*.36,d=right?1:-1; // 화면 밖: 가장자리에서 방향을 가리킨다
  g.beginPath();g.moveTo(ex+d*size,ey);g.lineTo(ex-d*size*.6,ey-size);g.lineTo(ex-d*size*.6,ey+size);g.closePath();g.stroke();g.fill();
  const text=`${t.label} ${Math.round(Math.abs(dx))}칸`;
  g.textAlign=right?'right':'left';const lx=right?cw-10:10;
  g.strokeText(text,lx,ey+size+ts*.42);g.fillStyle='#fff';g.fillText(text,lx,ey+size+ts*.42);
}

// ---------- 그리기 ----------
function sky(n){
  const top=n>.5?'#16203f':'#6ec3f4',bottom=n>.5?'#2e3f6e':'#c9ecff';
  const grad=g.createLinearGradient(0,0,0,ch);grad.addColorStop(0,top);grad.addColorStop(1,bottom);g.fillStyle=grad;g.fillRect(0,0,cw,ch);
  const a=S.clock/DAY*Math.PI*2-Math.PI/2,sx=cw/2+Math.cos(a)*cw*.42,sy=ch*.5+Math.sin(a)*ch*.42;
  g.fillStyle='#ffe27a';g.beginPath();g.arc(sx,ch*.62-(ch*.5-sy+ch*.42)*.6+ch*.1,ts*.55,0,7);if(n<.9)g.fill();
  if(n>.3){g.fillStyle=`rgba(255,255,255,${n*.8})`;for(let i=0;i<40;i++){const x=(i*197+31)%cw,y=(i*89+17)%(ch*.5);g.fillRect(x,y,2,2);}g.fillStyle=`rgba(240,240,255,${n})`;g.beginPath();g.arc(cw*.78,ch*.16,ts*.45,0,7);g.fill();}
  // 먼 섬과 언덕(깊이감): 뒤쪽일수록 천천히 움직인다.
  for(const [k,base,amp,col] of [[.12,.62,.07,n>.5?'#22305c':'#a9d8ee'],[.28,.7,.09,n>.5?'#1b2748':'#8cc7a6']]){
    g.fillStyle=col;g.beginPath();g.moveTo(0,ch);
    for(let x=0;x<=cw+24;x+=24){const wx=x/ts+cam.x*k;g.lineTo(x,ch*(base-amp*(Math.sin(wx*.35)+Math.sin(wx*.13+2)*.8)));}
    g.lineTo(cw,ch);g.closePath();g.fill();
  }
  g.fillStyle=`rgba(255,255,255,${.75*(1-n)})`;
  for(let i=0;i<4;i++){const x=((i*311+time*6*(1+i*.3)-cam.x*8)%(cw+240)+cw+240)%(cw+240)-120,y=ch*(.08+i*.07);g.fillRect(x,y,90,14);g.fillRect(x+18,y-10,50,12);}
}
function ghost(c,show){
  const p=toScreen(c.x,c.y);
  if(show){g.globalAlpha=.38;g.drawImage(tiles[c.t],p.x,p.y,ts,ts);g.globalAlpha=1;}
  g.strokeStyle=show?'rgba(255,255,255,.9)':'rgba(255,220,120,.9)';g.lineWidth=2;g.setLineDash([5,4]);g.strokeRect(p.x+2,p.y+2,ts-4,ts-4);g.setLineDash([]);
}
function render(){
  g.setTransform(dpr,0,0,dpr,0,0);g.imageSmoothingEnabled=false;
  const n=nightAmount();sky(n);
  const x0=Math.max(0,Math.floor(cam.x-cw/2/ts)-1),x1=Math.min(W-1,Math.ceil(cam.x+cw/2/ts)+1),y0=Math.max(0,Math.floor(cam.y-ch*.55/ts)-1),y1=Math.min(H-1,Math.ceil(cam.y+ch*.45/ts)+1);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const t=grid[y*W+x],sx=Math.round((x-cam.x)*ts+cw/2),sy=Math.round((y-cam.y)*ts+ch*.55);
    if((t===T.AIR||!TILE[t].solid)&&t!==T.WATER&&y>surface(x)&&x>=8&&x<=111){g.fillStyle='#4a3626';g.fillRect(sx,sy,ts+1,ts+1);}  // 파낸 자리의 뒷벽
    if(t===T.AIR)continue;
    if(t===T.WATER){g.fillStyle='rgba(52,140,214,.72)';g.fillRect(sx,sy,ts+1,ts+1);if(at(x,y-1)===T.AIR){g.fillStyle='rgba(255,255,255,.55)';const w=Math.sin(time*2+x)*2;g.fillRect(sx,sy+2+w,ts,2);}continue;}
    g.drawImage(tiles[t],sx,sy,ts+1,ts+1);
    if(t===T.SNOOZE&&n>.2){g.fillStyle=`rgba(150,130,255,${.16*n})`;g.beginPath();g.arc(sx+ts/2,sy+ts/2,ts*2.6,0,7);g.fill();}
    if(t===T.LAMP&&n>.2){const r=g.createRadialGradient(sx+ts/2,sy+ts/3,2,sx+ts/2,sy+ts/3,ts*2.6);r.addColorStop(0,`rgba(255,220,120,${.45*n})`);r.addColorStop(1,'rgba(255,220,120,0)');g.fillStyle=r;g.fillRect(sx-ts*2.6,sy-ts*2.6,ts*6.2,ts*6.2);}
  }
  // 설계도
  const q=activeQuest(S.done);
  if(q?.plan&&!D){
    const plan=plans[q.plan];
    for(const c of plan.cells)if(grid[c.y*W+c.x]!==c.t)ghost(c,c.half!=='right'||S.settings.hint);
    if(plan.axis!==undefined){const top=(plan.top??16)-1,p=toScreen(plan.axis+.5,top);g.strokeStyle='rgba(255,120,150,.85)';g.lineWidth=2;g.setLineDash([8,6]);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x,p.y+ts*(21-top));g.stroke();g.setLineDash([]);g.fillStyle='#fff';g.font=`700 ${Math.round(ts*.34)}px system-ui`;g.textAlign='center';g.fillText('🪞 거울 선',p.x,p.y-6);}
  }
  const u=ts/16;
  let p=toScreen(TORI.x,TORI.y);drawTori(g,p.x,p.y,u,time);
  if(activeQuest(S.done)){g.font=`${Math.round(ts*.5)}px system-ui`;g.textAlign='center';g.fillText('📜',p.x,p.y-ts*1.75+Math.sin(time*3)*3);}
  if(kong){p=toScreen(kong.x,kong.y);drawKong(g,p.x,p.y,u,time,kong.friend);if(kong.hidden){g.font=`${Math.round(ts*.5)}px system-ui`;g.textAlign='center';g.fillText(ITEMS[kong.hidden.item].icon,p.x,p.y-ts*1.3);}}
  if(D)for(const m of D.mobs){
    const def=MOBS[m.kind],s=toScreen(m.x,m.y),mood=m.mood==='watch'||m.mood==='stop'?'stop':m.mood;
    drawMob(g,s.x,s.y,u,mood==='stop'?0:time+m.x,m.kind,def,mood,m.dir);
    const tag=m.mood==='sleep'?'💤':m.mood==='watch'?'✨':m.mood==='stop'?(m.wall?'🧱❓':'🚧'):m.mood==='home'?(m.happy?'💜':''):m.asks>1?'❓❓':'';
    if(tag){g.font=`${Math.round(ts*.45)}px system-ui`;g.textAlign='center';g.fillText(tag,s.x,s.y-ts*(def.big?2.1:1.4));}
  }
  if(D)for(const side of [-1,1]){ // 화면 밖에서 오는 친구들: 어느 쪽에서 몇 칸 남았는지
    const off=D.mobs.filter(m=>m.mood!=='home'&&(side<0?toScreen(m.x,0).x<0:toScreen(m.x,0).x>cw));if(!off.length)continue;
    const near=Math.round(Math.min(...off.map(m=>Math.abs(m.x-player.x)))),text=side<0?`◀ 👾×${off.length} ${near}칸`:`${near}칸 👾×${off.length} ▶`;
    g.font='800 15px system-ui';const w=g.measureText(text).width+20,x=side<0?8:cw-w-8,y=ch*.5;
    g.fillStyle='rgba(111,74,200,.9)';g.beginPath();g.roundRect(x,y,w,30,15);g.fill();g.fillStyle='#fff';g.textAlign='left';g.fillText(text,x+10,y+20);
  }
  p=toScreen(player.x,player.y);drawMomo(g,p.x,p.y,u,player.face,player.phase,mine?time+1:0,S.gear);
  guide();
  if(breath<maxBreath()-.05){ // 숨 방울: 남은 숨만큼 채워진다
    const n=6,full=breath/maxBreath()*n,r=ts*.13,warn=breath<=3&&Math.floor(time*4)%2===0;
    for(let i=0;i<n;i++){const bx=p.x+(i-(n-1)/2)*r*2.6,by=p.y-ts*2.05;g.beginPath();g.arc(bx,by,r,0,7);g.fillStyle=i<full?(warn?'#ffb3a6':'#bfeaff'):'rgba(255,255,255,.18)';g.fill();g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=1.5;g.stroke();}
  }
  if(mine){const m=toScreen(mine.tx,mine.ty),k=Math.min(1,mine.p/digTime(at(mine.tx,mine.ty)));g.strokeStyle='#fff';g.lineWidth=2;g.strokeRect(m.x+1,m.y+1,ts-2,ts-2);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(m.x,m.y+ts*(1-k),ts,ts*k);}
  if(pointer&&!mine&&hasKeyboard&&pointer.hover){const m=toScreen(pointer.tx,pointer.ty);g.strokeStyle=inReach(pointer.tx,pointer.ty)?'rgba(255,255,255,.8)':'rgba(255,255,255,.3)';g.lineWidth=2;g.strokeRect(m.x+1,m.y+1,ts-2,ts-2);}
  for(const q2 of particles){const s=toScreen(q2.x,q2.y);g.fillStyle=q2.color;g.fillRect(s.x,s.y,ts*.14,ts*.14);}
  if(n>0){g.fillStyle=`rgba(10,16,48,${.38*n})`;g.fillRect(0,0,cw,ch);}
  g.textAlign='center';g.font=`700 ${Math.round(ts*.42)}px system-ui`;
  for(const f of floats){const s=toScreen(f.x,f.y);g.globalAlpha=Math.min(1,f.life*2);g.fillStyle='#fff';g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=3;g.strokeText(f.text,s.x,s.y);g.fillText(f.text,s.x,s.y);}
  g.globalAlpha=1;
  if(D){ // 밤 지키기 알림 띠: 물결과 집의 온기
    const w=Math.min(cw-24,330),x=(cw-w)/2,y=Math.max(64,ch*.12);
    g.fillStyle='rgba(20,26,56,.82)';g.beginPath();g.roundRect(x,y,w,54,14);g.fill();
    g.fillStyle='#fff';g.font='800 15px system-ui';g.textAlign='left';g.fillText(`🌙 밤 지키기 · 물결 ${Math.min(D.wi+1,WAVES)}/${WAVES}`,x+12,y+21);
    g.textAlign='right';g.fillText(`남은 친구 ${D.queue.length+D.mobs.filter(m=>m.mood!=='home').length}`,x+w-12,y+21);
    g.fillStyle='rgba(255,255,255,.2)';g.beginPath();g.roundRect(x+38,y+32,w-50,12,6);g.fill();
    g.fillStyle=D.warm/D.max>.34?'#ffb35c':'#ff7f6b';g.beginPath();g.roundRect(x+38,y+32,Math.max(6,(w-50)*D.warm/D.max),12,6);g.fill();
    g.textAlign='left';g.font='15px system-ui';g.fillText('🏠',x+12,y+44);
  }
}

// ---------- 돌아가는 시계 ----------
let last=performance.now(),tick=0,saveAt=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(started&&!dialogOpen()&&!typingOpen()){
    time+=dt;
    for(let i=0;i<2;i++)physics(dt/2);
    mining(dt);if(D)mobs(dt);else dayNight(dt);breathing(dt);
    for(const q of particles){q.x+=q.vx*dt;q.y+=q.vy*dt;if(!q.float)q.vy+=18*dt;q.life-=dt;}
    for(const f of floats){f.y-=dt*1.2;f.life-=dt;}
    for(let i=particles.length-1;i>=0;i--)if(particles[i].life<=0)particles.splice(i,1);
    for(let i=floats.length-1;i>=0;i--)if(floats[i].life<=0)floats.splice(i,1);
    tick+=dt;if(tick>.5){tick=0;checkQuests();hud();}
    saveAt+=dt;if(saveAt>10){saveAt=0;persist();}
    starWait+=dt;if(starWait>30){starWait=0;sendStars();}
  }
  const halfW=cw/2/ts,tx=Math.max(halfW,Math.min(W-halfW,player.x)),ty=Math.min(H-ch*.45/ts,player.y-1.2);
  cam.x+=(tx-cam.x)*Math.min(1,dt*8);cam.y+=(ty-cam.y)*Math.min(1,dt*8);
  render();requestAnimationFrame(frame);
}

// ---------- 입력 ----------
function pointerTile(e){const r=canvas.getBoundingClientRect(),w=toWorld(e.clientX-r.left,e.clientY-r.top);return {wx:w.x,wy:w.y,tx:Math.floor(w.x),ty:Math.floor(w.y)};}
canvas.addEventListener('pointerdown',e=>{
  if(!started)return;e.preventDefault();canvas.setPointerCapture?.(e.pointerId);
  const p=pointerTile(e);pointer={...p,down:true,hover:e.pointerType==='mouse'};
  act(p.tx,p.ty,false,entityAt(p.wx,p.wy));
});
canvas.addEventListener('pointermove',e=>{
  const p=pointerTile(e);
  if(pointer?.down){if(p.tx!==pointer.tx||p.ty!==pointer.ty){pointer={...pointer,...p};if(!entityAt(p.wx,p.wy))act(p.tx,p.ty,true);}}
  else pointer={...p,down:false,hover:e.pointerType==='mouse'};
});
const lift=()=>{if(pointer)pointer.down=false;};
canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
const KEYMAP={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump'};
window.addEventListener('keydown',e=>{
  hasKeyboard=true;
  if(dialogOpen()||typingOpen()||!started)return;
  const k=KEYMAP[e.code];if(k){keys[k]=true;e.preventDefault();return;}
  if(e.code==='Escape')menuSheet();
  else if(e.code==='KeyE')bagSheet();
  else if(/^Digit[1-9]$/.test(e.code)){const it=S.bar[Number(e.code.slice(5))-1];if(it){S.sel=it;hud();}}
});
window.addEventListener('keyup',e=>{const k=KEYMAP[e.code];if(k)keys[k]=false;});
window.addEventListener('blur',()=>{keys.left=keys.right=keys.jump=false;});
for(const b of document.querySelectorAll('[data-pad]')){
  const k=b.dataset.pad,on=e=>{e.preventDefault();keys[k]=true;},off=()=>{keys[k]=false;};
  b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);b.addEventListener('contextmenu',e=>e.preventDefault());
}
document.getElementById('hotbar').addEventListener('click',e=>{const b=e.target.closest('[data-item]');if(b){S.sel=b.dataset.item;hud();}});
document.getElementById('quest').addEventListener('click',()=>questSheet());
document.getElementById('menu').addEventListener('click',menuSheet);
document.getElementById('dex').addEventListener('click',dexSheet);
document.getElementById('bagbtn').addEventListener('click',()=>bagSheet());
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){keys.left=keys.right=keys.jump=false;persist();}});
window.addEventListener('pagehide',persist);

// ---------- 시작 ----------
function title(){
  const fresh0=!S.done.length&&!Object.keys(S.mined).length&&!Object.keys(S.inv).length&&!Object.keys(S.diff).length;
  const view=sheet(`<div class="title"><h1>모모의 블록 섬</h1><p>캐고, 만들고, 지어 보자!</p><div class="how"><span>👆 블록을 누르면 캐요</span><span>🧱 빈칸을 누르면 놓아요</span><span>◀ ▶ ▲ 로 움직여요</span></div><div class="menu"><button class="btn primary big" data-close="play">${fresh0?'▶ 시작하기':'▶ 이어서 하기'}</button>${fresh0?'':'<button class="btn" data-close="reset">↺ 처음부터 하기</button>'}${hasKeyboard?'<button class="btn" data-close="typing">⌨️ 타자 공방 (한글 타자 연습)</button>':''}<a class="btn ghost" href="../../">← 별나라로</a></div>${TEST?'<p class="sub">보호자 테스트 모드 · 별과 아이의 섬에 영향 없음</p>':''}</div>`,{label:'모모의 블록 섬',onClose:v=>{
    if(v==='reset')return confirmBox(RESET_ASK,'처음부터','그만두기').then(ok=>{if(!ok)return title();resetIsland();started=true;sendStars();setTimeout(()=>questSheet(true),300);});
    started=true;sendStars();
    if(v==='typing')startTyping();
    else if(fresh0)setTimeout(()=>questSheet(true),300);
  }});
  view.el.parentElement.classList.add('opaque');
}
if(TEST)document.body.classList.add('test');
if(TEST)document.body.insertAdjacentHTML('beforeend','<div class="test-badge" role="status">보호자 테스트 모드 · 별·아이 저장에 영향 없음</div>');
resize();hud();requestAnimationFrame(frame);title();
// 브라우저 시험과 점검용 손잡이 (게임 규칙에는 쓰지 않는다)
window.__island={get breath(){return breath;},toScreen,get state(){return S;},player,get grid(){return grid;},act,give:(k,n)=>{give(k,n);hud();},check:checkQuests,set clock(v){S.clock=v;},get kong(){return kong;},get defense(){return D;},startDefense,soothe,problem:kind=>ask(problemOf(kind),'닫기')};
