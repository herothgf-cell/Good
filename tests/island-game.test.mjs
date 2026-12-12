// 모모의 블록 섬의 규칙(화면 없이): 지형, 문제, 한글 글쇠, 퀘스트, 저장.
import test from 'node:test';
import assert from 'node:assert/strict';
import {W,H,T,TILE,ITEMS,SPAWN,BENCH_X,DESK_X,generate,surface,bridgePlan,housePlan,growPlan,HOUSE_CX,planDone,planCount,planNeeds,canMine,mineTime,canPlace,afterMine,diff,applyDiff} from '../games/island/js/world.js';
import {timesProblem,CALC_LEVELS,calcProblem,bundleProblem,patternProblem,labelProblem,reviewProblem,check,nextKind,remainingToday,countProblem,dayKey,josa,LABELS,DAILY_LIMIT} from '../games/island/js/problems.js';
import {strokes,partial,jamoOf,hit,LESSONS,round,score,KEYS,SHIFT} from '../games/island/js/hangul.js';
import {QUESTS,RECIPES,activeQuest,questProgress,canCraft,craft} from '../games/island/js/quests.js';
import {parse,fresh,load,store} from '../games/island/js/save.js';

function rng(seed){let s=seed>>>0;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);}

test('the island is always the same, and the workshop yard is safe to start on',()=>{
  const a=generate(),b=generate();
  assert.deepEqual(a,b);assert.equal(a.length,W*H);
  const feet=surface(Math.floor(SPAWN.x));
  assert.equal(a[feet*W+Math.floor(SPAWN.x)],T.GRASS);assert.equal(a[(feet-1)*W+Math.floor(SPAWN.x)],T.AIR);
  assert.equal(a[20*W+BENCH_X],T.BENCH);assert.equal(a[20*W+DESK_X],T.DESK);
  for(let x=0;x<W;x++)assert.equal(a[(H-1)*W+x],T.BEDROCK,'nobody can dig out of the world');
  const count=t=>a.reduce((n,v)=>n+(v===t?1:0),0);
  assert.ok(count(T.TRUNK)>=25,'enough wood for the tools, the bridge and the house');
  assert.ok(count(T.COPPER)>10&&count(T.CRYSTAL)>10);
});
test('every step on the way from the yard to both ends can be climbed (2 blocks at most)',()=>{
  for(let x=12;x<107;x++){
    if(x>=63&&x<=70)continue; // the water gap is crossed by swimming or by the bridge
    assert.ok(Math.abs(surface(x+1)-surface(x))<=2,`step at ${x}`);
  }
});
test('the bridge and the house plans sit on free cells and the house is a mirror image',()=>{
  const g=generate();
  for(const c of bridgePlan())assert.ok([T.AIR,T.WATER].includes(g[c.y*W+c.x]),`bridge cell ${c.x},${c.y}`);
  const {cells,axis}=housePlan();
  for(const c of cells){
    assert.equal(g[c.y*W+c.x],T.AIR);
    if(c.half==='left')assert.ok(cells.some(o=>o.half==='right'&&o.y===c.y&&o.t===c.t&&o.x-axis===axis-c.x),'mirror cell');
  }
  assert.equal(cells.filter(c=>c.half==='left').length,cells.filter(c=>c.half==='right').length);
  assert.equal(planCount(g,cells),0);assert.equal(planDone(g,cells),false);
  for(const c of cells)g[c.y*W+c.x]=c.t;
  assert.equal(planDone(g,cells),true);
  for(const item of Object.keys(planNeeds(cells)))assert.ok(ITEMS[item].place,'every plan block can be placed by the child');
  assert.ok(g[21*W+cells[0].x]!==T.AIR,'the house stands on the ground');
});
test('tools gate stone and crystal, and better tools are faster',()=>{
  assert.equal(canMine(T.TRUNK,0),true);assert.equal(canMine(T.STONE,0),false);assert.equal(canMine(T.STONE,1),true);
  assert.equal(canMine(T.CRYSTAL,1),false);assert.equal(canMine(T.CRYSTAL,2),true);
  for(const t of [T.AIR,T.WATER,T.BENCH,T.DESK,T.BEDROCK])assert.equal(canMine(t,2),false);
  assert.ok(mineTime(T.STONE,2)<mineTime(T.STONE,1));
  for(const p of Object.values(TILE))if(p.drop)assert.ok(ITEMS[p.drop]);
});
test('blocks are placed next to something, and water flows back into holes at sea level',()=>{
  const g=generate(),y=surface(30);
  assert.equal(canPlace(g,30,y-1),false,'the workbench cell is taken');
  assert.equal(canPlace(g,32,y-1),true);assert.equal(canPlace(g,32,y-5),false,'not in mid-air');
  assert.equal(canPlace(g,66,21),false,'the middle of the gap has nothing to hold on to');
  assert.equal(canPlace(g,64,21),true,'the bridge starts from the bank');
  assert.equal(canPlace(g,66,22),false);
  g[22*W+9]=T.SAND;assert.equal(afterMine(g,9,22),T.WATER);
  assert.equal(afterMine(g,32,10),T.AIR);
});
test('a save keeps only changed cells and ignores bad ones',()=>{
  const base=generate(),g=generate();g[5]=T.PLANK;g[900]=T.BRICK;
  assert.deepEqual(diff(base,g),{5:T.PLANK,900:T.BRICK});
  assert.deepEqual(applyDiff(generate(),{5:T.PLANK,900:T.BRICK}),g);
  assert.deepEqual(applyDiff(generate(),{'-1':3,999999:3,7:99,8:'x',9:1.5}),base);
});

