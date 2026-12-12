// 밤 지키기의 규칙: 밤 친구 종류, 물결 짜기, 온기, 아침 선물. (순수 모듈)
// 싸움이 아니다. 콩콩이들은 장난치러 오고, 모모는 달래거나 재우거나 길을 막는다. 잃는 것은 없다.
/** speed: 걷는 빠르기(칸/초). prob: 달랠 때 내는 문제. cost: 집에 닿으면 줄어드는 온기. */
export const MOBS={
  kong:{name:'콩콩이',speed:1,color:'#8f6ad8',light:'#b494f0',prob:'calc',cost:1,note:'천천히 걸어와.'},
  hop:{name:'깡충이',speed:1.6,color:'#4fb36a',light:'#8be0a0',prob:'pattern',cost:1,hops:true,note:'빠르고, 울타리를 뛰어넘어.'},
  glow:{name:'반짝이',speed:1.2,color:'#3fa9cf',light:'#a5e6f7',prob:'bundle',cost:1,lured:true,note:'등불 빛을 좋아해서 구경하다 돌아가.'},
  tum:{name:'뚱이',speed:.6,color:'#e08a3c',light:'#f6b877',prob:'times',cost:2,awake:true,gift:true,note:'느리지만 졸지 않아. 달래면 선물을 줘.'},
  boss:{name:'대장 콩콩이',speed:.5,color:'#6a3fb8',light:'#9a78e0',prob:'times',cost:3,asks:2,big:true,awake:true,note:'문제를 두 번 풀어야 달래져.'},
};
export const WAVES=3,MAX_ACTIVE=3;
/** nights: 지금까지 지킨 밤 수. level: 집 단계(1~4). 물결마다 나올 친구들. */
export function wavePlan(nights,level){
  const kinds=['kong'];
  if(nights>=1)kinds.push('hop');
  if(nights>=2)kinds.push('glow');
  if(nights>=3||level>=3)kinds.push('tum');
  const waves=[];
  for(let w=0;w<WAVES;w++){
    const n=Math.max(1,Math.min(5,1+w+Math.floor(level/2)+(nights>0?1:0))),list=[];
    for(let i=0;i<n;i++)list.push(i===0?'kong':kinds[(i+w+nights)%kinds.length]);
    waves.push(list);
  }
  if(nights>=2&&level>=2)waves[WAVES-1].push('boss');
  return waves;
}
/** 집의 온기: 집이 클수록 넉넉하다. */
export const warmth=level=>4+level*2;
/** 아침 선물: 온기가 많이 남을수록 많다. 다 떨어져도 조금은 받는다. */
export function reward(warm,max,level){
  const left=max>0?warm/max:0,gift={plank:2+level*2};
  if(left>=.5)gift.copper=1+level;
  if(left>=1)gift.crystal=1+Math.floor(level/2);
  return gift;
}
/** 집 단계: 끝낸 집 짓기 부탁 수. */
export const HOUSE_QUESTS=['island-q06','island-q09','island-q10','island-q11'];
export const houseLevel=done=>HOUSE_QUESTS.filter(id=>done.includes(id)).length;
