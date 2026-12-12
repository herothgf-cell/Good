/** Plan 03 (math): calculation ladder C1–C7, thinking (shapes, rules, order) and six inference types.
 * Everything here is deterministic from (track, level, seed). Number-and-shape items are generated and
 * unique by construction; picture-and-word items come from the reviewed banks at the bottom of this file.
 * No timers and no speed anywhere: the level rules only look at how much help a set needed. */
import type {LabStep,LabChoiceStep,LabNumberStep,LabOrderStep,LabVisual} from './learning-lab-content.ts';

export type TrackId='math-ladder'|'math-bundle'|'math-times'|'math-shapes'|'math-rules'|'math-order'|'think-analogy'|'think-odd'|'think-matrix'|'think-symbol'|'think-clue'|'think-why';
export type TrackGroup='calc'|'thinking'|'inference';
export interface TrackInfo {group:TrackGroup;levels:number;start:number;levelNames:readonly string[];/** Questions in one set, when it is not the usual size of the group. */size?:number;}
export const TRACKS:Readonly<Record<TrackId,TrackInfo>>=Object.freeze({
  'math-ladder':{group:'calc',levels:7,start:3,levelNames:['C1 두 자리 ± 한 자리','C2 두 자리 ± 한 자리 (받아올림·내림)','C3 두 자리 ± 두 자리','C4 두 자리 + 두 자리 (받아올림)','C5 두 자리 − 두 자리 (받아내림)','C6 섞기와 □ 찾기','C7 세 수 계산과 문장제']},
  'math-bundle':{group:'calc',levels:6,start:3,size:4,levelNames:['묶음과 낱개로 수 만들기','낱개를 10개씩 묶기','묶어서 더하기 · 두 자리 + 한 자리','묶음 풀어 빼기 · 두 자리 − 한 자리','묶어서 더하기 · 두 자리 + 두 자리','묶음 풀어 빼기 · 두 자리 − 두 자리']},
  'math-times':{group:'calc',levels:11,start:1,levelNames:['2단 · 2개씩 묶어 세기','2단 · 곱셈식으로 쓰기','5단','3단','4단','2~5단 섞기','6단','7단','8단','9단','2~9단 섞기']},
  'math-shapes':{group:'thinking',levels:7,start:1,levelNames:['같은 모양 찾기','보이는 블록 세기','돌려도 같은 모양','빈 곳에 맞는 조각','반 바퀴 돌린 모양','가려진 블록 세기','거울에 비친 모양']},
  'math-rules':{group:'thinking',levels:6,start:1,levelNames:['AB 반복','AAB 반복','가운데 빈칸','규칙 이어 놓기','같은 수만큼 커지기','두 가지 변화 번갈아']},
  'math-order':{group:'thinking',levels:6,start:1,levelNames:['일의 순서 3장','키 순서 · 단서 1개','일의 순서 4장','키 순서 · 단서 2개','일의 순서 5장','키 순서 · 섞인 단서']},
  'think-analogy':{group:'inference',levels:5,start:1,levelNames:['그림 · 보기 2개','그림 · 예 두 개','관계 낱말 고르기','수의 짝','말의 짝']},
  'think-odd':{group:'inference',levels:4,start:1,levelNames:['색이 다른 하나','모양이 다른 하나','종류가 다른 하나','쓰임새가 다른 하나']},
  'think-matrix':{group:'inference',levels:5,start:1,levelNames:['2×2 · 색','2×2 · 모양과 색','2×2 · 개수','3×3 · 모양과 색','3×3 · 모양과 개수']},
  'think-symbol':{group:'inference',levels:4,start:1,levelNames:['단서 1개','단서 2개','단서 3개','단서 3개 · 큰 수']},
  'think-clue':{group:'inference',levels:4,start:1,levelNames:['단서 1개','단서 2개','“아니다” 단서','단서 3개']},
  'think-why':{group:'inference',levels:3,start:1,levelNames:['원인 고르기 · 보기 2개','원인 고르기 · 보기 3개','다음에 일어날 일']},
});
export const TRACK_IDS=Object.freeze(Object.keys(TRACKS)) as readonly TrackId[];
export function isTrack(id:unknown):id is TrackId {return typeof id==='string'&&Object.hasOwn(TRACKS,id);}

export type ColorName='red'|'blue'|'yellow'|'green'|'purple'|'orange';
export type ShapeName='circle'|'square'|'triangle'|'star'|'heart'|'diamond';
export type Cell=[number,number];
/** Small pictures the client draws itself; no image files. */
export type Art=
  |{t:'emoji';v:string;label?:string}
  |{t:'shape';shape:ShapeName;color:ColorName;size?:1|2|3;n?:number}
  |{t:'poly';cells:Cell[];color:ColorName;holes?:Cell[]}
  |{t:'person';face:string;name:string;wear:string[]}
  |{t:'text';v:string};
/** Things the child moves with a finger (plan 03, hands-on). The client keeps the moving state; the server
 * only ever checks the number that comes out of it.
 * - bundle-mat `build`: empty mat, the child lays tens bundles and ones to make the number in the question.
 * - bundle-mat `tie`: loose ones on the mat; ten of them put in the frame become one bundle. `add` tells how
 *   many of the starting pieces belong to the second number of a sum (drawn in a second colour).
 * - bundle-mat `take`: the child moves `take` pieces off the mat and unties a bundle when the ones run out.
 * - group-mat: empty plates; the child fills each with `size` things.
 * - times: `groups` rows of `size`; `aid` rows stay hidden until the first hint. */
export type MatVisual=
  |{kind:'bundle-mat';mode:'build'|'tie'|'take';tens:number;ones:number;take:number;add?:{tens:number;ones:number}}
  |{kind:'group-mat';size:number;groups:number;icon:string;box:string}
  |{kind:'times';size:number;groups:number;icon:string;aid:boolean};
export type ThinkVisual=
  |{kind:'pairs';rows:[Art,Art|null][]}
  |{kind:'tiles';items:(Art|null)[];cols?:number}
  |{kind:'lines';lines:string[]}
  |{kind:'blocks';heights:number[][]}
  |{kind:'scene';icon:string;caption:string};
/** Extra teaching material of a step. `look` is hint ①, the step's `hint` is hint ②, its `explanation` is hint ③. */
export interface ThinkMeta {
  /** Momo names the relation in words. */
  say?:string;
  /** Clues that stay on screen; the child touches each once before answering. */
  clues?:string[];
  look:string;
  /** Which tiles or rows light up for hint ①. */
  focus?:number[];
  /** Worked example, one line per tap. */
  walk:string[];
  /** Asked after a correct answer; never scored. */
  reason?:{prompt:string;options:{id:string;label:string}[];answer:string};
}

export type Rng=(min:number,max:number)=>number;
function shuffled<T>(items:readonly T[],rng:Rng):T[] {
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){const j=rng(0,i);[copy[i],copy[j]]=[copy[j]!,copy[i]!];}
  return copy;
}
/** Korean particle after a number or a Korean word, chosen by how it is read aloud. */
export function josa(word:number|string,withFinal:string,without:string):string {
  if(typeof word==='number')return `${word}${[true,true,false,true,false,false,true,true,true,false][Math.abs(word)%10]?withFinal:without}`;
  const code=word.charCodeAt(word.length-1)-44032;
  return `${word}${code>=0&&code<=11171&&code%28!==0?withFinal:without}`;
}
const pick=<T>(items:readonly T[],rng:Rng):T=>items[rng(0,items.length-1)]!;
function sample<T>(items:readonly T[],count:number,rng:Rng):T[] {return shuffled(items,rng).slice(0,count);}

const COLORS:readonly ColorName[]=['red','blue','yellow','green','purple','orange'];
export const COLOR_WORD:Record<ColorName,string>={red:'빨간',blue:'파란',yellow:'노란',green:'초록',purple:'보라',orange:'주황'};
const SHAPES:readonly ShapeName[]=['circle','square','triangle','star','heart','diamond'];
export const SHAPE_WORD:Record<ShapeName,string>={circle:'동그라미',square:'네모',triangle:'세모',star:'별',heart:'하트',diamond:'마름모'};
export function artLabel(art:Art):string {
  if(art.t==='emoji')return art.label??art.v;
  if(art.t==='text')return art.v;
  if(art.t==='person')return art.name;
  if(art.t==='poly')return `${COLOR_WORD[art.color]} 조각`;
  return `${COLOR_WORD[art.color]} ${SHAPE_WORD[art.shape]}${art.n&&art.n>1?` ${art.n}개`:''}`;
}

type Draft<T extends LabStep>=Omit<T,'id'>;
type AnyDraft=Draft<LabChoiceStep>|Draft<LabNumberStep>|Draft<LabOrderStep>;
interface Option {label:string;art?:Art;ok?:boolean;}
/** Shuffles the options and gives them position ids, so an id never tells which one is right. */
function choice(skillId:string,title:string,prompt:string,options:Option[],rng:Rng,rest:{hint:string;explanation:string;visual?:LabVisual;think:ThinkMeta}):Draft<LabChoiceStep> {
  const mixed=shuffled(options,rng).map((option,index)=>({id:`o${index+1}`,label:option.label,...(option.art?{art:option.art}:{}),ok:option.ok===true}));
  const answer=mixed.find(option=>option.ok)!.id;
  return {kind:'choice',skillId,title,prompt,context:'changed',options:mixed.map(({ok:_ok,...option})=>option),answer,...rest};
}
function numeric(skillId:string,title:string,prompt:string,answer:number,rest:{hint:string;explanation:string;visual?:LabVisual;think:ThinkMeta}):Draft<LabNumberStep> {
  return {kind:'number',format:'integer',skillId,title,prompt,context:'symbolic',answer:String(answer),...rest};
}
function reasonOf(prompt:string,right:string,wrong:string[],rng:Rng):NonNullable<ThinkMeta['reason']> {
  const options=shuffled([{label:right,ok:true},...wrong.map(label=>({label,ok:false}))],rng).map((option,index)=>({id:`r${index+1}`,...option}));
  return {prompt,options:options.map(({id,label})=>({id,label})),answer:options.find(option=>option.ok)!.id};
}

