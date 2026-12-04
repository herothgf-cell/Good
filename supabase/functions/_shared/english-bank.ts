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

/** AI talk scenes for the child. `script` is the fixed fallback used when the AI is unreachable: it keeps the same shape (one short line, one question, two ready answers). */
export interface TalkLine {ai:string;ko:string;choices:readonly [string,string];}
export interface TalkScene {id:string;icon:string;title:string;who:string;whoIcon:string;topic:string;script:readonly TalkLine[];}
export const TALK_SCENES:readonly TalkScene[]=[
 {id:'island',icon:'🏝️',title:'블록 섬 · 재료 부탁하기',who:'섬 주민',whoIcon:'🧑‍🌾',topic:'a friendly villager on a block-building island who gives the child building materials (wood, rock, tools)',script:[
  {ai:'Hi! What do you need?',ko:'안녕! 무엇이 필요하니?',choices:['I need wood.','I need a rock.']},
  {ai:'OK! How many do you need?',ko:'좋아! 몇 개 필요하니?',choices:['Two, please.','Three, please.']},
  {ai:'Here you are. What will you make?',ko:'여기 있어. 무엇을 만들 거니?',choices:['A house.','A boat.']},
  {ai:'Nice! Is it big or small?',ko:'멋지다! 큰 거니, 작은 거니?',choices:['It is big.','It is small.']},
  {ai:'Do you need a tool?',ko:'도구가 필요하니?',choices:['Yes, a saw, please.','No, thank you.']},
  {ai:'Good luck! Are you happy?',ko:'잘 만들어 봐! 기분 좋니?',choices:['Yes! Thank you.','I am happy.']},
 ]},
 {id:'play',icon:'⚽',title:'함께 놀기',who:'친구 모모',whoIcon:'🤖',topic:'playing soccer, games and drawing together',script:[
  {ai:'Hi! What do you want to play?',ko:'안녕! 무슨 놀이 하고 싶어?',choices:['Let’s play soccer.','Let’s draw.']},
  {ai:'Fun! Do you want a ball or a pen?',ko:'재미있겠다! 공이 필요해, 펜이 필요해?',choices:['A ball, please.','A pen, please.']},
  {ai:'Here you are. Whose turn is it?',ko:'여기 있어. 누구 차례야?',choices:['My turn, please.','Your turn.']},
  {ai:'Good job! Is it fun?',ko:'잘했어! 재미있어?',choices:['It is fun.','Yes, it is.']},
  {ai:'Can we play again?',ko:'또 놀 수 있을까?',choices:['Yes, again!','Not now, thank you.']},
  {ai:'OK! Are you happy?',ko:'좋아! 기분 좋아?',choices:['I am happy.','Thank you.']},
 ]},
 {id:'shop',icon:'🛒',title:'가게 놀이',who:'가게 주인',whoIcon:'🧑‍🍳',topic:'a pretend toy and snack shop',script:[
  {ai:'Hello! What do you want?',ko:'어서 와! 무엇을 줄까?',choices:['An apple, please.','Jam, please.']},
  {ai:'OK! How many?',ko:'좋아! 몇 개 줄까?',choices:['One, please.','Two, please.']},
  {ai:'Here you are. Do you want a cup of tea?',ko:'여기 있어. 차도 한 잔 줄까?',choices:['Yes, please.','No, thank you.']},
  {ai:'Is it hot?',ko:'뜨겁니?',choices:['It is hot.','It is not hot.']},
  {ai:'Do you need a bag?',ko:'가방이 필요하니?',choices:['Yes, a bag, please.','No, thank you.']},
  {ai:'Thank you! Will you come again?',ko:'고마워! 또 올 거니?',choices:['Yes! Goodbye.','Thank you. Goodbye.']},
 ]},
 {id:'animals',icon:'🐷',title:'동물 친구',who:'농장 친구',whoIcon:'👩‍🌾',topic:'animals on a small farm: which animals the child likes, where they are and what they can do',script:[
  {ai:'Welcome! What animal do you like?',ko:'어서 와! 어떤 동물을 좋아해?',choices:['I like pigs.','I like sheep.']},
  {ai:'Me too! Where is the pig?',ko:'나도! 돼지는 어디 있을까?',choices:['It is on the rock.','It is in the mud.']},
  {ai:'Look, a bug! Is it big?',ko:'봐, 벌레야! 크니?',choices:['It is big.','It is small.']},
  {ai:'What can the fish do?',ko:'물고기는 무엇을 할 수 있을까?',choices:['It can swim.','It can jump.']},
  {ai:'Do you see the bee?',ko:'벌이 보이니?',choices:['Yes, I see the bee.','No, I see a crow.']},
  {ai:'Great! Do you want to hug the sheep?',ko:'좋아! 양을 안아 주고 싶니?',choices:['Yes, a big hug!','No, thank you.']},
 ]},
 {id:'food',icon:'🍚',title:'먹을 것',who:'요리사',whoIcon:'👨‍🍳',topic:'food the child wants to eat, asking for more and saying how it tastes',script:[
  {ai:'Hi! What do you want to eat?',ko:'안녕! 무엇을 먹고 싶니?',choices:['I want rice.','I want ham.']},
  {ai:'Good! Do you want jam or a peach?',ko:'좋아! 잼 줄까, 복숭아 줄까?',choices:['Jam, please.','A peach, please.']},
  {ai:'Here you are. Is it hot?',ko:'여기 있어. 뜨겁니?',choices:['It is hot.','It is good.']},
  {ai:'Do you want more?',ko:'더 줄까?',choices:['More, please.','No, thank you.']},
  {ai:'Do you want tea?',ko:'차 마실래?',choices:['Yes, tea, please.','No, thank you.']},
  {ai:'All done! Was it good?',ko:'다 먹었네! 맛있었니?',choices:['It was good!','Thank you.']},
 ]},
];
export const TALK_TURNS=6;
