// 저장: 기기의 localStorage 한 칸. 보호자 테스트(?test=1)는 다른 칸을 써서 아이의 섬을 건드리지 않는다.
import {CALC_LEVELS,DAILY_LIMIT} from './problems.js';
import {ITEMS,SPAWN} from './world.js';
import {GEAR,BAR,emptyGear,own,barClean} from './gear.js';
export const SAVE_KEY='island.save.v1',TEST_KEY='island.guardian-test.save.v1';
export function fresh(){
  return {v:1,inv:{},pick:0,gear:emptyGear(),owned:[],bar:Array(BAR).fill(null),px:SPAWN.x,py:SPAWN.y,diff:{},done:[],mined:{},labels:[],friends:0,nights:0,boss:0,times:{dan:2,n:0},clock:40,played:0,
    log:{day:'',count:0,recent:[]},missed:[],results:[],hidden:null,sel:null,typing:{},starQueue:[],starSent:[],
    settings:{calc:'C3',pattern:2,times:true,limit:DAILY_LIMIT,english:true,sound:true,hint:false}};
}
const count=(v,max=99999)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
const ids=(v,re)=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&re.test(x)))]:[];
/** 저장된 글을 안전한 상태로 바꾼다. 읽을 수 없으면 새 섬. */
export function parse(text){
  const s=fresh();let raw;
  try{raw=JSON.parse(text??'null');}catch{return s;}
  if(!raw||typeof raw!=='object'||raw.v!==1)return s;
  for(const k of Object.keys(ITEMS)){if(raw.inv&&raw.inv[k]>0)s.inv[k]=count(raw.inv[k]);if(raw.mined&&raw.mined[k]>0)s.mined[k]=count(raw.mined[k]);}
  s.pick=count(raw.pick,3);s.nights=count(raw.nights);s.boss=count(raw.boss);
  if(raw.times&&typeof raw.times==='object')s.times={dan:Math.max(2,Math.min(9,count(raw.times.dan)||2)),n:count(raw.times.n,999)};
  if(Number.isFinite(raw.px)&&Number.isFinite(raw.py)){s.px=raw.px;s.py=raw.py;}
  if(raw.diff&&typeof raw.diff==='object')s.diff=raw.diff;
  s.done=ids(raw.done,/^island-q\d{2}$/);s.labels=ids(raw.labels,/^[a-z]{2,8}$/);
  s.starQueue=ids(raw.starQueue,/^island-[qt]\d{2}$/);s.starSent=ids(raw.starSent,/^island-[qt]\d{2}$/);
  s.friends=count(raw.friends);s.clock=Number.isFinite(raw.clock)?raw.clock%300:40;s.played=count(raw.played);
  if(raw.log&&typeof raw.log.day==='string')s.log={day:raw.log.day,count:count(raw.log.count),recent:Array.isArray(raw.log.recent)?raw.log.recent.filter(x=>typeof x==='string').slice(-6):[]};
  if(Array.isArray(raw.missed))s.missed=raw.missed.filter(m=>m&&typeof m.equation==='string'&&Number.isFinite(m.answer)).slice(0,5);
  if(Array.isArray(raw.results))s.results=raw.results.slice(-60);
  if(raw.hidden&&ITEMS[raw.hidden.item]&&raw.hidden.n>0)s.inv[raw.hidden.item]=(s.inv[raw.hidden.item]??0)+count(raw.hidden.n,9); // 숨겨진 채 껐으면 돌려준다
  // 장비: 예전 저장(곡괭이 단계만 있음)은 가진 곡괭이로 바꿔 준다.
  if(s.pick>=1)own(s,'pick1');if(s.pick>=2)own(s,'pick2');if(s.pick>=3)own(s,'pick3');
  if(Array.isArray(raw.owned))for(const id of raw.owned)if(typeof id==='string'&&Object.hasOwn(GEAR,id)&&!s.owned.includes(id))s.owned.push(id);
  if(raw.gear&&typeof raw.gear==='object'){
    for(const slot of Object.keys(s.gear)){const id=raw.gear[slot];s.gear[slot]=typeof id==='string'&&Object.hasOwn(GEAR,id)&&GEAR[id].slot===slot&&s.owned.includes(id)?id:null;}
  }else for(const id of s.owned)own(s,id);
  if(Array.isArray(raw.bar))raw.bar.slice(0,BAR).forEach((k,i)=>{if(typeof k==='string'&&ITEMS[k]?.place&&!s.bar.includes(k))s.bar[i]=k;});
  barClean(s.bar,s.inv);
  if(typeof raw.sel==='string'&&s.bar.includes(raw.sel))s.sel=raw.sel;else s.sel=s.bar.find(Boolean)??null;
  if(raw.typing&&typeof raw.typing==='object')for(const [k,v] of Object.entries(raw.typing))if(/^t\d{2}$/.test(k)&&v)s.typing[k]={speed:count(v.speed,2000),accuracy:count(v.accuracy,100),clear:v.clear===true};
  const st=raw.settings??{};
  s.settings={calc:CALC_LEVELS.includes(st.calc)?st.calc:'C3',pattern:[1,2,3].includes(st.pattern)?st.pattern:2,times:st.times!==false,limit:Number.isFinite(st.limit)?Math.max(0,Math.min(30,Math.floor(st.limit))):DAILY_LIMIT,english:st.english!==false,sound:st.sound!==false,hint:st.hint===true};
  return s;
}
export function load(storage,key=SAVE_KEY){try{return parse(storage.getItem(key));}catch{return fresh();}}
export function store(storage,state,key=SAVE_KEY){try{storage.setItem(key,JSON.stringify(state));return true;}catch{return false;}}