// ───────────────────────── Calculation ladder ─────────────────────────
type Calc={a:number;b:number;add:boolean;regroup:boolean};
function calcPair(level:number,rng:Rng,add:boolean):Calc {
  const oneDigit=level<=2,regroup=level===2||level===4||level===5;
  const pairs:[number,number][]=[];
  for(let a=11;a<=98;a++)for(let b=oneDigit?2:11;b<=(oneDigit?9:88);b++){
    if(add?a+b>99:a-b<(oneDigit?10:1))continue;
    if(a%10===0||(!oneDigit&&b%10===0))continue;
    if((add?a%10+b%10>=10:a%10<b%10)===regroup)pairs.push([a,b]);
  }
  const [a,b]=pick(pairs,rng);
  return {a,b,add,regroup};
}
function calcText({a,b,add,regroup}:Calc):{hint:string;explanation:string;look:string;walk:string[]} {
  const ones=add?a%10+b%10:regroup?a%10+10-b%10:a%10-b%10,answer=add?a+b:a-b;
  if(add)return {
    look:'일의 자리 숫자 두 개를 먼저 봐요.',
    hint:`일의 자리끼리 더하면 ${a%10} + ${b%10} = ${ones}.${regroup?' 10이 넘으면 일 10개를 십 하나로 바꿔요.':''}`,
    explanation:`일의 자리: ${a%10} + ${b%10} = ${ones}. ${regroup?'일 10개를 십 하나로 바꾸고 ':''}십의 자리까지 더하면 ${a} + ${b} = ${answer}.`,
    walk:[`일의 자리부터 봐요. ${a%10} + ${b%10} = ${ones}.`,regroup?`10이 넘었어요. 일 10개를 십 하나로 바꾸고 ${josa(ones-10,'을','를')} 남겨요.`:`10을 넘지 않으니 일의 자리에 ${josa(ones,'을','를')} 써요.`,`이제 십의 자리를 더해요. ${a} + ${b} = ${answer}.`],
  };
  return {
    look:'일의 자리 숫자 두 개를 먼저 봐요. 위의 수에서 뺄 수 있나요?',
    hint:regroup?`${a%10}에서 ${josa(b%10,'을','를')} 뺄 수 없어요. 십 하나를 일 10개로 바꾸면 ${a%10+10} − ${b%10} = ${ones}.`:`일의 자리끼리 빼면 ${a%10} − ${b%10} = ${ones}.`,
    explanation:`${regroup?`십 하나를 일 10개로 바꾸면 ${a%10+10} − ${b%10} = ${ones}. `:`일의 자리: ${a%10} − ${b%10} = ${ones}. `}십의 자리도 빼면 ${a} − ${b} = ${answer}.`,
    walk:[`일의 자리부터 봐요. ${a%10}에서 ${josa(b%10,'을','를')} 뺄 수 있을까요?`,regroup?`뺄 수 없어요. 십 하나를 일 10개로 바꿔서 ${a%10+10} − ${b%10} = ${ones}.`:`뺄 수 있어요. ${a%10} − ${b%10} = ${ones}.`,`이제 십의 자리를 빼요. ${a} − ${b} = ${answer}.`],
  };
}
function calcStep(level:number,rng:Rng,index:number):Draft<LabNumberStep> {
  const add=level===4?true:level===5?false:rng(0,1)===0,calc=calcPair(level,rng,add),text=calcText(calc);
  return numeric(`math.ladder.c${level}`,add?'덧셈':'뺄셈',`${calc.a} ${add?'+':'−'} ${calc.b} = ?`,add?calc.a+calc.b:calc.a-calc.b,
    {hint:text.hint,explanation:text.explanation,visual:{kind:'place-value',values:[calc.a,calc.b]},think:{look:text.look,walk:text.walk}});
}
function boxStep(rng:Rng):Draft<LabNumberStep> {
  const calc=calcPair(rng(3,5),rng,rng(0,1)===0),{a,b,add}=calc,total=add?a+b:a-b;
  // 45 + □ = 72 and 63 − □ = 28: the missing part is always the second number.
  return numeric('math.ladder.c6','□ 찾기',`${a} ${add?'+':'−'} □ = ${total}`,b,{
    hint:add?`${total}에서 ${josa(a,'을','를')} 빼면 □를 알 수 있어요.`:`${a}에서 ${josa(total,'을','를')} 빼면 □를 알 수 있어요.`,
    explanation:add?`${total} − ${a} = ${b}. 그래서 □ = ${b}. 확인: ${a} + ${b} = ${total}.`:`${a} − ${total} = ${b}. 그래서 □ = ${b}. 확인: ${a} − ${b} = ${total}.`,
    visual:add?{kind:'bar',parts:[a,null],total,labels:['아는 수','□']}:{kind:'bar',parts:[total,null],total:a,labels:['남은 수','□']},
    think:{look:'전체와 아는 부분이 어느 것인지 그림에서 찾아봐요.',walk:[add?`전체: ${total}, 아는 부분: ${a}.`:`전체: ${a}, 남은 부분: ${total}.`,'전체에서 아는 부분을 빼면 □를 알 수 있어요.',`□ = ${b}.`]}});
}
const STORIES3:readonly ((a:number,b:number,c:number)=>string)[]=[
  (a,b,c)=>`사탕이 ${a}개 있었어요. ${b}개를 더 받고 ${c}개를 먹었어요. 지금 사탕은 몇 개인가요?`,
  (a,b,c)=>`버스에 ${a}명이 타고 있었어요. ${b}명이 더 타고 ${c}명이 내렸어요. 지금 버스에는 몇 명이 있나요?`,
  (a,b,c)=>`블록이 ${a}개 있었어요. ${b}개를 더 가져오고 ${c}개를 친구에게 주었어요. 지금 블록은 몇 개인가요?`,
  (a,b,c)=>`색종이가 ${a}장 있었어요. ${b}장을 더 사고 ${c}장을 썼어요. 지금 색종이는 몇 장인가요?`,
];
function threeStep(rng:Rng,index:number):Draft<LabNumberStep> {
  let a=0,b=0,c=0;
  do{a=rng(12,48);b=rng(11,38);c=rng(3,9);}while(a+b>99||a%10===0||b%10===0);
  const story=index%2===1,total=a+b-c;
  return numeric('math.ladder.c7',story?'짧은 문장제':'세 수 계산',story?pick(STORIES3,rng)(a,b,c):`${a} + ${b} − ${c} = ?`,total,{
    hint:`앞에서부터 차례로 해요. 먼저 ${a} + ${josa(b,'을','를')} 계산해요.`,
    explanation:`${a} + ${b} = ${a+b}. 그리고 ${a+b} − ${c} = ${total}.`,
    visual:{kind:'bar',parts:[a,b],total:null,labels:['처음','더한 수']},
    think:{look:story?'늘어난 수와 줄어든 수를 찾아봐요.':'앞의 두 수를 먼저 봐요.',walk:[`먼저 ${a} + ${b} = ${a+b}.`,`거기에서 ${josa(c,'을','를')} 빼요.`,`${a+b} − ${c} = ${total}.`]}});
}
function ladder(level:number,rng:Rng,index:number):AnyDraft {
  if(level===7)return threeStep(rng,index);
  if(level===6)return index%2===1?boxStep(rng):calcStep(rng(3,5),rng,index);
  return calcStep(level,rng,index);
}

// ───────────────────────── Shapes ─────────────────────────
const norm=(cells:Cell[]):Cell[]=>{const x=Math.min(...cells.map(c=>c[0])),y=Math.min(...cells.map(c=>c[1]));return cells.map(c=>[c[0]-x,c[1]-y] as Cell).sort((p,q)=>p[1]-q[1]||p[0]-q[0]);};
export const rotate=(cells:Cell[],quarters:number):Cell[]=>{let out=cells;for(let i=0;i<((quarters%4)+4)%4;i++)out=out.map(c=>[-c[1],c[0]] as Cell);return norm(out);};
export const mirror=(cells:Cell[]):Cell[]=>norm(cells.map(c=>[-c[0],c[1]] as Cell));
export const polyKey=(cells:Cell[]):string=>norm(cells).map(c=>c.join(',')).join(';');
/** Pieces whose eight turns and flips all look different, so "half turn" and "mirror" have one answer. */
const CHIRAL:readonly Cell[][]=[
  [[0,0],[0,1],[0,2],[1,2]],
  [[1,0],[2,0],[0,1],[1,1],[1,2]],
  [[0,0],[1,0],[0,1],[1,1],[0,2]],
  [[0,0],[0,1],[1,1],[1,2],[1,3]],
  [[1,0],[0,1],[1,1],[1,2],[1,3]],
];
/** Free pieces that differ under every turn and flip; used as wrong pieces for a hole. */
const PIECES:readonly Cell[][]=[
  [[0,0],[1,0],[2,0]],[[0,0],[0,1],[1,1]],[[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[0,1],[0,2],[1,2]],[[1,0],[2,0],[0,1],[1,1]],
];
function sameShape(level:number,rng:Rng):Draft<LabChoiceStep> {
  if(level===1){
    const [shape,other1,other2]=sample(SHAPES,3,rng) as [ShapeName,ShapeName,ShapeName],[c1,c2,c3]=sample(COLORS,3,rng) as [ColorName,ColorName,ColorName];
    return choice('think.shapes.same','같은 모양 찾기','위의 모양과 같은 모양을 찾아요.',[
      {label:artLabel({t:'shape',shape,color:c2}),art:{t:'shape',shape,color:c2,size:1},ok:true},
      {label:artLabel({t:'shape',shape:other1,color:c1}),art:{t:'shape',shape:other1,color:c1,size:3}},
      {label:artLabel({t:'shape',shape:other2,color:c3}),art:{t:'shape',shape:other2,color:c3,size:2}},
    ],rng,{visual:{kind:'tiles',items:[{t:'shape',shape,color:c1,size:3}]},hint:`위의 모양은 ${josa(SHAPE_WORD[shape],'이에요','예요')}. 색과 크기가 달라도 ${josa(SHAPE_WORD[shape],'을','를')} 찾아요.`,
      explanation:`색과 크기는 달라도 모양이 같으면 같은 모양이에요. 답은 ${COLOR_WORD[c2]} ${josa(SHAPE_WORD[shape],'이에요','예요')}.`,
      think:{look:'색은 보지 말고, 테두리가 어떻게 생겼는지 봐요.',focus:[0],walk:['위의 모양의 테두리를 손가락으로 따라가 봐요.','색이 같은 것에 속지 않아요. 모양만 봐요.','크기는 작아도 모양이 같은 것이 답이에요.']}});
  }
  const [base,wrong1,wrong2]=sample(CHIRAL,3,rng) as [Cell[],Cell[],Cell[]],color=pick(COLORS,rng),start=rotate(base,rng(0,3));
  return choice('think.shapes.turned','돌려도 같은 모양','위의 조각을 돌린 것을 찾아요.',[
    {label:'조각 가',art:{t:'poly',cells:rotate(start,rng(0,1)?1:3),color},ok:true},
    {label:'조각 나',art:{t:'poly',cells:rotate(wrong1,rng(0,3)),color}},
    {label:'조각 다',art:{t:'poly',cells:rotate(wrong2,rng(0,3)),color}},
  ],rng,{visual:{kind:'tiles',items:[{t:'poly',cells:start,color}]},hint:'칸이 몇 개인지 세어 봐요. 그다음 머릿속에서 조각을 옆으로 돌려 봐요.',
    explanation:'조각을 돌려도 칸의 수와 붙어 있는 모양은 그대로예요.',
    think:{look:'위의 조각이 몇 칸인지 먼저 세어 봐요.',focus:[0],walk:['위의 조각의 칸을 세어 봐요.','칸의 수가 다른 조각은 답이 아니에요.','남은 조각을 옆으로 돌리면 위의 조각과 똑같아요.']}});
}
function turnOrMirror(flip:boolean,rng:Rng):Draft<LabChoiceStep> {
  const base=rotate(pick(CHIRAL,rng),rng(0,3)),color=pick(COLORS,rng);
  const half=rotate(base,2),mirrored=mirror(base),quarter=rotate(base,1);
  return choice(flip?'think.shapes.mirror':'think.shapes.half-turn',flip?'거울에 비친 모양':'반 바퀴 돌린 모양',flip?'위의 조각을 거울에 비추면 어떤 모양일까요?':'위의 조각을 반 바퀴 돌리면 어떤 모양일까요?',[
    {label:'조각 가',art:{t:'poly',cells:half,color},ok:!flip},
    {label:'조각 나',art:{t:'poly',cells:mirrored,color},ok:flip},
    {label:'조각 다',art:{t:'poly',cells:quarter,color}},
  ],rng,{visual:{kind:'tiles',items:[{t:'poly',cells:base,color}]},
    hint:flip?'거울에서는 왼쪽과 오른쪽이 바뀌어요. 위와 아래는 그대로예요.':'반 바퀴 돌리면 위에 있던 것이 아래로, 왼쪽에 있던 것이 오른쪽으로 가요.',
    explanation:flip?'거울에 비추면 왼쪽과 오른쪽만 서로 바뀌어요.':'반 바퀴 돌리면 위아래와 왼쪽 오른쪽이 모두 바뀌어요.',
    think:{look:'조각에서 튀어나온 칸이 어느 쪽에 있는지 봐요.',focus:[0],walk:['튀어나온 칸이 어느 쪽에 있는지 찾아요.',flip?'거울에서는 그 칸이 반대쪽 옆으로 가요.':'반 바퀴 돌리면 그 칸이 반대쪽 끝으로 가요.','그렇게 생긴 조각이 답이에요.']}});
}
function blocks(hidden:boolean,rng:Rng):Draft<LabNumberStep> {
  let heights:number[][];
  if(hidden){const back=[rng(2,3),rng(2,3),rng(1,3)];heights=[back,back.map(h=>rng(1,Math.max(1,h-1)))];}
  else heights=[Array.from({length:rng(2,4)},()=>rng(1,3))];
  const total=heights.flat().reduce((sum,h)=>sum+h,0),stacks=heights.flat();
  return numeric(hidden?'think.shapes.blocks-hidden':'think.shapes.blocks','쌓기 블록 세기','블록은 모두 몇 개일까요?',total,{visual:{kind:'blocks',heights},
    hint:hidden?'뒤쪽 줄에는 앞 블록에 가려진 블록이 있어요. 위에 블록이 있으면 그 아래에도 꼭 블록이 있어요.':'한 줄씩 아래에서 위로 세어 봐요.',
    explanation:`줄마다 세면 ${stacks.join(' + ')} = ${total}개예요.`,
    think:{look:hidden?'뒤쪽 줄의 높이를 먼저 봐요.':'왼쪽 줄부터 하나씩 봐요.',walk:[hidden?'보이지 않아도 아래에 받치는 블록이 있어요.':'왼쪽 줄부터 아래에서 위로 세어요.',`줄마다 ${stacks.join(', ')}개예요.`,`모두 더하면 ${total}개예요.`]}});
}
function pieceFit(rng:Rng):Draft<LabChoiceStep> {
  const [piece,wrong1,wrong2]=sample(PIECES,3,rng) as [Cell[],Cell[],Cell[]],turned=rotate(piece,rng(0,3)),color=pick(COLORS,rng);
  const w=Math.max(...turned.map(c=>c[0]))+1,h=Math.max(...turned.map(c=>c[1]))+1,W=4,H=3,dx=rng(0,W-w),dy=rng(0,H-h);
  const holes=turned.map(c=>[c[0]+dx,c[1]+dy] as Cell),holeKeys=new Set(holes.map(c=>c.join(',')));
  const cells:Cell[]=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!holeKeys.has(`${x},${y}`))cells.push([x,y]);
  return choice('think.shapes.fit','조각 맞추기','빈 곳에 꼭 맞는 조각은 어느 것일까요?',[
    {label:'조각 가',art:{t:'poly',cells:turned,color:'orange'},ok:true},
    {label:'조각 나',art:{t:'poly',cells:rotate(wrong1,rng(0,3)),color:'orange'}},
    {label:'조각 다',art:{t:'poly',cells:rotate(wrong2,rng(0,3)),color:'orange'}},
  ],rng,{visual:{kind:'tiles',items:[{t:'poly',cells,color,holes}]},hint:`빈 곳은 ${holes.length}칸이에요. 칸이 어떻게 붙어 있는지 봐요.`,
    explanation:`빈 곳은 ${holes.length}칸이고, 같은 모양으로 붙은 조각이 꼭 맞아요.`,
    think:{look:'빈 곳이 몇 칸인지 세어 봐요.',focus:[0],walk:[`빈 곳의 칸을 세어 봐요. ${holes.length}칸이에요.`,'칸의 수가 다른 조각은 맞지 않아요.','칸이 붙은 모양까지 같은 조각이 답이에요.']}});
}
function shapes(level:number,rng:Rng):AnyDraft {
  switch(level){
    case 1:return sameShape(1,rng);
    case 2:return blocks(false,rng);
    case 3:return sameShape(3,rng);
    case 4:return pieceFit(rng);
    case 5:return turnOrMirror(false,rng);
    case 6:return blocks(true,rng);
    default:return turnOrMirror(true,rng);
  }
}