test('calculation levels follow the ladder of plan 03',()=>{
  const r=rng(7);
  for(const level of CALC_LEVELS)for(let i=0;i<200;i++){
    const p=calcProblem(level,r),m=/^(\d+) ([+−]) (\d+|□)(?: − (\d+))? = (\d+|□)$/.exec(p.equation);
    assert.ok(m,p.equation);assert.ok(Number.isInteger(p.answer)&&p.answer>=0&&p.answer<100,p.equation);
    assert.ok(p.hint.length>=2&&p.text.length>5);
    if(level==='C7'){assert.equal(Number(m[1])+Number(m[3])-Number(m[4]),p.answer);continue;}
    const a=Number(m[1]),plus=m[2]==='+';
    if(level==='C6'){assert.equal(m[3],'□');assert.equal(plus?a+p.answer:a-p.answer,Number(m[5]));continue;}
    const b=Number(m[3]);assert.equal(plus?a+b:a-b,p.answer);
    const carry=plus?(a%10)+(b%10)>=10:(a%10)<(b%10);
    if(level==='C1'){assert.ok(b<10&&!carry);}
    if(level==='C2'){assert.ok(b<10&&carry);}
    if(level==='C3'){assert.ok(b>=10&&!carry);}
    if(level==='C4'){assert.ok(plus&&b>=10&&carry);}
    if(level==='C5'){assert.ok(!plus&&b>=10&&carry);}
  }
  assert.equal(calcProblem('nope',r).level,'C3');
});
test('hints end at the answer',()=>{
  const r=rng(3);
  for(const level of ['C1','C2','C3','C4','C5','C7'])for(let i=0;i<100;i++){const p=calcProblem(level,r);assert.ok(p.hint.at(-1).endsWith(`= ${p.answer}`),`${p.equation} / ${p.hint.at(-1)}`);}
});
test('bundle, pattern and label problems have exactly one right choice',()=>{
  const r=rng(11);
  for(let i=0;i<100;i++){
    const b=bundleProblem(r);assert.ok(check(b,b.answer));assert.ok(b.answer===b.tens||b.answer===b.tens*10+b.ones);
    for(const level of [1,2]){
      const p=patternProblem(level,r);
      assert.equal(p.seq.filter(v=>v===null).length,1);assert.equal(p.choices.filter(c=>c===p.answer).length,1);assert.equal(new Set(p.choices).size,3);
      if(level===1)assert.equal(p.seq.at(-1),null);
    }
    const l=labelProblem(LABELS[i%LABELS.length].id,r);
    assert.equal(l.choices.filter(c=>c===l.word).length,1);assert.equal(new Set(l.choices).size,3);
    for(const ch of l.word){const need=l.word.split(ch).length-1;assert.ok(l.letters.filter(x=>x===ch).length>=need);}
  }
  assert.ok(check({answer:'rock'},' Rock '));assert.equal(check({answer:34},'35'),false);
});
test('the same kind of problem does not come twice in a row, and a day has a limit',()=>{
  const r=rng(5);let recent=[];
  for(let i=0;i<50;i++){const k=nextKind(['calc','pattern','bundle'],recent,r);assert.notEqual(k,recent.at(-1));recent=[...recent,k];}
  assert.equal(nextKind(['calc'],['calc'],r),'calc');
  const t=Date.UTC(2026,11,5,3);let log={day:'',count:0};
  assert.equal(remainingToday(log,t),DAILY_LIMIT);
  for(let i=0;i<DAILY_LIMIT;i++)log=countProblem(log,t);
  assert.equal(remainingToday(log,t),0);
  assert.equal(remainingToday(log,t+24*3600*1000),DAILY_LIMIT,'a new Korean day starts again');
  assert.equal(dayKey(Date.UTC(2026,11,5,14,59)),'2026-12-05');assert.equal(dayKey(Date.UTC(2026,11,5,15)),'2026-12-06');
  assert.equal(remainingToday(log,t,0),0);
});
test('a review asks a missed problem again, or an easier one',()=>{
  const missed=[{equation:'47 + 38 = □',answer:85,hint:['a','b'],icon:'🪨'}];
  assert.equal(reviewProblem('C4',missed).equation,'47 + 38 = □');
  assert.equal(reviewProblem('C4',[],rng(1)).level,'C3');assert.equal(reviewProblem('C1',[],rng(1)).level,'C1');
  assert.equal(josa('돌',['을','를']),'돌을');assert.equal(josa('나무',['이','가']),'나무가');
});

