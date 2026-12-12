// 모모의 블록 섬: 지형 데이터와 규칙. 화면과 무관한 순수 모듈이라 Node 테스트에서 그대로 불러 쓴다.
export const W=120,H=44;
export const T={AIR:0,GRASS:1,DIRT:2,STONE:3,TRUNK:4,LEAF:5,SAND:6,WATER:7,COPPER:8,CRYSTAL:9,PLANK:10,BRICK:11,BENCH:12,BEDROCK:13,DESK:14,LAMP:15,GLASS:16,LADDER:17,FENCE:18,SNOOZE:19,BELL:20};
/** solid: 몸이 막힘. hard: 캐는 데 걸리는 초. drop: 얻는 재료. tool: 필요한 곡괭이 단계. */
export const TILE={
  [T.AIR]:{name:'빈칸',solid:false},
  [T.GRASS]:{name:'풀 흙',solid:true,hard:.45,drop:'dirt',tool:0},
  [T.DIRT]:{name:'흙',solid:true,hard:.45,drop:'dirt',tool:0},
  [T.STONE]:{name:'돌',solid:true,hard:1.1,drop:'stone',tool:1},
  [T.TRUNK]:{name:'나무',solid:false,hard:.7,drop:'wood',tool:0},
  [T.LEAF]:{name:'나뭇잎',solid:false,hard:.2,drop:null,tool:0},
  [T.SAND]:{name:'모래',solid:true,hard:.35,drop:'sand',tool:0},
  [T.WATER]:{name:'물',solid:false},
  [T.COPPER]:{name:'구리 돌',solid:true,hard:1.5,drop:'copper',tool:1},
  [T.CRYSTAL]:{name:'수정',solid:true,hard:1.8,drop:'crystal',tool:2},
  [T.PLANK]:{name:'나무판',solid:true,hard:.4,drop:'plank',tool:0},
  [T.BRICK]:{name:'돌벽돌',solid:true,hard:.6,drop:'brick',tool:0},
  [T.BENCH]:{name:'작업대',solid:false},
  [T.BEDROCK]:{name:'바닥 바위',solid:true},
  [T.DESK]:{name:'타자 책상',solid:false},
  [T.LAMP]:{name:'등불',solid:false,hard:.2,drop:'lamp',tool:0},
  [T.GLASS]:{name:'유리',solid:true,hard:.3,drop:'glass',tool:0},
  [T.LADDER]:{name:'사다리',solid:false,hard:.2,drop:'ladder',tool:0},
  [T.FENCE]:{name:'나무 울타리',solid:false,hard:.3,drop:'fence',tool:0},
  [T.SNOOZE]:{name:'졸음 등불',solid:false,hard:.2,drop:'snooze',tool:0},
  [T.BELL]:{name:'친구 종',solid:false,hard:.2,drop:'bell',tool:0},
};
export const ITEMS={
  wood:{name:'나무',icon:'🪵'},stone:{name:'돌',icon:'🪨'},dirt:{name:'흙',icon:'🟫',place:T.DIRT},sand:{name:'모래',icon:'🟨',place:T.SAND},
  copper:{name:'구리',icon:'🟠'},crystal:{name:'수정',icon:'💎'},plank:{name:'나무판',icon:'🟧',place:T.PLANK},brick:{name:'돌벽돌',icon:'🧱',place:T.BRICK},
  glass:{name:'유리',icon:'🔷',place:T.GLASS},lamp:{name:'등불',icon:'🏮',place:T.LAMP},
  ladder:{name:'사다리',icon:'🪜',place:T.LADDER},fence:{name:'나무 울타리',icon:'🚧',place:T.FENCE},snooze:{name:'졸음 등불',icon:'💤',place:T.SNOOZE},bell:{name:'친구 종',icon:'🔔',place:T.BELL},
};
export const SEA=22;          // 물이 시작하는 줄
export const SPAWN={x:32.5,y:19};
export const BENCH_X=30,DESK_X=27,VILLAGER_X=35;
const GAP=[64,70];            // 다리를 놓을 물길 (x 포함 범위)
const HOUSE_X=80;             // 집 설계도 왼쪽 끝