// ───────────────────────── Rules ─────────────────────────
const BEADS:readonly [string,string][]=[['🔴','빨간 구슬'],['🔵','파란 구슬'],['🟡','노란 구슬'],['🟢','초록 구슬'],['🟣','보라 구슬'],['🟧','주황 네모'],['⭐','별'],['🌙','달'],['🍎','사과'],['🍌','바나나']];
const bead=([v,label]:[string,string]):Art=>({t:'emoji',v,label});
function repeatRule(level:number,rng:Rng):Draft<LabChoiceStep> {
  const [a,b,c,d]=sample(BEADS,4,rng) as [[string,string],[string,string],[string,string],[string,string]];
  const unit=level===1?[a,b]:level===2?(rng(0,1)?[a,a,b]:[a,b,b]):[a,b,c];
  const length=level===2?8:level===1?6:8,full=Array.from({length:length+1},(_,i)=>unit[i%unit.length]!);
  if(level===4){
    // "Lay the next two": the answer is a pair, so the child continues the rule instead of spotting one tile.
    const abc=[a,b,c],pair=(x:[string,string],y:[string,string]):Option=>({label:`${x[1]}, ${y[1]}`,art:{t:'emoji',v:x[0]+y[0],label:`${x[1]}, ${y[1]}`}});
    const row=abc.map(u=>u[0]).join(' ');
    return choice('think.rules.extend','규칙 이어 놓기','규칙에 맞게 다음 두 칸에 놓을 것을 골라요.',[{...pair(a,b),ok:true},pair(b,a),pair(c,a)],rng,{
      visual:{kind:'tiles',items:[...abc,...abc].map(bead).concat([null,null] as never[])},hint:`${row} 묶음이 되풀이돼요. 묶음이 끝나면 처음부터 다시 시작해요.`,
      explanation:`${row} 묶음이 되풀이돼요. 다음 두 칸: ${a[0]} ${b[0]}`,
      think:{look:'처음 세 칸이 뒤에서 똑같이 다시 나오는지 봐요.',focus:[0,1,2],walk:['되풀이되는 묶음을 찾아요.',`한 묶음: ${row}`,`묶음이 끝났으니 처음 두 개가 다시 와요: ${a[0]} ${b[0]}`]}});
  }
  const hole=level===3?rng(unit.length,full.length-3):full.length-1,answer=full[hole]!;
  const others=[...new Set(unit.filter(u=>u!==answer))],wrong=[...others,d].slice(0,2);
  return choice(level===1?'think.rules.ab':level===2?'think.rules.aab':'think.rules.middle',level===3?'가운데 빈칸':'반복 규칙','빈칸에 들어갈 것은 무엇일까요?',[{label:answer[1],art:bead(answer),ok:true},...wrong.map(w=>({label:w[1],art:bead(w)}))],rng,{
    visual:{kind:'tiles',items:full.map((item,i)=>i===hole?null:bead(item))},hint:`${unit.map(u=>u[0]).join(' ')} 묶음이 되풀이돼요. 빈칸이 묶음의 몇 번째인지 세어 봐요.`,
    explanation:`${unit.map(u=>u[0]).join(' ')} 묶음이 되풀이돼요. 빈칸에 올 것: ${answer[0]}`,
    think:{look:'처음 몇 칸이 뒤에서 똑같이 다시 나오는지 봐요.',focus:unit.map((_,i)=>i),walk:['되풀이되는 묶음을 찾아요.',`한 묶음: ${unit.map(u=>u[0]).join(' ')}`,`빈칸 차례에 올 것: ${answer[0]}`]}});
}
function numberRule(alternating:boolean,rng:Rng):Draft<LabNumberStep> {
  const first=rng(2,5),second=alternating?first+rng(1,3):first,start=rng(3,30),values=[start];
  for(let j=0;j<5;j++)values.push(values[j]!+(j%2===0?first:second));
  const hole=rng(2,5),answer=values[hole]!,items:(number|null)[]=[...values];items[hole]=null;
  return numeric(alternating?'think.rules.alternating':'think.rules.constant','수 규칙','빈칸에 들어갈 수는 무엇일까요?',answer,{visual:{kind:'sequence',items},
    hint:alternating?`${first} 더하기와 ${second} 더하기가 번갈아 나와요. 빈칸 앞은 어느 차례인지 봐요.`:`앞의 수에 ${first}씩 더해요.`,
    explanation:`${values.join(' → ')}. 빈칸에 올 수: ${answer}`,
    think:{look:'맨 앞의 두 수가 얼마나 차이 나는지 봐요.',walk:[`${values[0]} → ${values[1]}. ${first}만큼 커졌어요.`,alternating?`그다음은 ${second}만큼 커져요. 두 가지가 번갈아 나와요.`:'그다음에도 똑같이 커져요.',`빈칸에 올 수: ${answer}`]}});
}
function rules(level:number,rng:Rng):AnyDraft {return level<=4?repeatRule(level,rng):numberRule(level===6,rng);}

