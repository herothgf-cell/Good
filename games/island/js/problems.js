// 게임 안의 짧은 문제. 모두 순수 함수이고 rng(0 이상 1 미만)를 받아 테스트에서 고정할 수 있다.
export const CALC_LEVELS=['C1','C2','C3','C4','C5','C6','C7'];
export const LEVEL_NOTE={C1:'두 자리 ± 한 자리',C2:'두 자리 ± 한 자리 (받아올림·내림)',C3:'두 자리 ± 두 자리',C4:'두 자리 + 두 자리 (받아올림)',C5:'두 자리 − 두 자리 (받아내림)',C6:'섞어서, □ 찾기',C7:'세 수 계산'};
const int=(rng,lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
const pick=(rng,list)=>list[Math.floor(rng()*list.length)];
export function shuffle(rng,list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const THINGS=[['나무','🪵'],['돌','🪨'],['흙','🟫'],['모래','🟨'],['나무판','🟧']];
/** 받침이 있으면 '을/이/은', 없으면 '를/가/는'. */
export function josa(word,pair){const c=word.charCodeAt(word.length-1);const has=c>=0xac00&&c<=0xd7a3&&(c-0xac00)%28!==0;return word+(has?pair[0]:pair[1]);}

function pairFor(level,rng){
  // [a, b, op] : 결과는 항상 0~99 사이
  for(let guard=0;guard<200;guard++){
    let a,b,op;
    if(level==='C1'||level==='C2'){
      op=rng()<.5?'+':'-';a=int(rng,11,89);b=int(rng,2,9);
      const carry=op==='+'?(a%10)+b>=10:(a%10)<b;
      if(carry!==(level==='C2'))continue;
    }else if(level==='C3'){
      op=rng()<.5?'+':'-';a=int(rng,21,88);b=int(rng,11,67);
      if(op==='+'?((a%10)+(b%10)>=10):((a%10)<(b%10)))continue;
    }else if(level==='C4'){op='+';a=int(rng,15,78);b=int(rng,13,68);if((a%10)+(b%10)<10)continue;}
    else {op='-';a=int(rng,31,96);b=int(rng,13,68);if((a%10)>=(b%10))continue;}
    const r=op==='+'?a+b:a-b;
    if(r<1||r>99||(op==='-'&&b>=a))continue;
    return [a,b,op];
  }
  return [34,5,'+'];
}
function calcHint(a,b,op){
  const r=op==='+'?a+b:a-b,o=a%10;
  if(b<10){
    if(op==='+'){
      const to=10-o;
      return o+b>=10&&to<b?[`먼저 10을 채워: ${a} + ${to} = ${a+to}`,`남은 만큼 더해: ${a+to} + ${b-to} = ${r}`]:[`낱개끼리 더해: ${o} + ${b} = ${o+b}`,`십의 자리와 합쳐: ${a-o} + ${o+b} = ${r}`];
    }
    if(o>=b)return [`낱개끼리 빼: ${o} − ${b} = ${o-b}`,`십의 자리와 합쳐: ${a-o} + ${o-b} = ${r}`];
    return o===0?[`${a}에서 10을 꺼내: 10 − ${b} = ${10-b}`,`남은 것과 합쳐: ${a-10} + ${10-b} = ${r}`]:[`먼저 낱개만큼 빼: ${a} − ${o} = ${a-o}`,`남은 만큼 더 빼: ${a-o} − ${b-o} = ${r}`];
  }
  const bt=b-(b%10),bo=b%10;
  if(bo===0)return [`십끼리 계산해: ${a} ${op==='+'?'+':'−'} ${b}`,`${a} ${op==='+'?'+':'−'} ${b} = ${r}`];
  return op==='+'?[`먼저 십을 더해: ${a} + ${bt} = ${a+bt}`,`그다음 낱개를 더해: ${a+bt} + ${bo} = ${r}`]:[`먼저 십을 빼: ${a} − ${bt} = ${a-bt}`,`그다음 낱개를 빼: ${a-bt} − ${bo} = ${r}`];
}
/** 계산 문제. 이야기는 캐고 만드는 일에서 가져온다. */
export function calcProblem(level,rng=Math.random){
  if(!CALC_LEVELS.includes(level))level='C3';
  const [name,icon]=pick(rng,THINGS);
  if(level==='C7'){
    const [a,b]=pairFor('C4',rng),c=int(rng,3,9),answer=a+b-c;
    return {kind:'calc',level,icon,answer,equation:`${a} + ${b} − ${c} = □`,
      text:`${josa(name,['을','를'])} ${a}개 캐고, ${b}개를 더 캤어. 그중 ${c}개를 썼어. 지금 몇 개일까?`,
      hint:[`먼저 앞의 둘을 더해: ${a} + ${b} = ${a+b}`,`그다음 빼: ${a+b} − ${c} = ${answer}`]};
  }
  const base=level==='C6'?pick(rng,['C3','C4','C5']):level,[a,b,op]=pairFor(base,rng),r=op==='+'?a+b:a-b;
  if(level==='C6'){
    if(op==='+')return {kind:'calc',level,icon,answer:b,equation:`${a} + □ = ${r}`,
      text:`${josa(name,['이','가'])} ${r}개 필요해. 지금 ${a}개 있어. 몇 개 더 캐야 할까?`,
      hint:[`큰 수에서 작은 수를 빼면 돼: ${r} − ${a}`,...calcHint(r,a,'-')]};
    return {kind:'calc',level,icon,answer:b,equation:`${a} − □ = ${r}`,
      text:`${josa(name,['이','가'])} ${a}개 있었는데, 쓰고 나니 ${r}개 남았어. 몇 개를 썼을까?`,
      hint:[`큰 수에서 작은 수를 빼면 돼: ${a} − ${r}`,...calcHint(a,r,'-')]};
  }
  return {kind:'calc',level,icon,answer:r,equation:`${a} ${op==='+'?'+':'−'} ${b} = □`,
    text:op==='+'?`${josa(name,['을','를'])} ${a}개 캤고, ${b}개를 더 캤어. 모두 몇 개일까?`:`${josa(name,['이','가'])} ${a}개 있었는데 ${b}개를 썼어. 몇 개 남았을까?`,
    hint:calcHint(a,b,op)};
}
/**
 * 묶어 세기: 10개 묶음과 낱개. 아이가 직접 만져서 맞춘다.
 * view 'tie': 흩어진 것을 10개씩 묶는다(답: 묶음 수). 'build': 묶음과 낱개를 담아 수를 만든다(답: 그 수).
 * view 없음: 묶인 그림을 보고 모두 몇 개인지 센다.
 */
export function bundleProblem(rng=Math.random){
  const tens=int(rng,2,5),ones=int(rng,1,9),n=tens*10+ones,[name,icon]=pick(rng,THINGS.slice(0,2));
  const count=Array.from({length:tens},(_,i)=>(i+1)*10).join(', '),r=rng();
  if(r<.4)return {kind:'bundle',view:'tie',icon,tens,ones,n,answer:tens,equation:`${n}개 → 10개 묶음 □개, 낱개 ${ones}개`,
    text:`${josa(name,['이','가'])} ${n}개 흩어져 있어. "10개 묶기"를 눌러서 묶을 수 있는 만큼 묶어 줘!`,
    hint:[`10개가 모이면 묶음 하나야. 더 묶을 수 있는지 봐`,`${count} 까지 묶을 수 있어. 묶음은 ${tens}개, 남는 낱개는 ${ones}개`]};
  if(r<.75)return {kind:'bundle',view:'build',icon,tens,ones,n,answer:n,equation:`10개 묶음 ${tens}개 + 낱개 ${ones}개 = □`,
    text:`${josa(name,['이','가'])} ${n}개 필요해. 묶음(10개)과 낱개를 담아서 ${n}개를 만들어 줘!`,
    hint:[`${n}의 앞 숫자 ${tens}은 묶음 수, 뒤 숫자 ${ones}은 낱개 수야`,`묶음 ${tens}개(${tens*10}개)와 낱개 ${ones}개를 담아 봐`]};
  return {kind:'bundle',icon,tens,ones,n,answer:n,pic:{tens,ones,tied:true},equation:`10개 묶음 ${tens}개 + 낱개 ${ones}개 = □`,
    text:`${name} 묶음 하나에는 10개가 들어 있어. 그림의 ${josa(name,['은','는'])} 모두 몇 개일까?`,
    hint:[`묶음을 10씩 세어 봐: ${count}`,`낱개를 더해: ${tens*10} + ${ones} = ${n}`]};
}
/**
 * 구구단: 2단부터, 뜻을 먼저 익힌다. solved는 지금 단에서 맞힌 횟수.
 * 0~2번: 같은 수 묶음 그림을 보고 거듭 더하기. 3~5번: 접시를 직접 놓아 만들기, 뛰어 세기.
 * 6번부터: 곱셈식(그림과 함께). 앞 단은 가끔 다시 나온다.
 */
export const TIMES_PASS=12;
export function timesProblem(dan=2,solved=0,rng=Math.random){
  dan=Math.max(2,Math.min(9,Math.floor(dan)||2));
  let d=dan,stage=solved<3?0:solved<6?1:2;
  if(dan>2&&rng()<.25){d=int(rng,2,dan-1);stage=2;}
  const icon=pick(rng,['🍎','🪵','🪨','⭐','🐟']),k=stage===0?int(rng,2,5):stage===1?int(rng,2,6):int(rng,1,9),total=d*k;
  const add=Array(k).fill(d).join(' + '),skip=Array.from({length:k},(_,i)=>d*(i+1)).join(', ');
  const base={kind:'times',dan:d,k,icon,stage},end=n=>[1,3,6,7,8].includes(n%10); // 숫자를 읽었을 때 받침이 있는지
  if(stage===0)return {...base,answer:total,pic:{groups:k,per:d},equation:`${add} = □`,
    text:`${icon} ${d}개씩 ${k}묶음이 있어. 모두 몇 개일까?`,hint:[`${d}씩 뛰어 세어 봐: ${skip}`,`${add} = ${total}. 이걸 ${d} × ${k} 라고 써`]};
  if(stage===1&&rng()<.6)return {...base,view:'make',answer:k,total,equation:`${d} × □ = ${total}`,
    text:`한 접시에 ${icon} ${d}개씩! "접시 놓기"를 눌러서 모두 ${total}개가 되게 해 줘.`,hint:[`접시를 놓을 때마다 ${d}씩 늘어나: ${skip}`,`접시 ${k}개면 ${total}개야. ${d} × ${k} = ${total}`]};
  if(stage===1){
    const seq=Array.from({length:5},(_,i)=>d*(i+1)),hole=int(rng,2,4),answer=seq[hole];
    const wrong=shuffle(rng,[answer+1,answer-1,answer+d+1,answer-2].filter(v=>v>0&&!seq.includes(v))).slice(0,2);
    return {...base,view:'pattern',numbers:true,seq:seq.map((v,i)=>i===hole?null:String(v)),choices:shuffle(rng,[answer,...wrong]).map(String),answer:String(answer),
      text:`${d}씩 뛰어 세고 있어. 빈칸에 들어갈 수는?`,hint:[`앞의 수에 ${d}${end(d)?'을':'를'} 더해 봐`,`${seq[hole-1]} + ${d} = ${answer}`]};
  }
  return {...base,answer:total,pic:k<=6?{groups:k,per:d}:null,equation:`${d} × ${k} = □`,
    text:`${d} × ${k}${end(k)?'은':'는'} "${d}개씩 ${k}묶음"이야. 모두 몇 개일까?`,hint:[`${d}씩 ${k}번 뛰어 세어 봐: ${skip}`,`${add} = ${total}`]};
}
const RULES=[[0,1],[0,0,1],[0,1,1],[0,1,2]];
const RULES4=[[0,0,1,1],[0,1,0,2],[0,1,2,1],[0,0,1,2],[0,1,2,2]];
const BLOCKS=['🟧','🧱','🟫','🟨','🔷','🟩'];
/** 수 규칙: 같은 만큼 커지거나 작아진다. 3단계는 두 가지 걸음이 번갈아 나온다. */
function numberPattern(level,rng){
  const len=6,down=rng()<.3;let seq,unit;
  if(level>=3){
    const a=int(rng,1,4),b=a+int(rng,1,4),start=int(rng,1,15);seq=[start];
    for(let i=1;i<len;i++)seq.push(seq[i-1]+(i%2?a:b));
    unit=`${a}만큼, ${b}만큼이 번갈아 커져`;
  }else{
    const step=pick(rng,[2,3,4,5,10]),start=down?step*len+int(rng,1,9):int(rng,1,20);
    seq=Array.from({length:len},(_,i)=>start+(down?-1:1)*step*i);
    unit=`${step}씩 ${down?'작아져':'커져'}`;
  }
  const hole=level>=3?int(rng,2,len-2):len-1,answer=seq[hole];
  const wrong=shuffle(rng,[answer+1,answer-1,answer+2,answer-2,answer+10,answer-10].filter(v=>v>0&&!seq.includes(v)));
  const count=level>=3?4:3;
  return {kind:'pattern',numbers:true,seq:seq.map((v,i)=>i===hole?null:String(v)),choices:shuffle(rng,[answer,...wrong.slice(0,count-1)]).map(String),answer:String(answer),
    text:'수가 규칙대로 놓여 있어. 빈칸에 들어갈 수는?',hint:['옆의 수와 얼마나 차이 나는지 봐',`${unit}`]};
}
/**
 * 무늬 규칙: 빈칸 하나에 들어갈 것 고르기.
 * 1단계: 짧은 무늬, 끝이 빈다. 2단계: 가운데가 비고, 네 칸짜리 무늬와 수 규칙이 섞인다.
 * 3단계: 네 칸짜리 무늬와 번갈아 커지는 수 규칙, 보기 4개.
 */
export function patternProblem(level=1,rng=Math.random){
  if(level>=2&&rng()<(level>=3?.5:.3))return numberPattern(level,rng);
  const rule=pick(rng,level>=3?RULES4:level===2?[...RULES,RULES4[0]]:RULES.slice(0,3)),count=level>=3?4:3,kinds=shuffle(rng,BLOCKS).slice(0,count);
  const len=rule.length*2+(rule.length===2?3:rule.length===3?2:1),seq=Array.from({length:len},(_,i)=>kinds[rule[i%rule.length]]);
  const hole=level>1?int(rng,2,len-2):len-1,answer=seq[hole],used=[...new Set(seq)];
  const choices=shuffle(rng,[...used,...kinds.filter(k=>!used.includes(k))].slice(0,count));
  const shown=seq.map((v,i)=>i===hole?null:v),unit=rule.map(i=>kinds[i]).join('');
  return {kind:'pattern',seq:shown,choices,answer,text:'벽 무늬가 차례대로 되풀이돼. 빈칸에 들어갈 블록은?',
    hint:[`되풀이되는 한 묶음을 찾아봐`,`한 묶음은 ${unit} 이야`]};
}
/** 이름표: 섬의 물건에 붙이는 영어 낱말. (파닉스 짧은 모음 낱말 위주) */
export const LABELS=[
  {id:'log',word:'log',icon:'🪵',ko:'통나무',item:'wood'},{id:'rock',word:'rock',icon:'🪨',ko:'돌',item:'stone'},
  {id:'mud',word:'mud',icon:'🟫',ko:'진흙',item:'dirt'},{id:'sand',word:'sand',icon:'🟨',ko:'모래',item:'sand'},
  {id:'gem',word:'gem',icon:'💎',ko:'보석',item:'crystal'},{id:'box',word:'box',icon:'📦',ko:'상자',item:'plank'},
  {id:'hut',word:'hut',icon:'🛖',ko:'오두막',item:'brick'},{id:'sun',word:'sun',icon:'☀️',ko:'해',item:null},
  {id:'bug',word:'bug',icon:'🐞',ko:'벌레',item:null},{id:'hat',word:'hat',icon:'👒',ko:'모자',item:null},
];
export function labelProblem(id,rng=Math.random){
  const target=LABELS.find(l=>l.id===id)??LABELS[0];
  const near=LABELS.filter(l=>l.id!==target.id).sort((a,b)=>(a.word[0]===target.word[0]?-1:0)-(b.word[0]===target.word[0]?-1:0));
  const others=shuffle(rng,near.slice(0,5)).slice(0,2).map(l=>l.word);
  const extra=shuffle(rng,'abdeghmnoprstu'.split('').filter(c=>!target.word.includes(c))).slice(0,2);
  return {kind:'label',id:target.id,word:target.word,icon:target.icon,ko:target.ko,answer:target.word,
    choices:shuffle(rng,[target.word,...others]),letters:shuffle(rng,[...target.word.split(''),...extra]),
    text:`소리를 듣고 ${target.icon} 이름표를 골라 봐.`,hint:[`첫소리는 "${target.word[0]}" 야`,`${target.word.split('').join(' · ')}`]};
}
export function check(problem,input){return String(input).trim().toLowerCase()===String(problem.answer).toLowerCase();}

export const DAILY_LIMIT=15;
/** 한국 날짜(하루 문제 수를 세는 기준). */
export function dayKey(ms){return new Date(ms+9*3600*1000).toISOString().slice(0,10);}
/** 오늘 더 낼 수 있는 문제 수. */
export function remainingToday(log,now,limit=DAILY_LIMIT){return Math.max(0,limit-(log&&log.day===dayKey(now)?log.count:0));}
export function countProblem(log,now){const day=dayKey(now);return log&&log.day===day?{...log,count:log.count+1}:{day,count:1,recent:log?.recent??[]};}
/**
 * 다음에 낼 문제 종류. 바로 앞에 낸 종류는 피한다(같은 종류가 이어지지 않게).
 * recent: 최근에 낸 종류(오래된 것부터).
 */
export function nextKind(candidates,recent,rng=Math.random){
  const last=recent?.[recent.length-1],open=candidates.filter(k=>k!==last);
  return pick(rng,open.length?open:candidates);
}
/** 복습: 전에 틀렸던 계산이 있으면 그것, 없으면 한 단계 쉬운 계산. */
export function reviewProblem(level,missed,rng=Math.random){
  if(missed?.length){const m=missed[0];if(m&&typeof m.equation==='string'&&Number.isFinite(m.answer))return {...m,kind:'calc',review:true,text:'전에 풀었던 문제야. 다시 한번 해 볼까?'};}
  const i=Math.max(0,CALC_LEVELS.indexOf(level)-1);
  return {...calcProblem(CALC_LEVELS[Math.min(i,4)],rng),review:true};
}