test('Hangul is split into the keys of the two-set layout',()=>{
  const keys=t=>strokes(t).map(s=>(s.shift?'⇧':'')+s.code.replace('Key','')).join(' ');
  assert.equal(keys('나무'),'S K A N');
  assert.equal(keys('꽃'),'⇧R H C');
  assert.equal(keys('괜찮'),'R H O S C K S G');
  assert.equal(keys('값'),'R K Q T');
  assert.equal(keys('예 ?'),'D ⇧P Space ⇧Slash');
  assert.deepEqual(jamoOf('ㅁ'),['ㅁ']);
  assert.throws(()=>strokes('a'));
  assert.equal(Object.keys(KEYS).length,26);
  for(const code of Object.keys(SHIFT))assert.ok(KEYS[code]);
});
test('a half-typed syllable shows what the keyboard would show',()=>{
  assert.deepEqual([0,1,2,3,4,5].map(k=>partial('괜',k)),['','ㄱ','고','괘','괜','괜']);
  assert.deepEqual([1,2,3,4].map(k=>partial('값',k)),['ㄱ','가','갑','값']);
  assert.equal(partial('나',1),'ㄴ');assert.equal(partial('.',1),'.');
});
test('a key counts by its place; shift matters only for the doubled letters',()=>{
  const [ss]=strokes('ㅆ'),[s]=strokes('ㅅ'),[m]=strokes('ㅁ');
  assert.equal(hit(ss,'KeyT',true),true);assert.equal(hit(ss,'KeyT',false),false);
  assert.equal(hit(s,'KeyT',false),true);assert.equal(hit(s,'KeyT',true),false,'shift+ㅅ is ㅆ');
  assert.equal(hit(m,'KeyA',true),true,'shift changes nothing on ㅁ');assert.equal(hit(m,'KeyS',false),false);
});
test('every typing stage can be typed, and a round is a shuffled part of it',()=>{
  for(const l of LESSONS){assert.match(l.id,/^t\d{2}$/);for(const item of l.items)assert.ok(strokes(item).length>0);}
  const picked=round(LESSONS[0],8,rng(2));
  assert.equal(picked.length,8);assert.equal(new Set(picked).size,8);for(const p of picked)assert.ok(LESSONS[0].items.includes(p));
  assert.deepEqual(score(90,10,60000),{accuracy:90,speed:90});assert.deepEqual(score(0,0,0),{accuracy:0,speed:0});
});