// ───────────────────────── Order ─────────────────────────
const KIDS:readonly [string,string][]=[['민수','👦'],['지호','🧒'],['서아','👧'],['유나','👩'],['시우','🧑'],['하니','👱']];
function storyOrder(count:number,rng:Rng):Draft<LabOrderStep> {
  const story=pick(SEQUENCES.filter(s=>s.length>=count),rng),start=rng(0,story.length-count),cards=story.slice(start,start+count);
  let mixed=shuffled(cards.map((card,i)=>({card,i})),rng);
  if(mixed.every((m,i)=>m.i===i))mixed=[...mixed.slice(1),mixed[0]!];
  const items=mixed.map((m,index)=>({id:`k${index+1}`,label:m.card[1],art:{t:'emoji',v:m.card[0],label:m.card[1]} as Art,at:m.i}));
  return {kind:'order',skillId:`think.order.story${count}`,title:'일의 순서',prompt:'먼저 일어난 일부터 차례로 눌러요.',context:'changed',slots:['먼저','나중'],
    items:items.map(({at:_at,...item})=>item),answer:[...items].sort((p,q)=>p.at-q.at).map(item=>item.id).join(','),
    hint:`맨 처음 일은 “${cards[0]![1]}”예요. 그다음에 무슨 일이 생길까요?`,explanation:cards.map(card=>card[1]).join(' → '),
    think:{look:'가장 먼저 일어난 일 하나만 찾아봐요.',walk:[`맨 처음은 “${cards[0]![1]}”예요.`,`그다음은 “${cards[1]![1]}”예요.`,`마지막은 “${cards[count-1]![1]}”예요.`]}};
}
function heightOrder(level:number,rng:Rng):Draft<LabOrderStep> {
  const count=level===2?2:3,kids=sample(KIDS,count,rng);// kids[0] is the tallest
  const taller=(a:number,b:number)=>`${kids[a]![0]}는 ${kids[b]![0]}보다 커요.`,shorter=(a:number,b:number)=>`${kids[b]![0]}는 ${kids[a]![0]}보다 작아요.`;
  const clues=count===2?[taller(0,1)]:level===4?[taller(0,1),taller(1,2)]:shuffled([rng(0,1)?taller(0,1):shorter(0,1),shorter(1,2)],rng);
  let mixedKids=shuffled(kids.map((kid,i)=>({kid,i})),rng);
  if(mixedKids.every((m,i)=>m.i===i))mixedKids=[...mixedKids.slice(1),mixedKids[0]!];
  const items=mixedKids.map((m,index)=>({id:`k${index+1}`,label:m.kid[0],art:{t:'emoji',v:m.kid[1],label:m.kid[0]} as Art,at:m.i}));
  return {kind:'order',skillId:`think.order.height${count===2?1:level===4?2:3}`,title:'줄 세우기',prompt:'키가 큰 친구부터 차례로 눌러요.',context:'changed',slots:['가장 큰 친구','가장 작은 친구'],
    items:items.map(({at:_at,...item})=>item),answer:[...items].sort((p,q)=>p.at-q.at).map(item=>item.id).join(','),
    hint:`${kids[0]![0]}보다 큰 친구는 없어요. ${kids[0]![0]}가 맨 앞이에요.`,explanation:`큰 순서는 ${kids.map(kid=>kid[0]).join(', ')}예요.`,
    think:{clues,look:'단서를 하나씩 읽고, 큰 친구를 왼쪽에 둔다고 생각해요.',walk:[`단서를 읽어요. ${clues[0]}`,count===2?`그러니까 ${kids[0]![0]}가 앞이에요.`:`${clues[1]} 가운데는 ${kids[1]![0]}예요.`,`큰 순서는 ${kids.map(kid=>kid[0]).join(', ')}예요.`]}};
}
function order(level:number,rng:Rng):AnyDraft {return level%2===1?storyOrder(level===1?3:level===3?4:5,rng):heightOrder(level,rng);}

// ───────────────────────── Inference: analogy ─────────────────────────
function analogy(level:number,rng:Rng):Draft<LabChoiceStep> {
  if(level===4){
    const k=rng(1,5),up=rng(0,1)===0,f=(n:number)=>up?n+k:n-k,[x,y,z]=sample([6,7,8,9,10,11,12,13,14],3,rng) as [number,number,number],answer=f(z);
    const wrong=[...new Set([answer+1,answer-1,up?z-k:z+k,z])].filter(n=>n!==answer&&n>0).slice(0,2),text=(n:number):Art=>({t:'text',v:String(n)});
    const rule=`${k}만큼 ${up?'커져요':'작아져요'}`;
    return choice('think.analogy.number','수의 짝',`${z}의 짝은 어떤 수일까요?`,[{label:String(answer),art:text(answer),ok:true},...wrong.map(n=>({label:String(n),art:text(n)}))],rng,{
      visual:{kind:'pairs',rows:[[text(x),text(f(x))],[text(y),text(f(y))],[text(z),null]]},hint:`${x} → ${f(x)}: 얼마나 달라졌는지 봐요. ${y} → ${f(y)}도 똑같아요.`,explanation:`짝이 될 때마다 ${rule}. ${z} → ${answer}`,
      think:{clues:[`${x} → ${f(x)}`,`${y} → ${f(y)}`],look:'위의 두 짝에서 똑같이 일어난 일을 찾아봐요.',focus:[0,1],walk:[`${x} → ${f(x)}. ${rule}.`,`${y} → ${f(y)}. 똑같이 ${rule}.`,`${z}도 똑같이 하면 ${z} → ${answer}`],
        reason:reasonOf('왜 그럴까요?',`짝이 될 때마다 ${rule}`,[`짝이 될 때마다 ${k+1}만큼 ${up?'커져요':'작아져요'}`],rng)}});
  }
  if(level===5){
    const group=pick(WORD_PAIRS,rng),[example,example2,target]=sample(group.pairs,Math.min(3,group.pairs.length),rng),ask=target??example2!,shown=target?[example!,example2!]:[example!];
    const pool=[...group.pairs.filter(p=>p!==ask&&!shown.includes(p)).map(p=>p[1]),...WORD_PAIRS.filter(g=>g!==group).flatMap(g=>g.pairs.map(p=>p[1]))].filter(w=>w!==ask[1]&&!shown.some(p=>p[1]===w));
    const wrong=[...new Set(pool)].slice(0,2),text=(v:string):Art=>({t:'text',v});
    return choice('think.analogy.word','말의 짝',`“${ask[0]}”의 짝은 무엇일까요?`,[{label:ask[1],art:text(ask[1]),ok:true},...shuffled(wrong,rng).map(w=>({label:w,art:text(w)}))],rng,{
      visual:{kind:'pairs',rows:[...shown.map(p=>[text(p[0]),text(p[1])] as [Art,Art]),[text(ask[0]),null]]},hint:`${shown[0]![0]} → ${shown[0]![1]}. 짝의 이름: ${group.name}`,explanation:`짝의 이름: ${group.name}. 그래서 ${ask[0]} → ${ask[1]}`,
      think:{clues:shown.map(p=>`${p[0]} → ${p[1]}`),look:'위의 짝이 어떤 사이인지 한마디로 말해 봐요.',focus:shown.map((_,i)=>i),walk:[`${shown[0]![0]} → ${shown[0]![1]}. 짝의 이름: ${group.name}`,`“${ask[0]}”에도 똑같은 짝을 찾아요.`,`${ask[0]} → ${ask[1]}`],
        reason:reasonOf('두 낱말은 어떤 짝일까요?',group.name,[pick(WORD_PAIRS.filter(g=>g!==group),rng).name],rng)}});
  }
  const relation=pick(RELATIONS,rng),examples=level===1?1:2,[ask,...shown]=sample(relation.pairs,examples+1,rng) as [Pair,...Pair[]];
  const emoji=(v:string):Art=>({t:'emoji',v}),wrong=sample(relation.wrong,level===1?1:2,rng),named=level<3;
  const other=pick(RELATIONS.filter(r=>r!==relation),rng);
  return choice(`think.analogy.picture${level}`,'짝 관계',ask.ask,[{label:ask.b,art:emoji(ask.b),ok:true},...wrong.map(w=>({label:w,art:emoji(w)}))],rng,{
    visual:{kind:'pairs',rows:[...shown.map(p=>[emoji(p.a),emoji(p.b)] as [Art,Art]),[emoji(ask.a),null]]},hint:shown[0]!.line,explanation:`${ask.line} (짝의 이름: ${relation.name})`,
    think:{...(named?{say:shown[0]!.line}:{}),clues:shown.map(p=>named?p.line:`${p.a} → ${p.b}`),look:'위의 짝에서 화살표 앞과 뒤가 어떤 사이인지 봐요.',focus:shown.map((_,i)=>i),
      walk:[shown[0]!.line,shown[1]?shown[1].line:'아래 짝도 똑같은 사이여야 해요.',ask.line],
      ...(named?{}:{reason:reasonOf('위의 짝은 어떤 짝일까요?',relation.name,[other.name],rng)})}});
}

// ───────────────────────── Inference: odd one out ─────────────────────────
function oddOne(level:number,rng:Rng):Draft<LabChoiceStep> {
  if(level<=2){
    const [shape,otherShape]=sample(SHAPES,2,rng) as [ShapeName,ShapeName],[color,otherColor]=sample(COLORS,2,rng) as [ColorName,ColorName],byColor=level===1;
    const same:Art={t:'shape',shape,color},odd:Art=byColor?{t:'shape',shape,color:otherColor}:{t:'shape',shape:otherShape,color};
    return choice(byColor?'think.odd.color':'think.odd.shape','하나만 달라요','하나만 다른 것을 찾아요.',[{label:artLabel(odd),art:odd,ok:true},...[1,2,3].map(()=>({label:artLabel(same),art:same}))],rng,{
      hint:byColor?'모양은 모두 같아요. 색을 하나씩 봐요.':'색은 모두 같아요. 모양을 하나씩 봐요.',explanation:byColor?`세 개는 ${COLOR_WORD[color]} 색이고 하나만 ${COLOR_WORD[otherColor]} 색이에요.`:`세 개는 ${josa(SHAPE_WORD[shape],'이고','고')} 하나만 ${josa(SHAPE_WORD[otherShape],'이에요','예요')}.`,
      think:{look:'먼저 똑같은 것 세 개를 찾아봐요.',walk:['똑같은 것 세 개를 찾아요.',byColor?'세 개는 색이 같아요.':'세 개는 모양이 같아요.','남은 하나가 다른 것이에요.'],
        reason:reasonOf('왜 그것이 다를까요?',byColor?'색이 달라요':'모양이 달라요',[byColor?'모양이 달라요':'색이 달라요'],rng)}});
  }
  const bank=level===3?KINDS:USES,[group,otherGroup,third]=sample(bank,3,rng) as [Kind,Kind,Kind],same=sample(group.items,3,rng),odd=pick(otherGroup.items,rng),emoji=(v:string):Art=>({t:'emoji',v});
  return choice(level===3?'think.odd.kind':'think.odd.use','하나만 달라요','하나만 다른 것을 찾아요.',[{label:odd,art:emoji(odd),ok:true},...same.map(v=>({label:v,art:emoji(v)}))],rng,{
    hint:`세 개는 모두 ${group.phrase}`,explanation:`세 개는 모두 ${group.phrase} ${odd}만 달라요.`,
    think:{look:'서로 닮은 것 세 개를 먼저 찾아봐요.',walk:['서로 닮은 것 세 개를 찾아요.',`세 개는 모두 ${group.phrase}`,`${odd}만 달라요.`],
      reason:reasonOf('나머지 세 개는 무엇이 같을까요?',`모두 ${group.phrase}`,level===3?[`모두 ${otherGroup.phrase}`]:[`모두 ${otherGroup.phrase}`,`모두 ${third.phrase}`],rng)}});
}