/** 땅 높이(맨 위 단단한 칸의 줄). 숫자가 작을수록 높다. */
export function surface(x){
  if(x<8||x>111)return 27;                               // 바다 밑
  if(x<12)return 27-Math.round((x-8)*1.5);              // 서쪽 모래톱
  if(x>107)return 27-Math.round((111-x)*1.5);
  if(x>=GAP[0]&&x<=GAP[1])return 26;                     // 물길
  if(x>=GAP[0]-3&&x<=GAP[1]+3)return 21;                 // 물길 양쪽 둑 (다리와 같은 높이)
  if(x>=24&&x<=38)return 21;                             // 공방 마당 (평지)
  if(x>=HOUSE_X-2&&x<=HOUSE_X+10)return 21;              // 집터 (평지)
  if(x>=44&&x<=58){const t=(x-44)/14;return 21-Math.round(Math.sin(t*Math.PI)*5);} // 돌 언덕
  if(x>=92&&x<=104){const t=(x-92)/12;return 21-Math.round(Math.sin(t*Math.PI)*6);} // 수정 언덕
  return 21-Math.round(Math.sin(x*.55)*.8+Math.sin(x*.21)*.8);
}
function rnd(x,y){let h=(x*374761393+y*668265263)^0x5bd1e995;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
const TREES=[14,17,20,23,40,42,61,73,76,93,106];

/** 처음 그대로의 섬. 항상 같은 결과가 나온다(저장은 바뀐 칸만 기록). */
export function generate(){
  const g=new Uint8Array(W*H);
  const set=(x,y,t)=>{if(x>=0&&x<W&&y>=0&&y<H)g[y*W+x]=t;};
  for(let x=0;x<W;x++){
    const s=surface(x),beach=x<14||x>105||(x>=GAP[0]-2&&x<=GAP[1]+2);
    const hill=(x>=44&&x<=58)||(x>=92&&x<=104);
    for(let y=0;y<H;y++){
      let t=T.AIR;
      if(y>=H-1)t=T.BEDROCK;
      else if(y>=s){
        const d=y-s;
        if(beach&&d<3)t=T.SAND;
        else if(hill&&s<21)t=d===0&&y>=20?T.GRASS:T.STONE;
        else if(d===0)t=T.GRASS;
        else if(d<4)t=T.DIRT;
        else t=T.STONE;
        if(t===T.STONE){
          const r=rnd(x,y);
          if(y>=25&&r<.07)t=T.COPPER;
          else if(hill&&x>=92&&r<.16)t=T.CRYSTAL;
          else if(y>=33&&r>.93)t=T.CRYSTAL;
        }
      }else if(y>=SEA)t=T.WATER;
      set(x,y,t);
    }
  }
  // 돌 언덕의 작은 동굴
  for(let x=47;x<=54;x++)for(let y=19;y<=20;y++)set(x,y,T.AIR);
  for(let x=52;x<=56;x++)for(let y=21;y<=23;y++)set(x,y,T.AIR);
  set(55,24,T.COPPER);set(57,22,T.COPPER);set(51,21,T.COPPER);
  for(const x of TREES){
    const s=surface(x),h=3+Math.floor(rnd(x,7)*2);
    if(g[s*W+x]!==T.GRASS)continue;
    for(let i=1;i<=h;i++)set(x,s-i,T.TRUNK);
    for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=0;dy++){
      if(Math.abs(dx)===2&&dy===-2)continue;
      const lx=x+dx,ly=s-h+dy;
      if(g[ly*W+lx]===T.AIR)set(lx,ly,T.LEAF);
    }
    set(x,s-h-1,T.LEAF);
  }
  set(BENCH_X,20,T.BENCH);set(DESK_X,20,T.DESK);
  return g;
}

/** 설계도: 놓아야 할 칸의 목록. */
export function bridgePlan(){const cells=[];for(let x=GAP[0];x<=GAP[1];x++)cells.push({x,y:21,t:T.PLANK});return cells;}
/**
 * 집 설계도. 가운데 세로줄을 기준으로 좌우가 같은 모양이다.
 * half:'left' 칸은 설계도에 보이고, 'right' 칸은 아이가 거울처럼 맞춰 놓는다(힌트를 켜면 보인다).
 */