test('quests come in order and can all be finished with the recipes',()=>{
  const grid=generate(),ctx={mined:{},pick:0,grid};
  assert.equal(activeQuest([]).id,'island-q01');
  assert.equal(questProgress(QUESTS[0],ctx).done,false);
  ctx.mined.wood=9;assert.deepEqual(questProgress(QUESTS[0],ctx),{have:5,need:5,done:true});
  const done=[];
  for(const q of QUESTS){
    if(q.id==='island-q02')ctx.pick=1;if(q.id==='island-q03')ctx.mined.stone=8;if(q.id==='island-q05')ctx.pick=2;
    if(q.plan){const cells=q.plan==='bridge'?bridgePlan():q.plan==='house'?housePlan().cells:growPlan(Number(q.plan.slice(5))).cells;for(const c of cells)grid[c.y*W+c.x]=c.t;}
    if(q.id==='island-q07'){grid[20*W+HOUSE_CX-7]=T.FENCE;grid[20*W+HOUSE_CX+7]=T.FENCE;grid[20*W+HOUSE_CX+8]=T.SNOOZE;}
    if(q.id==='island-q08')ctx.nights=1;if(q.id==='island-q12')ctx.boss=1;
    assert.equal(questProgress(q,ctx).done,true,q.id);done.push(q.id);
  }
  assert.equal(activeQuest(done),null);
  const made=new Set(RECIPES.flatMap(r=>Object.keys(r.out??{})));
  for(const item of Object.keys(planNeeds(housePlan().cells)))assert.ok(made.has(item),`${item} has a recipe`);
});
test('crafting spends the cost, and a solved problem gives half as much again',()=>{
  const plank=RECIPES.find(r=>r.id==='plank'),pick1=RECIPES.find(r=>r.id==='pick1'),pick2=RECIPES.find(r=>r.id==='pick2');
  let inv={wood:2};assert.equal(canCraft(plank,inv,0),true);
  assert.deepEqual(craft(plank,inv,false),{plank:4});assert.deepEqual(inv,{wood:0,plank:4});
  inv={wood:2};assert.deepEqual(craft(plank,inv,true),{plank:6});
  assert.equal(canCraft(pick1,{wood:3,plank:1},0),false);
  inv={wood:3,plank:2};assert.deepEqual(craft(pick1,inv,true),{wood:2});assert.deepEqual(inv,{wood:2,plank:0});
  assert.equal(canCraft(pick1,{wood:9,plank:9},1),false,'a tool is made once');
  assert.equal(canCraft(pick2,{stone:9,wood:9},0),false,'the stone pickaxe needs the wooden one first');
  assert.equal(canCraft(pick2,{stone:9,wood:9},1),true);
});

test('a broken or foreign save becomes a new island, and a good one survives a round trip',()=>{
  for(const bad of [null,'','{','[]','{"v":2}','"x"'])assert.deepEqual(parse(bad),fresh());
  const s=fresh();s.inv={wood:3,nope:9,plank:-2};s.pick=7;s.done=['island-q01','x','island-q01'];s.starQueue=['island-q01','island-t01','chapter-01'];
  s.settings={calc:'C9',limit:99,english:false,sound:false};s.hidden={item:'wood',n:3};s.typing={t01:{speed:120,accuracy:95,clear:true},bad:{}};
  const back=parse(JSON.stringify(s));
  assert.deepEqual(back.inv,{wood:6},'hidden blocks come back with the save');assert.equal(back.pick,3);
  assert.deepEqual(back.done,['island-q01']);assert.deepEqual(back.starQueue,['island-q01','island-t01']);
  assert.deepEqual(back.settings,{calc:'C3',pattern:2,times:true,limit:30,english:false,sound:false,hint:false});
  assert.deepEqual(back.typing,{t01:{speed:120,accuracy:95,clear:true}});assert.equal(back.hidden,null);
  const box=new Map(),storage={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v)};
  assert.equal(store(storage,back),true);assert.deepEqual(load(storage),back);
  assert.deepEqual(load({getItem(){throw new Error('blocked');}}),fresh());
});