// ───────────────────────── Inference: matrix ─────────────────────────
function matrix(level:number,rng:Rng):Draft<LabChoiceStep> {
  const size=level<=3?2:3,rowShapes=sample(SHAPES,3,rng) as ShapeName[],colColors=sample(COLORS,3,rng) as ColorName[],extraColor=COLORS.find(c=>!colColors.includes(c))!;
  const byCount=level===3||level===5,oneAttribute=level===1;
  const cell=(r:number,c:number):Art=>byCount?{t:'shape',shape:level===3?rowShapes[0]!:rowShapes[r]!,color:level===3?colColors[r]!:colColors[0]!,n:c+1}:{t:'shape',shape:oneAttribute?rowShapes[0]!:rowShapes[r]!,color:colColors[c]!};
  const hr=size===2?1:rng(0,2),hc=size===2?1:rng(1,2),answer=cell(hr,hc),key=(a:Art)=>JSON.stringify(a);
  const candidates:Art[]=[cell(hr,(hc+size-1)%size),cell((hr+size-1)%size,hc),cell((hr+1)%size,(hc+1)%size),byCount?{...answer,n:(answer as {n:number}).n+1} as Art:{...(answer as Extract<Art,{t:'shape'}>),color:extraColor}];
  const wrong=[...new Map(candidates.filter(a=>key(a)!==key(answer)).map(a=>[key(a),a])).values()].slice(0,size===2?2:3);
  const across=byCount?'가로로 보면 개수가 하나씩 늘어요':'가로로 보면 색이 바뀌어요',down=oneAttribute?'세로로 보면 똑같아요':level===3?'세로로 보면 색이 바뀌어요':'세로로 보면 모양이 바뀌어요';
  const items:(Art|null)[]=[];for(let r=0;r<size;r++)for(let c=0;c<size;c++)items.push(r===hr&&c===hc?null:cell(r,c));
  const focus=Array.from({length:size},(_,c)=>hr*size+c);
  return choice(`think.matrix.l${level}`,'빠진 칸 찾기','빈칸에 들어갈 것은 무엇일까요?',[{label:artLabel(answer),art:answer,ok:true},...wrong.map(a=>({label:artLabel(a),art:a}))],rng,{
    visual:{kind:'tiles',items,cols:size},hint:`빈칸이 있는 줄을 가로로 봐요. ${across}.`,explanation:`${across}. ${down}. 빈칸에 올 것: ${artLabel(answer)}`,
    think:{clues:[across,down],look:'빈칸이 있는 가로줄만 먼저 봐요.',focus,walk:[`${across}.`,`${down}.`,`두 가지를 맞추면 빈칸에 올 것: ${artLabel(answer)}`],
      reason:reasonOf('어떤 단서로 알았나요?',across,[byCount?'가로로 보면 개수가 줄어요':'가로로 보면 모두 같은 색이에요'],rng)}});
}

// ───────────────────────── Inference: same symbol, same value ─────────────────────────
function symbol(level:number,rng:Rng):Draft<LabNumberStep> {
  const [A,B,C]=sample(['⭐','🌙','🍀','🔶','💧'],3,rng) as [string,string,string],max=level===4?12:level===1?9:8;
  const a=rng(2,max),b=rng(2,max),c=rng(1,b-1);
  const lines=[`${A} + ${A} = ${a*2}`,`${A} + ${B} = ${a+b}`,level===4?`${B} + ${C} = ${b+c}`:`${B} − ${C} = ${b-c}`].slice(0,Math.min(level,3));
  const target=level===1?A:level===2?B:C,answer=level===1?a:level===2?b:c;
  return numeric(`think.symbol.l${level}`,'같은 모양의 값',`${target} 하나는 얼마일까요?`,answer,{
    hint:`첫째 단서부터 봐요. 같은 수 두 개를 더했어요. ${a} + ${a} = ${a*2}`,
    explanation:[`${A} = ${a}`,...(level>=2?[`${B} = ${a+b} − ${a} = ${b}`]:[]),...(level>=3?[`${C} = ${c}`]:[])].join(', '),
    think:{clues:lines,look:'같은 모양 두 개만 있는 첫째 단서를 봐요.',walk:[`${A} + ${A} = ${a*2}. 그러니까 ${A} = ${a}`,level>=2?`둘째 단서의 ${A} 자리에 ${josa(a,'을','를')} 넣으면 ${B} = ${b}`:'같은 모양은 같은 수예요.',`${target} = ${answer}`]}});
}

// ───────────────────────── Inference: clues ─────────────────────────
type Person={name:string;face:string;hat:boolean;glasses:boolean;item:number};
const ITEMS:readonly [string,string][]=[['🎈','풍선을'],['⚽','공을'],['📕','책을']];
type Attribute='hat'|'glasses'|'item';
type Clue={text:string;attribute:Attribute;test:(p:Person)=>boolean;negative:boolean};
function clueFor(target:Person,attribute:Attribute,negative:boolean,rng:Rng):Clue {
  if(attribute==='hat')return {attribute,negative:!target.hat,text:target.hat?'모자를 썼어요.':'모자를 쓰지 않았어요.',test:p=>p.hat===target.hat};
  if(attribute==='glasses')return {attribute,negative:!target.glasses,text:target.glasses?'안경을 썼어요.':'안경을 쓰지 않았어요.',test:p=>p.glasses===target.glasses};
  if(!negative)return {attribute,negative:false,text:`${ITEMS[target.item]![1]} 들고 있어요.`,test:p=>p.item===target.item};
  const other=pick([0,1,2].filter(i=>i!==target.item),rng);
  return {attribute,negative:true,text:`${ITEMS[other]![1]} 들고 있지 않아요.`,test:p=>p.item!==other};
}
/** Built so that exactly one child fits every clue and no clue can be dropped: for each clue one other child
 * breaks that clue alone. Levels 1–2 use only "has" clues; levels 3–4 always include a "does not" clue. */
function deduce(level:number,rng:Rng):Draft<LabChoiceStep> {
  const count=level<=2?3:4,need=level===1?1:level===4?3:2,positive=level<=2;
  const names=sample(KIDS,count,rng),target:Person={name:names[0]![0],face:names[0]![1],hat:positive||rng(0,1)===1,glasses:positive||rng(0,1)===1,item:rng(0,2)};
  const attributes=sample(['hat','glasses','item'] as const,need,rng);
  let clues=attributes.map(attribute=>clueFor(target,attribute,!positive&&rng(0,1)===1,rng));
  // Levels 3–4 need a "does not" clue: take the hat or the glasses off the target where chance gave none.
  if(!positive&&!clues.some(clue=>clue.negative)){
    const first=attributes[0]!;if(first==='hat')target.hat=false;else if(first==='glasses')target.glasses=false;
    clues=attributes.map((attribute,i)=>clueFor(target,attribute,i===0,rng));
  }
  // Level 3 mixes one "has" clue with one "does not" clue.
  if(level===3&&clues.every(clue=>clue.negative)){
    const last=attributes[need-1]!;if(last==='hat')target.hat=true;else if(last==='glasses')target.glasses=true;
    clues=attributes.map((attribute,i)=>i===need-1?clueFor(target,attribute,false,rng):clues[i]!);
  }
  const breaking=(person:Person,clue:Clue):void=>{
    if(clue.attribute==='hat')person.hat=!target.hat;else if(clue.attribute==='glasses')person.glasses=!target.glasses;
    else person.item=pick([0,1,2].filter(i=>!clue.test({...person,item:i})),rng);
  };
  const others:Person[]=names.slice(1).map(([name,face],i)=>{
    const person:Person={...target,name,face};
    for(const attribute of ['hat','glasses','item'] as const)if(!attributes.includes(attribute)){if(attribute==='item')person.item=rng(0,2);else person[attribute]=rng(0,1)===1;}
    // The first `need` others each break one clue; any further child breaks two (or the only one).
    breaking(person,clues[i%need]!);if(i>=need&&need>1)breaking(person,clues[(i+1)%need]!);
    return person;
  });
  // Two children who break the same clue should still look different.
  const look=(p:Person)=>`${p.hat}${p.glasses}${p.item}`;
  others.forEach((person,i)=>{if(others.slice(0,i).some(earlier=>look(earlier)===look(person))){if(attributes.includes('glasses')&&attributes.includes('hat'))person.item=(person.item+1)%3;else if(attributes.includes('glasses'))person.hat=!person.hat;else person.glasses=!person.glasses;}});
  const people=[target,...others],fits=(list:Clue[])=>people.filter(p=>list.every(c=>c.test(p)));
  if(fits(clues).length!==1||(need>1&&clues.some((_,i)=>fits(clues.filter((__,j)=>j!==i)).length===1)))throw new Error('단서 문제를 만들지 못했어요.');
  const art=(p:Person):Art=>({t:'person',face:p.face,name:p.name,wear:[...(p.hat?['🧢']:[]),...(p.glasses?['👓']:[]),ITEMS[p.item]![0]]});
  const first=fits([clues[0]!]);
  return choice(`think.clue.l${level}`,'단서 추리','단서에 모두 맞는 친구는 누구일까요?',people.map(p=>({label:p.name,art:art(p),ok:p===target})),rng,{
    hint:`첫째 단서에 맞는 친구: ${first.map(p=>p.name).join(', ')}`,explanation:`단서에 모두 맞는 친구는 ${target.name}뿐이에요.`,
    think:{clues:clues.map(c=>c.text),look:'첫째 단서 하나만 보고, 맞지 않는 친구를 먼저 빼요.',walk:[`첫째 단서: ${clues[0]!.text} 맞는 친구는 ${first.map(p=>p.name).join(', ')}.`,clues[1]?`둘째 단서: ${clues[1].text} 남은 친구 중에서 골라요.`:'맞는 친구가 한 명만 남았어요.',`모두 맞는 친구는 ${target.name}예요.`]}});
}

// ───────────────────────── Inference: why ─────────────────────────
function why(level:number,rng:Rng):Draft<LabChoiceStep> {
  const next=level===3,item=pick(next?NEXTS:CAUSES,rng),wrong=level===1?[pick(item.wrong,rng)]:item.wrong;
  const label=(o:[string,string])=>o[1],art=(o:[string,string]):Art=>({t:'emoji',v:o[0],label:o[1]});
  return choice(next?'think.why.next':`think.why.cause${level}`,next?'다음에 일어날 일':'왜 그럴까',next?'다음에 무슨 일이 일어날까요?':'왜 그렇게 됐을까요?',[{label:label(item.right),art:art(item.right),ok:true},...wrong.map(w=>({label:label(w),art:art(w)}))],rng,{
    visual:{kind:'scene',icon:item.scene[0],caption:item.scene[1]},hint:next?`“${item.scene[1]}” 바로 뒤를 머릿속에 그려 봐요.`:`“${item.scene[1]}” 바로 앞에 무슨 일이 있었을지 떠올려 봐요.`,
    explanation:next?`${item.scene[1]} 그러면 ${item.right[1]}`:`${item.right[1]} 그래서 ${item.scene[1]}`,
    think:{clues:[item.scene[1]],look:'그림에서 무슨 일이 일어났는지 먼저 말해 봐요.',walk:[`그림을 봐요. ${item.scene[1]}`,next?'바로 다음에 일어날 일을 생각해요.':'그렇게 되려면 앞에 무슨 일이 있어야 할까요?',item.right[1]]}});
}

