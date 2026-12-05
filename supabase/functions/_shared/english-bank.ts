/** Fixed content for the English path (plan/v1/02): unit bands, placement items and AI talk scenes.
 * Pure data with no imports, so the audio resolver and the edge functions can share it.
 * "Novel" words are not in the phonics course: reading them shows the rule is known, not the word memorised. */
export interface EnglishBand {id:'A'|'B'|'C'|'D'|'E';title:string;units:readonly string[];}
export const ENGLISH_BANDS:readonly EnglishBand[]=[
 {id:'A',title:'짧은 모음',units:['01','02','03','04','05']},
 {id:'B',title:'긴 모음',units:['06','07','08','09','10']},
 {id:'C',title:'자음 짝',units:['11','12','13','14','15']},
 {id:'D',title:'모음 짝',units:['16','17','18','19']},
 {id:'E',title:'r 소리와 예외',units:['20','21','22']},
];
/** One entry per unit: [taught word to pick, its two look-alikes], [novel word to pick, look-alikes], taught word to spell, novel word to spell. */
export interface PlacementUnit {unit:string;pick:readonly [string,string,string];novelPick:readonly [string,string,string];spell:string;novelSpell:string;}
export const PLACEMENT_BANK:readonly PlacementUnit[]=[
 {unit:'01',pick:['hat','hot','hut'],novelPick:['map','mop','mud'],spell:'fan',novelSpell:'bag'},
 {unit:'02',pick:['bed','bad','bid'],novelPick:['leg','log','lag'],spell:'pen',novelSpell:'hen'},
 {unit:'03',pick:['pig','peg','pug'],novelPick:['lip','lap','lop'],spell:'win',novelSpell:'zip'},
 {unit:'04',pick:['pot','pet','pit'],novelPick:['fox','fix','fax'],spell:'hot',novelSpell:'box'},
 {unit:'05',pick:['cup','cap','cop'],novelPick:['nut','net','not'],spell:'bus',novelSpell:'mud'},
 {unit:'06',pick:['tape','tap','top'],novelPick:['cake','cap','coke'],spell:'name',novelSpell:'game'},
 {unit:'07',pick:['tea','toe','tie'],novelPick:['feet','fit','fat'],spell:'bee',novelSpell:'seed'},
 {unit:'08',pick:['ride','rid','rode'],novelPick:['bike','bake','beak'],spell:'kite',novelSpell:'five'},
 {unit:'09',pick:['boat','bat','boot'],novelPick:['home','hum','ham'],spell:'nose',novelSpell:'rope'},
 {unit:'10',pick:['cube','cub','cab'],novelPick:['tune','ten','tan'],spell:'blue',novelSpell:'cute'},
 {unit:'11',pick:['ship','chip','sip'],novelPick:['shop','chop','stop'],spell:'fish',novelSpell:'dish'},
 {unit:'12',pick:['bench','bend','best'],novelPick:['chin','shin','thin'],spell:'chess',novelSpell:'chip'},
 {unit:'13',pick:['bath','bat','bash'],novelPick:['thin','tin','fin'],spell:'math',novelSpell:'moth'},
 {unit:'14',pick:['that','hat','sat'],novelPick:['then','ten','hen'],spell:'this',novelSpell:'them'},
 {unit:'15',pick:['king','kin','kick'],novelPick:['hang','ham','hand'],spell:'sing',novelSpell:'bang'},
 {unit:'16',pick:['moon','man','moan'],novelPick:['food','fed','fold'],spell:'room',novelSpell:'zoo'},
 {unit:'17',pick:['slow','slaw','sly'],novelPick:['snow','snap','snag'],spell:'low',novelSpell:'show'},
 {unit:'18',pick:['draw','dry','drew'],novelPick:['paw','pay','pea'],spell:'saw',novelSpell:'jaw'},
 {unit:'19',pick:['again','ago','against'],novelPick:['about','above','boat'],spell:'away',novelSpell:'ago'},
 {unit:'20',pick:['star','stir','stay'],novelPick:['park','pack','perk'],spell:'car',novelSpell:'farm'},
 {unit:'21',pick:['winter','winner','window'],novelPick:['under','uncle','and'],spell:'her',novelSpell:'river'},
 {unit:'22',pick:['kind','kid','king'],novelPick:['blind','blend','bland'],spell:'find',novelSpell:'grind'},
];
/** Every word the placement game may ask the narrator to say. */
export const PLACEMENT_WORDS:readonly string[]=[...new Set(PLACEMENT_BANK.flatMap(u=>[u.pick[0],u.novelPick[0],u.spell,u.novelSpell]))];

/** AI talk scenes for the child (age 7, beginner): very short lines, one question a turn, two ready answers, Korean under every line.
 * `script` is what the AI is asked to follow in the live voice call and the fixed fallback when the AI is unreachable. */