import {GEAR,SLOTS,BASE,BAR,stats,equip,unequip,own,barAdd,barSet,barClean,emptyGear} from '../games/island/js/gear.js';
test('gear is worn in its own slot, changes abilities, and taking it off undoes that',()=>{
  const s={owned:[],gear:emptyGear()};
  assert.deepEqual(stats(s.gear),BASE);
  assert.equal(equip(s,'helmet'),false,'not owned yet');
  own(s,'pick1');assert.equal(s.gear.tool,'pick1');assert.equal(stats(s.gear).pick,1);
  own(s,'pick2');assert.equal(s.gear.tool,'pick2','a better pickaxe is put on at once');
  own(s,'pick1');assert.equal(s.gear.tool,'pick2');assert.deepEqual(s.owned,['pick1','pick2']);
  own(s,'helmet');own(s,'apron');own(s,'boots');
  const all=stats(s.gear);
  assert.ok(all.breath>BASE.breath&&all.mine<1&&all.jump>BASE.jump&&all.pick===2);
  assert.equal(unequip(s,'head'),true);assert.equal(stats(s.gear).breath,BASE.breath);assert.equal(unequip(s,'head'),false);
  assert.equal(equip(s,'pick1'),true);assert.equal(stats(s.gear).pick,1);
  assert.equal(unequip(s,'tool'),true);assert.equal(stats(s.gear).pick,0);
  assert.equal(own(s,'sword'),false);assert.equal(unequip(s,'hands'),false);
  for(const g of Object.values(GEAR))assert.ok(SLOTS.some(sl=>sl.id===g.slot));
  assert.deepEqual(stats({tool:'helmet',head:'pick2'}),BASE,'gear in the wrong slot does nothing');
});
test('every piece of gear has one recipe, and it is made only once',()=>{
  for(const id of Object.keys(GEAR))assert.equal(RECIPES.filter(r=>r.gear===id).length,1,id);
  const helmet=RECIPES.find(r=>r.gear==='helmet');
  assert.equal(canCraft(helmet,{glass:3,copper:2},0,[]),true);assert.equal(canCraft(helmet,{glass:3,copper:2},0,['helmet']),false);
  for(const r of RECIPES)for(const k of [...Object.keys(r.cost),...Object.keys(r.out??{}),...Object.keys(r.refund??{})])assert.ok(ITEMS[k],k);
});
test('quick slots take placeable blocks only, swap on move, and refill from the bag',()=>{
  const bar=Array(BAR).fill(null);
  assert.equal(barAdd(bar,'wood'),-1,'wood is a material');
  assert.equal(barAdd(bar,'plank'),0);assert.equal(barAdd(bar,'plank'),0);assert.equal(barAdd(bar,'brick'),1);
  assert.equal(barSet(bar,0,'brick'),true);assert.deepEqual(bar.slice(0,2),['brick','plank']);
  assert.equal(barSet(bar,4,'plank'),true);assert.deepEqual(bar,['brick',null,null,null,'plank']);
  assert.equal(barSet(bar,9,'plank'),false);assert.equal(barSet(bar,1,'copper'),false);
  barClean(bar,{plank:2,sand:1,wood:9});assert.deepEqual(bar,['sand',null,null,null,'plank'],'used-up brick leaves, sand moves in');
  const full=['dirt','sand','plank','brick','glass'];assert.equal(barAdd(full,'lamp'),-1);
});
test('an old save with only a pickaxe level becomes owned, equipped pickaxes',()=>{
  const old=fresh();delete old.gear;delete old.owned;delete old.bar;old.pick=2;old.inv={plank:3,wood:1};old.sel='plank';
  const s=parse(JSON.stringify(old));
  assert.deepEqual(s.owned,['pick1','pick2']);assert.equal(s.gear.tool,'pick2');assert.equal(s.bar[0],'plank');assert.equal(s.sel,'plank');
  s.gear.tool=null;s.owned.push('helmet','nope');s.gear.head='helmet';s.gear.feet='helmet';s.bar=['wood','plank','plank',null,null];
  const back=parse(JSON.stringify(s));
  assert.equal(back.gear.tool,null,'a pickaxe taken off stays off');assert.equal(back.gear.head,'helmet');assert.equal(back.gear.feet,null);
  assert.deepEqual(back.owned,['pick1','pick2','helmet']);assert.deepEqual(back.bar,[null,'plank',null,null,null]);
  assert.deepEqual(parse(JSON.stringify(back)),back);
});