// ───────────────────────── Bundles of ten: hands-on ─────────────────────────
const tensOnes=(n:number)=>`10개 묶음 ${Math.floor(n/10)}개와 낱개 ${n%10}개`;
function bundleStep(level:number,rng:Rng):Draft<LabNumberStep> {
  const skillId=`math.bundle.l${level}`;
  if(level===1){
    const t=rng(1,5),o=rng(1,9),n=t*10+o;
    return numeric(skillId,'수 만들기',`묶음과 낱개를 놓아서 ${josa(n,'을','를')} 만들어요.`,n,{visual:{kind:'bundle-mat',mode:'build',tens:0,ones:0,take:0},
      hint:`${josa(n,'은','는')} ${tensOnes(n)}예요.`,explanation:`${tensOnes(n)}를 놓으면 ${josa(n,'이에요','예요')}.`,
      think:{say:'묶음 하나에는 10개가 들어 있어요.',look:'앞의 숫자는 묶음의 수, 뒤의 숫자는 낱개의 수예요.',walk:[`${n}의 앞 숫자는 ${t}. 묶음을 ${t}개 놓아요.`,`뒤 숫자는 ${o}. 낱개를 ${o}개 놓아요.`,`${tensOnes(n)}.`]}});
  }
  if(level===2){
    const n=rng(11,29),m=n%10===0?n+rng(1,9):n,t=Math.floor(m/10),o=m%10;
    return numeric(skillId,'10개씩 묶기','낱개를 10개씩 묶어요. 모두 몇 개일까요?',m,{visual:{kind:'bundle-mat',mode:'tie',tens:0,ones:m,take:0},
      hint:`묶음은 10씩 세고, 남은 낱개를 이어서 세어요. 묶음 ${t}개는 ${t*10}.`,explanation:`10개씩 묶으면 ${tensOnes(m)}. 그래서 ${m}개예요.`,
      think:{say:'낱개를 눌러서 틀에 담아요. 10개가 차면 묶음이 돼요.',look:'묶음이 몇 개 생겼는지 먼저 봐요.',walk:['낱개를 하나씩 눌러 틀에 담아요. 10개가 차면 묶음 하나가 돼요.',`다 묶으면 묶음 ${t}개, 낱개 ${o}개가 남아요.`,`묶음 ${t}개는 ${t*10}, 낱개 ${o}개를 더하면 ${m}.`]}});
  }
  const two=level>=5;
  if(level===3||level===5){
    let a=0,b=0;
    do{a=rng(11,58);b=two?rng(11,38):rng(2,9);}while(a%10===0||b%10===0||a%10+b%10<10||a+b>79);
    const ones=a%10+b%10,sum=a+b;
    return numeric(skillId,'묶어서 더하기',`${a} + ${b} = ?`,sum,{visual:{kind:'bundle-mat',mode:'tie',tens:Math.floor(a/10)+Math.floor(b/10),ones,take:0,add:{tens:Math.floor(b/10),ones:b%10}},
      hint:`낱개는 ${a%10} + ${b%10} = ${ones}개. 10개를 묶으면 묶음 하나가 늘고 낱개 ${ones-10}개가 남아요.`,explanation:`낱개 10개를 묶으면 ${tensOnes(sum)}. 그래서 ${a} + ${b} = ${sum}.`,
      think:{say:'낱개가 10개 넘으면 10개를 묶어요.',look:'낱개가 모두 몇 개인지 먼저 봐요. 10개가 넘나요?',walk:[`낱개를 모으면 ${a%10} + ${b%10} = ${ones}개예요.`,`10개가 넘었어요. 10개를 틀에 담아 묶으면 낱개 ${ones-10}개가 남아요.`,`묶음은 모두 ${Math.floor(sum/10)}개. ${a} + ${b} = ${sum}.`]}});
  }
  let a=0,b=0;
  do{a=rng(21,69);b=two?rng(11,48):rng(2,9);}while(a%10>=b%10||a-b<1||b%10===0);
  const rest=a-b;
  return numeric(skillId,'풀어서 빼기',`${a} − ${b} = ?`,rest,{visual:{kind:'bundle-mat',mode:'take',tens:Math.floor(a/10),ones:a%10,take:b},
    hint:`낱개 ${a%10}개에서 ${b%10}개를 덜 수 없어요. 묶음 하나를 풀면 낱개가 ${a%10+10}개가 돼요.`,explanation:`묶음 하나를 풀어 ${josa(b,'을','를')} 덜어내면 ${tensOnes(rest)}가 남아요. 그래서 ${a} − ${b} = ${rest}.`,
    think:{say:`${b}개를 덜어내요. 낱개가 모자라면 묶음을 눌러 풀어요.`,look:'낱개가 덜어낼 만큼 있는지 먼저 봐요.',walk:[`${a}에서 ${josa(b,'을','를')} 덜어내요. 낱개는 ${a%10}개뿐이에요.`,`묶음 하나를 풀면 낱개가 ${a%10+10}개가 돼요.${two?` 묶음 ${Math.floor(b/10)}개도 덜어내요.`:''}`,`남은 것은 ${tensOnes(rest)}. ${a} − ${b} = ${rest}.`]}});
}

// ───────────────────────── Times tables: groups first, then facts ─────────────────────────
/** The table each level practises; 0 is a mixed level. Order follows the school order of ease: 2, 5, 3, 4, then 6 to 9. */
export const TIMES_DAN:readonly number[]=[2,2,5,3,4,0,6,7,8,9,0];
const GOODS:readonly {icon:string;name:string;box:string}[]=[{icon:'🍎',name:'사과',box:'접시'},{icon:'🍪',name:'쿠키',box:'접시'},{icon:'⚽',name:'공',box:'바구니'},{icon:'🔵',name:'구슬',box:'주머니'},{icon:'🧱',name:'블록',box:'상자'}];
const skip=(d:number,k:number)=>Array.from({length:k},(_,i)=>d*(i+1)).join(', ');
const sumOf=(d:number,k:number)=>Array.from({length:k},()=>d).join(' + ');
type TimesKind='mat'|'skip'|'count'|'sum'|'name'|'fact'|'box'|'story';
function timesItem(kind:TimesKind,d:number,k:number,rng:Rng):Draft<LabNumberStep> {
  const p=d*k,good=pick(GOODS,rng),skillId=`math.times.d${d}.${kind}`,rows:MatVisual={kind:'times',size:d,groups:k,icon:good.icon,aid:true};
  const grouped=`${d}개씩 ${k}묶음`,asSum=k>1?`${sumOf(d,k)} = ${p}`:`${d}`,fact=`${d} × ${k} = ${p}`;
  const walk=[`한 묶음에 ${d}개씩 있어요.`,`묶음마다 뛰어 세면 ${skip(d,k)}.`,`${grouped}은 ${p}개. 곱셈으로 쓰면 ${fact}.`];
  if(kind==='mat')return numeric(skillId,'똑같이 담기',`${good.box} ${k}개에 ${josa(good.name,'을','를')} ${d}개씩 담아요. 모두 몇 개일까요?`,p,{visual:{kind:'group-mat',size:d,groups:k,icon:good.icon,box:good.box},
    hint:`${d}씩 뛰어 세어 봐요: ${skip(d,k)}.`,explanation:`${grouped}은 ${asSum}. 곱셈으로 쓰면 ${fact}.`,
    think:{say:`${good.box}를 눌러서 ${d}개씩 똑같이 담아요.`,look:`${good.box} 하나에 몇 개씩 담는지 봐요.`,walk:[`${good.box} 하나에 ${d}개씩 담아요.`,`${good.box}마다 뛰어 세면 ${skip(d,k)}.`,`${grouped}은 ${p}개. 곱셈으로 쓰면 ${fact}.`]}});
  if(kind==='skip'){
    const values=Array.from({length:6},(_,i)=>d*(i+1)),hole=rng(3,5),items:(number|null)[]=[...values];items[hole]=null;
    return numeric(skillId,'뛰어 세기',`${d}씩 뛰어 세요. 빈칸에 들어갈 수는 무엇일까요?`,values[hole]!,{visual:{kind:'sequence',items},
      hint:`앞의 수에 ${josa(d,'을','를')} 더해요. ${values[hole-1]} + ${d}.`,explanation:`${values.join(', ')}. ${d}씩 커져요.`,
      think:{look:'옆의 수와 얼마나 차이 나는지 봐요.',walk:[`${values[0]}, ${values[1]}. ${d}만큼 커졌어요.`,`계속 ${d}씩 더해요.`,`빈칸 앞의 수 ${values[hole-1]}에 ${josa(d,'을','를')} 더하면 ${values[hole]}.`]}});
  }
  if(kind==='count')return numeric(skillId,'묶어 세기',`${josa(good.name,'이','가')} ${d}개씩 ${k}묶음 있어요. 모두 몇 개일까요?`,p,{visual:{...rows,aid:false},
    hint:`${d}씩 뛰어 세어 봐요: ${skip(d,k)}.`,explanation:`${grouped}은 ${asSum}. 곱셈으로 쓰면 ${fact}.`,think:{look:'한 줄이 한 묶음이에요. 한 줄에 몇 개인지 봐요.',walk}});
  if(kind==='sum')return numeric(skillId,'같은 수 더하기',`${sumOf(d,k)} = ?`,p,{visual:rows,
    hint:`${josa(d,'을','를')} ${k}번 더해요. 뛰어 세면 ${skip(d,k)}.`,explanation:`${asSum}. ${josa(d,'을','를')} ${k}번 더한 것은 ${fact}.`,think:{look:`${josa(d,'이','가')} 몇 번 나오는지 세어 봐요.`,walk:[`${josa(d,'이','가')} ${k}번 나와요.`,`차례로 더하면 ${skip(d,k)}.`,`${asSum}. 곱셈으로 쓰면 ${fact}.`]}});
  if(kind==='name')return numeric(skillId,'곱셈식으로 쓰기',`${sumOf(d,k)} = ${d} × □`,k,{visual:rows,
    hint:`${josa(d,'을','를')} 몇 번 더했는지 세어 봐요.`,explanation:`${josa(d,'을','를')} ${k}번 더했어요. 그래서 ${sumOf(d,k)} = ${d} × ${k}.`,think:{say:`같은 수를 여러 번 더하면 곱셈으로 짧게 쓸 수 있어요.`,look:`${josa(d,'이','가')} 몇 번 나오는지 세어 봐요.`,walk:[`더하는 수는 모두 ${d}예요.`,`${josa(d,'이','가')} ${k}번 나와요.`,`${d} × ${k}. □ = ${k}.`]}});
  if(kind==='box')return numeric(skillId,'□ 찾기',`${d} × □ = ${p}`,k,{visual:rows,
    hint:`${d}씩 뛰어 세다가 ${josa(p,'이','가')} 나오면 멈춰요: ${skip(d,k)}.`,explanation:`${d}씩 ${k}번 뛰어 세면 ${p}. 그래서 □ = ${k}. 확인: ${fact}.`,think:{look:`${d}씩 몇 번 뛰어 세면 ${josa(p,'이','가')} 되는지 봐요.`,walk:[`${d}씩 뛰어 세어요: ${skip(d,k)}.`,`${k}번째에 ${josa(p,'이','가')} 나왔어요.`,`□ = ${k}. 확인: ${fact}.`]}});
  if(kind==='story')return numeric(skillId,'짧은 문장제',`${good.box} ${k}개에 ${josa(good.name,'이','가')} ${d}개씩 들어 있어요. ${josa(good.name,'은','는')} 모두 몇 개일까요?`,p,{visual:rows,
    hint:`${grouped}이에요. 식으로 쓰면 ${d} × ${k}.`,explanation:`${grouped}은 ${fact}. 모두 ${p}개예요.`,think:{look:'한 묶음에 몇 개인지, 묶음이 몇 개인지 찾아봐요.',walk:[`한 ${good.box}에 ${d}개씩, ${good.box}는 ${k}개예요.`,`식으로 쓰면 ${d} × ${k}.`,`${fact}. 모두 ${p}개예요.`]}});
  return numeric(skillId,`${d}단`,`${d} × ${k} = ?`,p,{visual:rows,
    hint:k>=3?`${d} × ${k-1} = ${d*(k-1)}에 ${josa(d,'을','를')} 한 번 더 더해요.`:`${josa(d,'을','를')} ${k}번 더해요.`,explanation:`${d} × ${k}는 ${josa(d,'을','를')} ${k}번 더한 수예요. ${asSum}.`,
    think:{look:`${d}개씩 ${k}묶음을 떠올려 봐요.`,walk:[`${d} × ${k}는 ${d}개씩 ${k}묶음이에요.`,`뛰어 세면 ${skip(d,k)}.`,`${fact}.`]}});
}
function timesStep(level:number,rng:Rng,index:number):Draft<LabNumberStep> {
  const dan=TIMES_DAN[level-1]!;
  if(!dan){
    // Mixed levels: facts of every table learned so far, then one with a box and one story.
    const d=level===6?pick([2,3,4,5],rng):rng(2,9),k=rng(2,9);
    return timesItem(index===3?'box':index===4?'story':'fact',d,k,rng);
  }
  // Filling plates is the idea of multiplying; the number of touches stays small on a phone.
  const few=rng(2,dan<=3?5:dan<=5?3:2),low=rng(2,5),high=rng(6,9);
  if(level===1)return timesItem((['mat','skip','mat','count','sum'] as const)[index]!,dan,index===0?rng(2,3):index===2?rng(4,5):index===3?rng(3,6):index===4?rng(2,4):few,rng);
  if(level===2)return timesItem((['name','fact','fact','fact','story'] as const)[index]!,dan,index===0?rng(2,5):index===1?low:index===2?high:rng(2,9),rng);
  return timesItem((['mat','name','fact','fact',rng(0,1)?'box':'story'] as const)[index]!,dan,index===0?few:index===1?rng(2,5):index===2?low:index===3?high:rng(2,9),rng);
}