export function housePlan(){
  const rows=[ // 아래에서 위로, 가운데(0)에서 바깥(3)으로
    [T.AIR,T.AIR,T.AIR,T.BRICK],
    [T.AIR,T.AIR,T.AIR,T.BRICK],
    [T.AIR,T.AIR,T.GLASS,T.BRICK],
    [T.PLANK,T.PLANK,T.PLANK,T.PLANK],
    [T.PLANK,T.PLANK,T.AIR,T.AIR],
  ];
  const cx=HOUSE_X+4,cells=[];
  rows.forEach((row,i)=>row.forEach((t,d)=>{
    if(t===T.AIR)return;const y=20-i;
    if(d===0){cells.push({x:cx,y,t,half:'mid'});return;}
    cells.push({x:cx-d,y,t,half:'left'});cells.push({x:cx+d,y,t,half:'right'});
  }));
  return {cells,axis:cx};
}
/**
 * 집 키우기 설계도 (2~4단계). 1단계 집 위와 옆에 덧붙인다. 좌우가 같은 모양이라 왼쪽 반만 보여 준다.
 * 2단계 곁방: 양옆으로 한 칸 방. 3단계 2층: 지붕 위에 방 하나. 4단계 공방 탑: 꼭대기 탑과 등불.
 */
const GROW={
  2:[[5,20,T.BRICK],[5,19,T.GLASS],[5,18,T.BRICK],[4,17,T.PLANK],[5,17,T.PLANK]],
  3:[[3,16,T.BRICK],[3,15,T.GLASS],[3,14,T.BRICK],[0,13,T.PLANK],[1,13,T.PLANK],[2,13,T.PLANK],[3,13,T.PLANK],[0,12,T.PLANK],[1,12,T.PLANK]],
  4:[[1,11,T.BRICK],[1,10,T.GLASS],[1,9,T.BRICK],[0,8,T.PLANK],[1,8,T.PLANK],[0,7,T.LAMP]],
};
export const HOUSE_CX=HOUSE_X+4;
export function growPlan(level){
  const cells=[];
  for(const [d,y,t] of GROW[level]??[]){
    if(d===0){cells.push({x:HOUSE_CX,y,t,half:'mid'});continue;}
    cells.push({x:HOUSE_CX-d,y,t,half:'left'});cells.push({x:HOUSE_CX+d,y,t,half:'right'});
  }
  return {cells,axis:HOUSE_CX,top:Math.min(...cells.map(c=>c.y))};
}
export function planDone(grid,cells){return cells.every(c=>grid[c.y*W+c.x]===c.t);}
export function planCount(grid,cells){return cells.filter(c=>grid[c.y*W+c.x]===c.t).length;}
/** 설계도에 필요한 재료 개수. */
export function planNeeds(cells){const n={};for(const c of cells){const item=TILE[c.t].drop;n[item]=(n[item]??0)+1;}return n;}

export function canMine(tile,pick){const p=TILE[tile];return !!p&&p.hard!==undefined&&pick>=(p.tool??0);}
/** 곡괭이가 좋을수록 빨리 캔다. */
export function mineTime(tile,pick){const p=TILE[tile];return p.hard/(1+pick*.6);}
/** 놓을 수 있는 자리: 빈칸이나 물이고, 옆(위아래 포함)에 무언가 있어야 한다. */
export function canPlace(grid,x,y){
  if(x<0||x>=W||y<1||y>=H-1)return false;
  const t=grid[y*W+x];if(t!==T.AIR&&t!==T.WATER)return false;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=grid[(y+dy)*W+x+dx];if(n!==undefined&&n!==T.AIR&&n!==T.WATER&&n!==T.LEAF)return true;}
  return false;
}
/** 캔 자리가 바다 높이이고 옆이 물이면 물이 다시 찬다. */
export function afterMine(grid,x,y){
  if(y<SEA)return T.AIR;
  for(const dx of [1,-1]){if(grid[y*W+x+dx]===T.WATER)return T.WATER;}
  return grid[(y-1)*W+x]===T.WATER?T.WATER:T.AIR;
}
/** 저장용: 처음 섬과 달라진 칸만. */
export function diff(base,grid){const d={};for(let i=0;i<grid.length;i++)if(grid[i]!==base[i])d[i]=grid[i];return d;}
export function applyDiff(grid,d){if(d&&typeof d==='object')for(const [k,v] of Object.entries(d)){const i=Number(k);if(Number.isInteger(i)&&i>=0&&i<grid.length&&TILE[v]&&Number.isInteger(v))grid[i]=v;}return grid;}