test('house growth plans stack on the first house, mirror left and right, and can be built from recipes',async()=>{
  const first=new Set(housePlan().cells.map(c=>c.x+','+c.y)),seen=new Set(first),made=new Set(RECIPES.flatMap(r=>Object.keys(r.out??{})));
  for(const level of [2,3,4]){
    const plan=growPlan(level);assert.ok(plan.cells.length>=6,`level ${level}`);
    for(const c of plan.cells){
      const key=c.x+','+c.y;assert.ok(!seen.has(key),`level ${level} reuses ${key}`);seen.add(key);
      if(c.half==='left')assert.ok(plan.cells.some(o=>o.half==='right'&&o.y===c.y&&o.t===c.t&&o.x-HOUSE_CX===HOUSE_CX-c.x),'mirror cell');
      assert.ok(c.y<=20&&c.y>=5&&surface(c.x)===21,'on the flat house ground');
    }
    for(const item of Object.keys(planNeeds(plan.cells)))assert.ok(made.has(item),`${item} has a recipe`);
  }
  for(const id of ['ladder','fence','snooze','bell'])assert.ok(made.has(id)&&ITEMS[id].place&&!TILE[ITEMS[id].place].solid,id);
});
test('night defense waves grow gently, never crowd, and the morning gift never takes anything away',async()=>{
  const {MOBS,WAVES,wavePlan,warmth,reward,houseLevel}=await import('../games/island/js/defense.js');
  assert.deepEqual(wavePlan(0,1),[['kong'],['kong','kong'],['kong','kong','kong']],'the first night only has the plain friend');
  for(let nights=0;nights<8;nights++)for(let level=1;level<=4;level++){
    const waves=wavePlan(nights,level);assert.equal(waves.length,WAVES);
    for(const w of waves){assert.ok(w.length>=1&&w.length<=6);for(const k of w)assert.ok(MOBS[k],k);}
    assert.equal(waves.flat().includes('boss'),nights>=2&&level>=2);
    for(const warm of [0,1,warmth(level)]){const gift=reward(warm,warmth(level),level);for(const [k,n] of Object.entries(gift)){assert.ok(ITEMS[k]);assert.ok(n>0);}}
  }
  assert.ok(new Set(wavePlan(4,3).flat()).size>=4,'later nights bring several kinds');
  assert.equal(houseLevel([]),0);assert.equal(houseLevel(['island-q06','island-q09']),2);
  for(const m of Object.values(MOBS))assert.ok(['calc','pattern','bundle','times'].includes(m.prob));
});
test('bundle problems can be solved by hand, and times tables start from meaning at 2',()=>{
  const r=rng(11),views=new Set();
  for(let i=0;i<200;i++){
    const b=bundleProblem(r);views.add(b.view??'read');assert.equal(b.n,b.tens*10+b.ones);
    assert.equal(b.answer,b.view==='tie'?b.tens:b.n);assert.ok(b.ones>=1&&b.ones<=9);
  }
  assert.deepEqual([...views].sort(),['build','read','tie']);
  for(let i=0;i<60;i++){const p=timesProblem(2,0,r);assert.equal(p.dan,2);assert.equal(p.stage,0);assert.equal(p.answer,2*p.k);assert.match(p.equation,/^2( \+ 2)+ = □$/);assert.deepEqual(p.pic,{groups:p.k,per:2});}
  const kinds=new Set();
  for(let i=0;i<200;i++){
    const p=timesProblem(4,i%14,r);assert.ok(p.dan>=2&&p.dan<=4);kinds.add(p.view??'keypad'+p.stage);
    if(p.view==='make'){assert.equal(p.answer,p.k);assert.equal(p.total,p.dan*p.k);}
    else if(p.view==='pattern'){assert.ok(p.choices.includes(p.answer));assert.equal(new Set(p.choices).size,3);assert.equal(Number(p.answer)%p.dan,0);}
    else assert.equal(p.answer,p.dan*p.k);
    assert.ok(check(p,p.answer));assert.equal(p.hint.length,2);
  }
  assert.deepEqual([...kinds].sort(),['keypad0','keypad2','make','pattern']);
  assert.equal(timesProblem(99,0,r).dan<=9,true);assert.equal(timesProblem(-3,0,r).dan,2);
});