/** One set. Calculation: warm-up, three at the level, an easier last one. Thinking: three at the level and an
 * easier last one. Inference: three of one type, the first shown as a worked example by the client. */
export function buildTrackSteps(id:TrackId,level:number,rng:Rng):LabStep[] {
  const info=TRACKS[id];
  if(!Number.isSafeInteger(level)||level<1||level>info.levels)throw new Error('단계를 확인해 주세요.');
  const below=Math.max(1,level-1);
  // The warm-up of the upper rungs is sometimes a C1 or C2 item, so the solid skills stay fresh.
  const plan=id==='math-bundle'?[level,level,level,below]:id==='math-times'?[level,level,level,level,level]:info.group==='calc'?[level>=4&&rng(0,2)===0?rng(1,2):below,level,level,level,below]:info.group==='thinking'?[level,level,level,below]:[level,level,level];
  const make=id==='math-ladder'?ladder:id==='math-bundle'?bundleStep:id==='math-times'?timesStep:id==='math-shapes'?shapes:id==='math-rules'?rules:id==='math-order'?order:id==='think-analogy'?analogy:id==='think-odd'?oddOne:id==='think-matrix'?matrix:id==='think-symbol'?symbol:id==='think-clue'?deduce:why;
  const seen=new Set<string>(),steps:LabStep[]=[];
  plan.forEach((itemLevel,index)=>{
    let draft=make(itemLevel,rng,index);
    // Same question twice in one set teaches nothing; a few redraws are enough for every bank.
    for(let tries=0;tries<12&&seen.has(signature(draft));tries++)draft=make(itemLevel,rng,index);
    seen.add(signature(draft));
    steps.push({...draft,id:`${id}-${index+1}`} as LabStep);
  });
  return steps;
}
function signature(draft:AnyDraft):string {return JSON.stringify([draft.prompt,draft.visual??null,draft.kind==='order'?draft.items.map(item=>item.label).sort():null,draft.kind==='choice'?draft.options.map(o=>o.label).sort():null]);}

// ───────────────────────── Level rules (plan 03 3.1 and 5.1) ─────────────────────────
export interface TrackState {level:number;best:number;sets:number;fresh:boolean;good?:string;low:number;streak:number;model:number;}
export function defaultTrack(id:TrackId):TrackState {const start=TRACKS[id].start;return {level:start,best:start,sets:0,fresh:true,low:0,streak:0,model:0};}
export interface SetOutcome {/** Scored items answered right at the first try with no hint. */independent:number;scored:number;/** A scored item ended with hint ③ or was put off. */usedModel:boolean;}
/** Returns the next state and whether the level moved. Never looks at time taken. */
export function nextTrack(id:TrackId,current:TrackState,outcome:SetOutcome,day:string):{track:TrackState;change:'up'|'down'|null} {
  const info=TRACKS[id],track:TrackState={...current,sets:current.sets+1,fresh:false};
  let change:'up'|'down'|null=null;
  if(info.group==='calc'){
    // Up: two good sets on different days. Down: two weak sets in a row.
    if(outcome.independent>=outcome.scored-1){
      track.low=0;
      if(track.good&&track.good!==day)change='up';else if(!track.good)track.good=day;
    }else if(outcome.independent<=2){track.low++;if(track.low>=2)change='down';}
    else track.low=0;
  }else{
    // Up: three sets in a row with two or more solved without hints. Down: two sets in a row that needed the answer.
    track.streak=outcome.independent>=2?track.streak+1:0;
    track.model=outcome.usedModel?track.model+1:0;
    if(track.streak>=3)change='up';else if(track.model>=2)change='down';
  }
  if(change==='up'&&track.level>=info.levels)change=null;
  if(change==='down'&&track.level<=1)change=null;
  if(change){
    track.level+=change==='up'?1:-1;track.best=Math.max(track.best,track.level);
    track.fresh=true;track.low=0;track.streak=0;track.model=0;delete track.good;
  }else if(track.streak>=3||track.model>=2){track.streak=0;track.model=0;}
  return {track,change};
}

