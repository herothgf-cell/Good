// 장비와 빠른 칸의 규칙. (순수 모듈)
import {ITEMS} from './world.js';
export const SLOTS=[{id:'tool',name:'도구'},{id:'head',name:'머리'},{id:'body',name:'몸'},{id:'feet',name:'발'}];
/** pick: 곡괭이 단계, breath: 물속 숨(초), mine: 캐는 시간 배수, jump: 뛰는 힘 */
export const GEAR={
  pick1:{slot:'tool',name:'나무 곡괭이',icon:'⛏️',pick:1,note:'돌을 캘 수 있어.'},
  pick2:{slot:'tool',name:'돌 곡괭이',icon:'⚒️',pick:2,note:'수정도 캐고, 더 빨리 캐.'},
  pick3:{slot:'tool',name:'구리 곡괭이',icon:'🛠️',pick:3,note:'무엇이든 아주 빨리 캐.'},
  helmet:{slot:'head',name:'잠수 헬멧',icon:'🤿',breath:30,note:'물속에서 숨을 훨씬 오래 참아.'},
  apron:{slot:'body',name:'공방 앞치마',icon:'🦺',mine:.75,note:'블록을 더 빨리 캐.'},
  boots:{slot:'feet',name:'스프링 장화',icon:'🥾',jump:14.6,note:'더 높이 뛰어.'},
};
export const BASE={pick:0,breath:12,mine:1,jump:12.6};
export const BAR=5;
export const emptyGear=()=>({tool:null,head:null,body:null,feet:null});
/** 지금 입은 장비로 정해지는 능력. 벗으면 기본값으로 돌아간다. */
export function stats(gear){
  const s={...BASE};
  for(const slot of SLOTS){const g=GEAR[gear?.[slot.id]];if(!g||g.slot!==slot.id)continue;for(const k of Object.keys(BASE))if(g[k]!==undefined)s[k]=g[k];}
  return s;
}
export function equip(state,id){const g=GEAR[id];if(!g||!state.owned.includes(id))return false;state.gear[g.slot]=id;return true;}
export function unequip(state,slot){if(!(slot in state.gear)||!state.gear[slot])return false;state.gear[slot]=null;return true;}
/** 새 장비를 얻는다. wear가 참이면 그 자리가 비었거나 더 좋은 곡괭이일 때 바로 입는다(예전 저장을 옮길 때).
 *  게임에서는 wear 없이 가방에 넣고, 아이가 직접 장착한다. */
export function own(state,id,wear=true){
  const g=GEAR[id];if(!g)return false;
  if(!state.owned.includes(id))state.owned.push(id);
  if(!wear)return true;
  const now=GEAR[state.gear[g.slot]];
  if(!now||(g.pick??0)>(now.pick??0))state.gear[g.slot]=id;
  return true;
}
/** 놓을 수 있는 블록을 빈 빠른 칸에 넣는다. 들어간(또는 이미 있던) 칸 번호, 자리가 없으면 -1. */
export function barAdd(bar,item){
  if(!ITEMS[item]?.place)return -1;
  const at=bar.indexOf(item);if(at>=0)return at;
  const free=bar.indexOf(null);if(free<0)return -1;
  bar[free]=item;return free;
}
/** 고른 칸에 블록을 넣는다. 다른 칸에 있었다면 자리를 바꾼다. */
export function barSet(bar,slot,item){
  if(slot<0||slot>=bar.length||(item!==null&&!ITEMS[item]?.place))return false;
  const from=bar.indexOf(item);
  if(item!==null&&from>=0&&from!==slot)bar[from]=bar[slot];
  bar[slot]=item;return true;
}
/** 다 쓴 블록은 빠른 칸에서 빠지고, 가방에 있는 블록이 빈칸을 채운다. */
export function barClean(bar,inv){
  for(let i=0;i<bar.length;i++)if(bar[i]&&!(inv[bar[i]]>0))bar[i]=null;
  for(const k of Object.keys(ITEMS))if(ITEMS[k].place&&inv[k]>0&&!bar.includes(k)&&bar.includes(null))bar[bar.indexOf(null)]=k;
  return bar;
}
