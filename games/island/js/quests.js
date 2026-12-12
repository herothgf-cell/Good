// 시작 섬의 부탁(퀘스트). id는 서버의 별 기록과 같아야 한다(supabase/functions/_shared/domain.ts ISLAND_QUESTS).
import {bridgePlan,housePlan,growPlan,planCount,T,W,HOUSE_CX} from './world.js';
/** 집 둘레(가운데에서 양옆 14칸)에 놓인 블록 수. */
const near=(grid,t)=>{let n=0;for(let i=0;i<grid.length;i++)if(grid[i]===t&&Math.abs(i%W-HOUSE_CX)<=14)n++;return n;};
const grow=(id,level,title,text,gift)=>({id,title,text,where:{x:HOUSE_CX,label:'모모의 집'},need:growPlan(level).cells.length,have:c=>planCount(c.grid,growPlan(level).cells),gift,plan:'house'+level});
export const QUESTS=[
  {id:'island-q01',title:'나무를 캐자',text:'나무를 꾹 눌러서 캐 봐. 나무 5개가 필요해!',where:{kind:'tree',label:'나무'},need:5,have:c=>c.mined.wood??0,gift:{wood:2}},
  {id:'island-q02',title:'나무 곡괭이 만들기',text:'작업대 🔨 에서 나무 곡괭이를 만들고, 🎒 가방에서 장착하자. 곡괭이를 들어야 돌을 캘 수 있어.',where:{x:30,label:'작업대'},need:1,have:c=>c.pick>=1?1:0,gift:{plank:4}},
  {id:'island-q03',title:'돌을 캐자',text:'오른쪽 돌 언덕에서 돌 8개를 캐 줘.',where:{x:51,label:'돌 언덕'},need:8,have:c=>c.mined.stone??0,gift:{stone:4}},
  {id:'island-q04',title:'다리를 놓자',text:'물길 위 점선 칸에 나무판을 놓아 다리를 만들자. 나무판은 작업대에서 만들어.',where:{x:67,label:'다리 놓을 곳'},need:bridgePlan().length,have:c=>planCount(c.grid,bridgePlan()),gift:{sand:8},plan:'bridge'},
  {id:'island-q05',title:'돌 곡괭이 만들기',text:'작업대에서 돌 곡괭이를 만들고, 🎒 가방에서 장착하자. 수정도 캘 수 있게 돼.',where:{x:30,label:'작업대'},need:1,have:c=>c.pick>=2?1:0,gift:{brick:4}},
  {id:'island-q06',title:'모모의 집 짓기',text:'다리 건너 집터에 집을 짓자. 설계도는 왼쪽 반만 있어. 오른쪽은 거울처럼 똑같이 놓아 봐!',where:{x:84,label:'집터'},need:housePlan().cells.length,have:c=>planCount(c.grid,housePlan().cells),gift:{lamp:2},plan:'house'},
  {id:'island-q07',title:'집 지킬 준비',text:'밤에 콩콩이들이 집에 장난치러 온대! 작업대에서 🚧 나무 울타리 2개와 💤 졸음 등불 1개를 만들어 집 옆에 놓자.',where:{x:HOUSE_CX,label:'모모의 집'},need:3,have:c=>Math.min(2,near(c.grid,T.FENCE))+Math.min(1,near(c.grid,T.SNOOZE)),gift:{fence:2,plank:6}},
  {id:'island-q08',title:'첫 밤 지키기',text:'밤이 되면 "밤 지키기"를 눌러 봐. 콩콩이를 눌러 달래 주면 친구가 돼. 한 밤을 지켜 내자!',where:{x:HOUSE_CX,label:'모모의 집'},need:1,have:c=>c.nights>0?1:0,gift:{copper:3,brick:8}},
  grow('island-q09',2,'집 키우기 · 곁방','집 양옆에 작은 방을 붙이자. 설계도는 왼쪽 반만 있어. 오른쪽은 거울처럼!',{ladder:6,brick:6}),
  grow('island-q10',3,'집 키우기 · 2층','지붕 위에 2층을 올리자. 🪜 사다리를 벽에 붙여 놓고 ▲ 로 올라가면 높은 곳에 닿아.',{glass:2,plank:8}),
  grow('island-q11',4,'집 키우기 · 공방 탑','꼭대기에 탑을 세우고 등불을 달자. 사다리를 더 이어 붙이면 올라갈 수 있어.',{crystal:2,bell:1}),
  {id:'island-q12',title:'대장 콩콩이 달래기',text:'밤을 여러 번 지키면 마지막에 대장 콩콩이가 와. 문제를 두 번 풀어 달래 보자!',where:{x:HOUSE_CX,label:'모모의 집'},need:1,have:c=>c.boss>0?1:0,gift:{crystal:4,copper:4}},
];
/** 지금 할 퀘스트(다 했으면 null). */
export function activeQuest(done){return QUESTS.find(q=>!done.includes(q.id))??null;}
export function questProgress(quest,ctx){const have=Math.min(quest.need,quest.have(ctx));return {have,need:quest.need,done:have>=quest.need};}