export interface TalkLine {ai:string;ko:string;choices:readonly [string,string];choicesKo:readonly [string,string];}
export interface TalkScene {id:string;icon:string;title:string;who:string;whoIcon:string;topic:string;script:readonly TalkLine[];}
export const TALK_SCENES:readonly TalkScene[]=[
 {id:'island',icon:'🏝️',title:'블록 섬 · 재료 부탁하기',who:'섬 주민',whoIcon:'🧑‍🌾',topic:'a friendly villager on a block-building island who gives the child building materials (wood, rock)',script:[
  {ai:'Hi! What do you need?',ko:'안녕! 뭐가 필요해?',choices:['Wood, please.','A rock, please.'],choicesKo:['나무 주세요.','돌 주세요.']},
  {ai:'OK! How many?',ko:'좋아! 몇 개?',choices:['Two, please.','Three, please.'],choicesKo:['두 개 주세요.','세 개 주세요.']},
  {ai:'Big or small?',ko:'큰 거, 작은 거?',choices:['Big!','Small!'],choicesKo:['큰 거!','작은 거!']},
  {ai:'Here you are. Are you happy?',ko:'여기 있어. 기분 좋아?',choices:['Yes! Thank you.','I am happy.'],choicesKo:['응! 고마워.','나는 기뻐.']},
 ]},
 {id:'play',icon:'⚽',title:'함께 놀기',who:'친구 모모',whoIcon:'🤖',topic:'playing with a ball or drawing with a pen together',script:[
  {ai:'Hi! Ball or pen?',ko:'안녕! 공, 아니면 펜?',choices:['A ball!','A pen!'],choicesKo:['공!','펜!']},
  {ai:'OK! Who is first?',ko:'좋아! 누가 먼저 할까?',choices:['Me!','You!'],choicesKo:['나!','너!']},
  {ai:'Good job! Is it fun?',ko:'잘했어! 재미있어?',choices:['It is fun.','So fun!'],choicesKo:['재미있어.','정말 재미있어!']},
  {ai:'Play again?',ko:'또 할까?',choices:['Yes, again!','No, thank you.'],choicesKo:['응, 또!','아니, 괜찮아.']},
 ]},
 {id:'shop',icon:'🛒',title:'가게 놀이',who:'가게 주인',whoIcon:'🧑‍🍳',topic:'a pretend snack shop',script:[
  {ai:'Hello! Apple or jam?',ko:'어서 와! 사과, 아니면 잼?',choices:['An apple, please.','Jam, please.'],choicesKo:['사과 주세요.','잼 주세요.']},
  {ai:'OK! How many?',ko:'좋아! 몇 개?',choices:['One, please.','Two, please.'],choicesKo:['한 개 주세요.','두 개 주세요.']},
  {ai:'Do you want a bag?',ko:'가방 줄까?',choices:['Yes, please.','No, thank you.'],choicesKo:['네, 주세요.','아니요, 괜찮아요.']},
  {ai:'Here you are. Is it good?',ko:'여기 있어. 마음에 들어?',choices:['It is good!','Thank you!'],choicesKo:['좋아요!','고마워요!']},
 ]},
 {id:'animals',icon:'🐷',title:'동물 친구',who:'농장 친구',whoIcon:'👩‍🌾',topic:'animals on a small farm',script:[
  {ai:'Hi! Pig or sheep?',ko:'안녕! 돼지, 아니면 양?',choices:['A pig!','A sheep!'],choicesKo:['돼지!','양!']},
  {ai:'Is it big?',ko:'크니?',choices:['It is big.','It is small.'],choicesKo:['커요.','작아요.']},
  {ai:'Look, a fish! Can it swim?',ko:'봐, 물고기야! 헤엄칠 수 있을까?',choices:['It can swim.','Yes!'],choicesKo:['헤엄칠 수 있어요.','응!']},
  {ai:'Do you want a hug?',ko:'안아 주고 싶니?',choices:['Yes, a big hug!','No, thank you.'],choicesKo:['응, 꼭 안아 줄래!','아니, 괜찮아.']},
 ]},
 {id:'food',icon:'🍚',title:'먹을 것',who:'요리사',whoIcon:'👨‍🍳',topic:'food the child wants to eat',script:[
  {ai:'Hi! Rice or ham?',ko:'안녕! 밥, 아니면 햄?',choices:['Rice, please.','Ham, please.'],choicesKo:['밥 주세요.','햄 주세요.']},
  {ai:'Is it hot?',ko:'뜨겁니?',choices:['It is hot.','It is good.'],choicesKo:['뜨거워요.','맛있어요.']},
  {ai:'Do you want more?',ko:'더 줄까?',choices:['More, please.','No, thank you.'],choicesKo:['더 주세요.','아니요, 괜찮아요.']},
  {ai:'Was it good?',ko:'맛있었니?',choices:['It was good!','Thank you!'],choicesKo:['맛있었어요!','고마워요!']},
 ]},
 {id:'colors',icon:'🎨',title:'색깔 놀이',who:'화가 친구',whoIcon:'🧑‍🎨',topic:'colors of things the child likes',script:[
  {ai:'Hi! Red or blue?',ko:'안녕! 빨강, 아니면 파랑?',choices:['Red!','Blue!'],choicesKo:['빨강!','파랑!']},
  {ai:'Do you like pink?',ko:'분홍색 좋아해?',choices:['Yes, I do.','No, I do not.'],choicesKo:['응, 좋아해.','아니, 안 좋아해.']},
  {ai:'What color is the sun?',ko:'해는 무슨 색이야?',choices:['Yellow!','It is red.'],choicesKo:['노랑!','빨간색이야.']},
  {ai:'Is it pretty?',ko:'예쁘니?',choices:['It is pretty.','Yes!'],choicesKo:['예뻐요.','응!']},
 ]},
 {id:'weather',icon:'🌤️',title:'오늘 날씨',who:'날씨 친구',whoIcon:'🧑‍🚀',topic:'today\'s weather and what to wear outside',script:[
  {ai:'Hi! Is it sunny?',ko:'안녕! 날씨가 맑아?',choices:['It is sunny.','It is rainy.'],choicesKo:['맑아요.','비가 와요.']},
  {ai:'Is it hot or cold?',ko:'더워, 추워?',choices:['It is hot.','It is cold.'],choicesKo:['더워요.','추워요.']},
  {ai:'Do you like rain?',ko:'비 좋아해?',choices:['Yes, I do.','No, I do not.'],choicesKo:['응, 좋아해.','아니, 안 좋아해.']},
  {ai:'Hat or coat?',ko:'모자, 아니면 외투?',choices:['A hat!','A coat!'],choicesKo:['모자!','외투!']},
 ]},
 {id:'feelings',icon:'😊',title:'오늘 기분',who:'친구 모모',whoIcon:'🤖',topic:'how the child feels today: happy, sad, hungry or sleepy',script:[
  {ai:'Hi! Are you happy?',ko:'안녕! 기분 좋아?',choices:['I am happy.','I am sad.'],choicesKo:['나는 기뻐.','나는 슬퍼.']},
  {ai:'Are you hungry?',ko:'배고파?',choices:['I am hungry.','No, I am not.'],choicesKo:['배고파.','아니, 안 고파.']},
  {ai:'Are you sleepy?',ko:'졸려?',choices:['I am sleepy.','Not sleepy!'],choicesKo:['졸려.','안 졸려!']},
  {ai:'Do you want a hug?',ko:'안아 줄까?',choices:['Yes, please.','No, thank you.'],choicesKo:['응, 안아 줘.','아니, 괜찮아.']},
 ]},
 {id:'ride',icon:'🚗',title:'탈것 타기',who:'운전사',whoIcon:'🧑‍✈️',topic:'cars, buses and trains the child wants to ride',script:[
  {ai:'Hi! Car or bus?',ko:'안녕! 자동차, 아니면 버스?',choices:['A car!','A bus!'],choicesKo:['자동차!','버스!']},
  {ai:'Is it fast?',ko:'빠르니?',choices:['It is fast.','It is slow.'],choicesKo:['빨라요.','느려요.']},
  {ai:'Red or blue?',ko:'빨강, 아니면 파랑?',choices:['Red!','Blue!'],choicesKo:['빨강!','파랑!']},
  {ai:'Ready? Go or stop?',ko:'준비됐어? 출발, 아니면 멈춰?',choices:['Go!','Stop!'],choicesKo:['출발!','멈춰!']},
 ]},
 {id:'clothes',icon:'👕',title:'옷 입기',who:'옷 가게 친구',whoIcon:'🧑‍🎤',topic:'getting dressed: socks, shoes, a hat and a coat',script:[
  {ai:'Hi! Socks or shoes?',ko:'안녕! 양말, 아니면 신발?',choices:['Socks!','Shoes!'],choicesKo:['양말!','신발!']},
  {ai:'Big or small?',ko:'큰 거, 작은 거?',choices:['Big!','Small!'],choicesKo:['큰 거!','작은 거!']},
  {ai:'Do you want a hat?',ko:'모자도 줄까?',choices:['Yes, please.','No, thank you.'],choicesKo:['네, 주세요.','아니요, 괜찮아요.']},
  {ai:'Do you like it?',ko:'마음에 들어?',choices:['I like it!','Thank you!'],choicesKo:['마음에 들어!','고마워!']},
 ]},
];
export const TALK_TURNS=4;
/** The goodbye after the last answer. */
export const TALK_BYE={ai:'Great job! Bye!',ko:'정말 잘했어! 안녕!'} as const;
const plain=(text:string):string=>text.toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
/** Korean for a line of a talk, when it is one of the scene's prepared lines or answers (the AI may add a word or two before its question). */
export function talkKo(scene:TalkScene,who:'ai'|'me',text:string):string{
 const said=plain(text);if(!said)return '';
 if(who==='me'){for(const line of scene.script){const at=line.choices.findIndex(choice=>plain(choice)===said);if(at>=0)return line.choicesKo[at]!;}return '';}
 const line=[...scene.script].reverse().find(item=>said.endsWith(plain(item.ai))||said.includes(plain(item.ai)));
 return line?line.ko:said.includes(plain(TALK_BYE.ai))||said.endsWith('bye')?TALK_BYE.ko:'';
}