// ───────────────────────── Reviewed banks ─────────────────────────
interface Pair {a:string;b:string;line:string;ask:string;}
interface Relation {name:string;pairs:Pair[];wrong:string[];}
const RELATIONS:readonly Relation[]=[
  {name:'먹는 것',wrong:['⚽','🎩','🚗','🔑','✏️','🧦'],pairs:[
    {a:'🐶',b:'🦴',line:'강아지는 뼈다귀를 먹어요.',ask:'강아지는 무엇을 먹을까요?'},{a:'🐰',b:'🥕',line:'토끼는 당근을 먹어요.',ask:'토끼는 무엇을 먹을까요?'},
    {a:'🐵',b:'🍌',line:'원숭이는 바나나를 먹어요.',ask:'원숭이는 무엇을 먹을까요?'},{a:'🐭',b:'🧀',line:'쥐는 치즈를 먹어요.',ask:'쥐는 무엇을 먹을까요?'},
    {a:'🐼',b:'🎋',line:'판다는 대나무를 먹어요.',ask:'판다는 무엇을 먹을까요?'},{a:'🐱',b:'🐟',line:'고양이는 생선을 먹어요.',ask:'고양이는 무엇을 먹을까요?'}]},
  {name:'사는 곳',wrong:['🍎','🎈','📚','🧤','🥄','⏰'],pairs:[
    {a:'🐦',b:'🪺',line:'새는 둥지에 살아요.',ask:'새는 어디에 살까요?'},{a:'🐟',b:'🌊',line:'물고기는 바다에 살아요.',ask:'물고기는 어디에 살까요?'},
    {a:'🐧',b:'🧊',line:'펭귄은 얼음 위에 살아요.',ask:'펭귄은 어디에 살까요?'},{a:'🐒',b:'🌳',line:'원숭이는 나무 위에 살아요.',ask:'원숭이는 어디에 살까요?'},
    {a:'🐪',b:'🏜️',line:'낙타는 사막에 살아요.',ask:'낙타는 어디에 살까요?'},{a:'🕷️',b:'🕸️',line:'거미는 거미줄에 살아요.',ask:'거미는 어디에 살까요?'}]},
  {name:'몸에 쓰는 곳',wrong:['🍌','🚗','🌙','📚','⚽'],pairs:[
    {a:'🧤',b:'✋',line:'장갑은 손에 껴요.',ask:'장갑은 어디에 낄까요?'},{a:'🧦',b:'🦶',line:'양말은 발에 신어요.',ask:'양말은 어디에 신을까요?'},
    {a:'👓',b:'👀',line:'안경은 눈에 써요.',ask:'안경은 어디에 쓸까요?'},{a:'🎧',b:'👂',line:'헤드폰은 귀에 써요.',ask:'헤드폰은 어디에 쓸까요?'},
    {a:'😷',b:'👄',line:'마스크는 입에 써요.',ask:'마스크는 어디에 쓸까요?'}]},
  {name:'자라면 되는 것',wrong:['🪨','🚲','🧀','☂️','🎈'],pairs:[
    {a:'🐣',b:'🐔',line:'병아리가 자라면 닭이 돼요.',ask:'병아리가 자라면 무엇이 될까요?'},{a:'🌱',b:'🌳',line:'새싹이 자라면 나무가 돼요.',ask:'새싹이 자라면 무엇이 될까요?'},
    {a:'👶',b:'🧑',line:'아기가 자라면 어른이 돼요.',ask:'아기가 자라면 무엇이 될까요?'},{a:'🐛',b:'🦋',line:'애벌레가 자라면 나비가 돼요.',ask:'애벌레가 자라면 무엇이 될까요?'},
    {a:'🌰',b:'🌻',line:'씨앗이 자라면 꽃이 돼요.',ask:'씨앗이 자라면 무엇이 될까요?'}]},
  {name:'도구와 쓰는 곳',wrong:['🐘','🌙','🎈','🍓','🚀','🐢'],pairs:[
    {a:'✂️',b:'📄',line:'가위로 종이를 잘라요.',ask:'가위로 무엇을 자를까요?'},{a:'🔑',b:'🚪',line:'열쇠로 문을 열어요.',ask:'열쇠로 무엇을 열까요?'},
    {a:'🥄',b:'🍲',line:'숟가락으로 국을 먹어요.',ask:'숟가락으로 무엇을 먹을까요?'},{a:'🪥',b:'🦷',line:'칫솔로 이를 닦아요.',ask:'칫솔로 무엇을 닦을까요?'},
    {a:'🧹',b:'🍂',line:'빗자루로 낙엽을 쓸어요.',ask:'빗자루로 무엇을 쓸까요?'},{a:'☂️',b:'🌧️',line:'우산으로 비를 막아요.',ask:'우산으로 무엇을 막을까요?'}]},
  {name:'탈것과 다니는 곳',wrong:['🍞','👕','🧸','🪑','📚'],pairs:[
    {a:'🚗',b:'🛣️',line:'자동차는 길 위를 달려요.',ask:'자동차는 어디를 달릴까요?'},{a:'⛵',b:'🌊',line:'배는 바다 위를 다녀요.',ask:'배는 어디를 다닐까요?'},
    {a:'✈️',b:'☁️',line:'비행기는 하늘을 날아요.',ask:'비행기는 어디를 날까요?'},{a:'🚂',b:'🛤️',line:'기차는 기찻길 위를 달려요.',ask:'기차는 어디를 달릴까요?'},
    {a:'🚀',b:'🪐',line:'로켓은 우주로 날아가요.',ask:'로켓은 어디로 날아갈까요?'}]},
  {name:'날씨와 필요한 것',wrong:['🍕','⚽','🎺','🐠','📎'],pairs:[
    {a:'☀️',b:'🕶️',line:'해가 쨍쨍하면 선글라스를 써요.',ask:'해가 쨍쨍하면 무엇을 쓸까요?'},{a:'🌧️',b:'☂️',line:'비가 오면 우산을 써요.',ask:'비가 오면 무엇을 쓸까요?'},
    {a:'❄️',b:'🧤',line:'눈이 오면 장갑을 껴요.',ask:'눈이 오면 무엇을 낄까요?'},{a:'🌙',b:'🛏️',line:'밤이 되면 침대에서 자요.',ask:'밤이 되면 어디에서 잘까요?'}]},
];
const WORD_PAIRS:readonly {name:string;pairs:[string,string][]}[]=[
  {name:'반대말',pairs:[['크다','작다'],['길다','짧다'],['뜨겁다','차갑다'],['빠르다','느리다'],['높다','낮다']]},
  {name:'움직이는 모습',pairs:[['새','날다'],['물고기','헤엄치다'],['말','달리다'],['달팽이','기어가다']]},
  {name:'몸과 하는 일',pairs:[['눈','보다'],['귀','듣다'],['코','냄새 맡다'],['입','먹다']]},
  {name:'사람과 일하는 곳',pairs:[['의사','병원'],['선생님','학교'],['요리사','식당'],['소방관','소방서']]},
  {name:'때와 하늘',pairs:[['낮','해'],['밤','달']]},
];
interface Kind {phrase:string;items:string[];}
const KINDS:readonly Kind[]=[
  {phrase:'과일이에요.',items:['🍎','🍌','🍇','🍓','🍊']},{phrase:'동물이에요.',items:['🐶','🐱','🐰','🐻','🐯']},
  {phrase:'탈것이에요.',items:['🚗','🚌','🚲','✈️','🚂']},{phrase:'하늘에 있어요.',items:['☀️','🌙','⭐','☁️']},{phrase:'꽃이에요.',items:['🌷','🌻','🌹','🌸']},
];
const USES:readonly Kind[]=[
  {phrase:'글씨를 쓰거나 그릴 때 써요.',items:['✏️','🖍️','🖊️','🖌️']},{phrase:'밥 먹을 때 써요.',items:['🥄','🍴','🥢','🍽️']},
  {phrase:'몸에 입어요.',items:['👕','👖','🧥','👗']},{phrase:'소리를 내는 악기예요.',items:['🎹','🥁','🎺','🎸']},{phrase:'가지고 노는 공이에요.',items:['⚽','🏀','⚾','🎾']},
];
type Scene={scene:[string,string];right:[string,string];wrong:[string,string][]};
const CAUSES:readonly Scene[]=[
  {scene:['🛣️','길이 젖어 있어요.'],right:['🌧️','비가 왔어요.'],wrong:[['☀️','해가 쨍쨍했어요.'],['🌬️','바람이 불었어요.']]},
  {scene:['💧','얼음이 녹아 물이 됐어요.'],right:['☀️','따뜻한 곳에 두었어요.'],wrong:[['❄️','냉동실에 넣었어요.'],['📦','상자에 담았어요.']]},
  {scene:['😭','아이가 울고 있어요.'],right:['🍦','아이스크림을 떨어뜨렸어요.'],wrong:[['🎁','선물을 받았어요.'],['🎈','풍선을 받았어요.']]},
  {scene:['🥀','화분의 꽃이 시들었어요.'],right:['🚱','물을 주지 않았어요.'],wrong:[['💧','물을 잘 줬어요.'],['🪟','창가에 두었어요.']]},
  {scene:['🦷','이가 아파요.'],right:['🍬','사탕을 먹고 이를 안 닦았어요.'],wrong:[['🪥','이를 잘 닦았어요.'],['🥛','우유를 마셨어요.']]},
  {scene:['🌑','방이 깜깜해요.'],right:['🔌','불을 껐어요.'],wrong:[['💡','불을 켰어요.'],['🧸','인형을 놓았어요.']]},
  {scene:['💥','풍선이 터졌어요.'],right:['📌','뾰족한 것에 닿았어요.'],wrong:[['🎀','리본을 달았어요.'],['🤲','살살 안았어요.']]},
  {scene:['🥶','몸이 덜덜 떨려요.'],right:['❄️','추운 날 얇은 옷을 입었어요.'],wrong:[['🧥','두꺼운 옷을 입었어요.'],['☀️','날씨가 따뜻했어요.']]},
  {scene:['👕','옷이 더러워졌어요.'],right:['🟤','진흙에서 놀았어요.'],wrong:[['🧺','옷을 빨았어요.'],['🛍️','새 옷을 샀어요.']]},
  {scene:['😴','낮에 너무 졸려요.'],right:['🌙','밤늦게까지 안 잤어요.'],wrong:[['🛏️','일찍 잤어요.'],['🍚','아침밥을 먹었어요.']]},
  {scene:['🚗','차들이 모두 멈췄어요.'],right:['🔴','빨간불이 켜졌어요.'],wrong:[['🟢','초록불이 켜졌어요.'],['🎵','노래가 나왔어요.']]},
  {scene:['🩹','무릎에 반창고를 붙였어요.'],right:['🤕','넘어져서 다쳤어요.'],wrong:[['😴','낮잠을 잤어요.'],['🍚','밥을 먹었어요.']]},
  {scene:['⛄','눈사람이 작아졌어요.'],right:['☀️','해가 나서 녹았어요.'],wrong:[['❄️','눈이 더 왔어요.'],['🧣','목도리를 둘러 줬어요.']]},
  {scene:['🍞','빵이 까맣게 탔어요.'],right:['🔥','너무 오래 구웠어요.'],wrong:[['🧊','냉장고에 넣었어요.'],['🍯','꿀을 발랐어요.']]},
  {scene:['😊','친구가 활짝 웃어요.'],right:['🎁','선물을 받았어요.'],wrong:[['💔','장난감이 망가졌어요.'],['🤕','넘어졌어요.']]},
  {scene:['🌈','무지개가 떴어요.'],right:['🌦️','비가 온 뒤 해가 났어요.'],wrong:[['🌑','깜깜한 밤이에요.'],['❄️','눈이 펑펑 와요.']]},
];
const NEXTS:readonly Scene[]=[
  {scene:['☁️','하늘에 먹구름이 가득해요.'],right:['🌧️','비가 내려요.'],wrong:[['⛄','눈사람이 생겨요.'],['🌈','바로 무지개가 떠요.']]},
  {scene:['🧊','얼음을 햇볕에 두었어요.'],right:['💧','녹아서 물이 돼요.'],wrong:[['❄️','더 꽁꽁 얼어요.'],['🪨','돌이 돼요.']]},
  {scene:['🌰','심은 씨앗에 물을 줬어요.'],right:['🌱','싹이 나요.'],wrong:[['🪨','씨앗이 돌이 돼요.'],['🔥','흙이 뜨거워져요.']]},
  {scene:['🎈','풍선을 계속 불어요.'],right:['💥','펑 터져요.'],wrong:[['🔽','점점 작아져요.'],['🧱','무거워져요.']]},
  {scene:['🍫','초콜릿을 손에 꼭 쥐고 있어요.'],right:['🫠','녹아서 끈적해져요.'],wrong:[['🧊','꽁꽁 얼어요.'],['📏','길어져요.']]},
  {scene:['🥛','컵을 식탁 끝에 놓고 툭 쳤어요.'],right:['💦','우유가 쏟아져요.'],wrong:[['🥛','컵이 가득 차요.'],['🎈','컵이 둥둥 떠요.']]},
  {scene:['🟢','신호등이 초록불로 바뀌었어요.'],right:['🚶','길을 건너요.'],wrong:[['✋','멈춰서 기다려요.'],['🔙','뒤로 걸어가요.']]},
  {scene:['🕯️','촛불을 후 불었어요.'],right:['💨','불이 꺼져요.'],wrong:[['🔥','불이 커져요.'],['📏','초가 길어져요.']]},
  {scene:['🍦','아이스크림을 오래 들고 있어요.'],right:['💧','녹아서 흘러요.'],wrong:[['🧊','더 딱딱해져요.'],['🎈','커져요.']]},
  {scene:['🛁','욕조의 물마개를 뽑았어요.'],right:['🌀','물이 빠져요.'],wrong:[['🌊','물이 넘쳐요.'],['🧊','물이 얼어요.']]},
  {scene:['🌇','해가 졌어요.'],right:['🌙','밖이 어두워져요.'],wrong:[['☀️','밖이 더 밝아져요.'],['🥵','더 더워져요.']]},
  {scene:['🧦','젖은 양말을 햇볕에 널었어요.'],right:['✨','양말이 말라요.'],wrong:[['💦','더 젖어요.'],['❄️','양말이 얼어요.']]},
  {scene:['🐶','강아지에게 공을 던졌어요.'],right:['🎾','강아지가 공을 쫓아가요.'],wrong:[['😴','강아지가 잠들어요.'],['🐱','강아지가 고양이가 돼요.']]},
  {scene:['⏰','알람이 크게 울려요.'],right:['🥱','잠에서 깨요.'],wrong:[['😴','더 깊이 잠들어요.'],['🌙','밤이 돼요.']]},
];
const SEQUENCES:readonly [string,string][][]=[
  [['🕳️','땅을 파요'],['🌰','씨앗을 넣어요'],['💧','물을 줘요'],['🌱','싹이 나요'],['🌷','꽃이 피어요']],
  [['🌾','밀을 거둬요'],['🥣','반죽을 만들어요'],['🔥','오븐에 구워요'],['🍞','빵이 다 됐어요'],['😋','맛있게 먹어요']],
  [['❄️','눈이 내려요'],['🧤','장갑을 껴요'],['⚪','눈을 굴려요'],['⛄','눈사람이 됐어요'],['☀️','해가 나서 녹아요']],
  [['🚰','물을 틀어요'],['🧼','비누를 묻혀요'],['🫧','거품을 내요'],['💦','물로 헹궈요'],['🧻','수건으로 닦아요']],
  [['✏️','편지를 써요'],['✉️','봉투에 넣어요'],['📮','우체통에 넣어요'],['🚚','편지가 배달돼요'],['😊','친구가 읽어요']],
  [['🌳','나무에 사과가 열려요'],['🧺','사과를 따요'],['🚿','깨끗이 씻어요'],['🔪','사과를 잘라요'],['😋','사과를 먹어요']],
  [['🥚','알이 있어요'],['🐣','알을 깨고 나와요'],['🐥','병아리가 돼요'],['🐔','닭이 돼요']],
  [['🎂','케이크를 놓아요'],['🕯️','초에 불을 붙여요'],['🌬️','후 불어 꺼요'],['🍰','잘라서 먹어요']],
  [['☁️','구름이 몰려와요'],['🌧️','비가 내려요'],['☂️','우산을 써요'],['🌈','비가 그치고 무지개가 떠요']],
  [['📄','종이를 꺼내요'],['✏️','연필로 그려요'],['🖍️','색칠해요'],['🖼️','벽에 붙여요']],
  [['🌙','밤이 돼요'],['🛁','목욕을 해요'],['👕','잠옷을 입어요'],['😴','잠이 들어요']],
];
/** For the catalog document and tests. */
export const TRACK_BANKS=Object.freeze({relations:RELATIONS,wordPairs:WORD_PAIRS,kinds:KINDS,uses:USES,causes:CAUSES,nexts:NEXTS,sequences:SEQUENCES});