/** 작업대 제작법. out이 여러 개인 것은 문제를 맞히면 1.5배, 도구와 장비는 재료 일부를 돌려받는다. */
export const RECIPES=[
  {id:'plank',name:'나무판',icon:'🟧',cost:{wood:2},out:{plank:4}},
  {id:'pick1',name:'나무 곡괭이',icon:'⛏️',cost:{wood:3,plank:2},tool:1,gear:'pick1',refund:{wood:2}},
  {id:'brick',name:'돌벽돌',icon:'🧱',cost:{stone:4},out:{brick:4}},
  {id:'pick2',name:'돌 곡괭이',icon:'⚒️',cost:{stone:6,wood:2},tool:2,gear:'pick2',needs:1,refund:{stone:3}},
  {id:'glass',name:'유리',icon:'🔷',cost:{sand:4},out:{glass:2}},
  {id:'lamp',name:'등불',icon:'🏮',cost:{copper:2,crystal:1},out:{lamp:1}},
  {id:'apron',name:'공방 앞치마',icon:'🦺',cost:{plank:4,copper:1},gear:'apron',refund:{plank:2}},
  {id:'boots',name:'스프링 장화',icon:'🥾',cost:{copper:3,plank:2},gear:'boots',refund:{copper:1}},
  {id:'pick3',name:'구리 곡괭이',icon:'🛠️',cost:{copper:4,wood:2},tool:3,gear:'pick3',needs:2,refund:{copper:1}},
  {id:'ladder',name:'사다리',icon:'🪜',cost:{wood:2},out:{ladder:4}},
  {id:'fence',name:'나무 울타리',icon:'🚧',cost:{plank:3},out:{fence:2},after:'island-q06'},
  {id:'snooze',name:'졸음 등불',icon:'💤',cost:{lamp:1,sand:2},out:{snooze:1},after:'island-q06'},
  {id:'bell',name:'친구 종',icon:'🔔',cost:{copper:3,plank:1},out:{bell:1},after:'island-q08'},
  {id:'helmet',name:'잠수 헬멧',icon:'🤿',cost:{glass:3,copper:2},gear:'helmet',refund:{glass:1}},
];
export function canCraft(recipe,inv,pick,owned=[]){
  if(recipe.gear&&owned.includes(recipe.gear))return false;
  if(recipe.tool&&pick>=recipe.tool)return false;
  if(recipe.needs&&pick<recipe.needs)return false;
  return Object.entries(recipe.cost).every(([k,n])=>(inv[k]??0)>=n);
}
/** 제작 결과를 인벤토리에 반영한다. bonus: 문제를 풀었는지. 얻은 것을 돌려준다. */
export function craft(recipe,inv,bonus){
  for(const [k,n] of Object.entries(recipe.cost))inv[k]=(inv[k]??0)-n;
  const gained={};
  if(recipe.out)for(const [k,n] of Object.entries(recipe.out))gained[k]=bonus?Math.ceil(n*1.5):n;
  if(recipe.refund&&bonus)for(const [k,n] of Object.entries(recipe.refund))gained[k]=(gained[k]??0)+n;
  for(const [k,n] of Object.entries(gained))inv[k]=(inv[k]??0)+n;
  return gained;
}
