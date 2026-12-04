// 한글 타자 연습용: 글자를 두벌식 글쇠 차례로 풀고, 친 만큼의 모습을 다시 만든다. (순수 모듈)
const CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG=['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const JONG=['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const SPLIT={ㅘ:'ㅗㅏ',ㅙ:'ㅗㅐ',ㅚ:'ㅗㅣ',ㅝ:'ㅜㅓ',ㅞ:'ㅜㅔ',ㅟ:'ㅜㅣ',ㅢ:'ㅡㅣ',ㄳ:'ㄱㅅ',ㄵ:'ㄴㅈ',ㄶ:'ㄴㅎ',ㄺ:'ㄹㄱ',ㄻ:'ㄹㅁ',ㄼ:'ㄹㅂ',ㄽ:'ㄹㅅ',ㄾ:'ㄹㅌ',ㄿ:'ㄹㅍ',ㅀ:'ㄹㅎ',ㅄ:'ㅂㅅ'};
const JOIN=Object.fromEntries(Object.entries(SPLIT).map(([k,v])=>[v,k]));
/** 글쇠 자리(KeyboardEvent.code) → 낱자. 입력기 상태(한/영)와 상관없이 자리로 읽는다. */
export const KEYS={KeyQ:'ㅂ',KeyW:'ㅈ',KeyE:'ㄷ',KeyR:'ㄱ',KeyT:'ㅅ',KeyY:'ㅛ',KeyU:'ㅕ',KeyI:'ㅑ',KeyO:'ㅐ',KeyP:'ㅔ',KeyA:'ㅁ',KeyS:'ㄴ',KeyD:'ㅇ',KeyF:'ㄹ',KeyG:'ㅎ',KeyH:'ㅗ',KeyJ:'ㅓ',KeyK:'ㅏ',KeyL:'ㅣ',KeyZ:'ㅋ',KeyX:'ㅌ',KeyC:'ㅊ',KeyV:'ㅍ',KeyB:'ㅠ',KeyN:'ㅜ',KeyM:'ㅡ'};
export const SHIFT={KeyQ:'ㅃ',KeyW:'ㅉ',KeyE:'ㄸ',KeyR:'ㄲ',KeyT:'ㅆ',KeyO:'ㅒ',KeyP:'ㅖ'};
const OTHER={' ':['Space',false],'.':['Period',false],',':['Comma',false],'?':['Slash',true],'!':['Digit1',true]};
const JAMO={};
for(const [code,j] of Object.entries(KEYS))JAMO[j]=[code,false];
for(const [code,j] of Object.entries(SHIFT))JAMO[j]=[code,true];
export const ROWS=[['KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP'],['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL'],['KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM']];
/** 글쇠를 누르는 손가락: 왼손 새끼(0)부터 오른손 새끼(7). */
export const FINGER={KeyQ:0,KeyA:0,KeyZ:0,KeyW:1,KeyS:1,KeyX:1,KeyE:2,KeyD:2,KeyC:2,KeyR:3,KeyF:3,KeyV:3,KeyT:3,KeyG:3,KeyB:3,KeyY:4,KeyH:4,KeyN:4,KeyU:4,KeyJ:4,KeyM:4,KeyI:5,KeyK:5,KeyO:6,KeyL:6,KeyP:7};
export const FINGER_NAME=['왼손 새끼','왼손 약지','왼손 가운데','왼손 검지','오른손 검지','오른손 가운데','오른손 약지','오른손 새끼'];

/** 한 글자를 치는 낱자 차례. 한글이 아니면 그 글자 하나. */
export function jamoOf(ch){
  const c=ch.charCodeAt(0);
  if(c>=0xac00&&c<=0xd7a3){
    const n=c-0xac00,cho=CHO[Math.floor(n/588)],jung=JUNG[Math.floor(n%588/28)],jong=JONG[n%28];
    return [cho,...(SPLIT[jung]??jung),...(SPLIT[jong]??jong)];
  }
  return SPLIT[ch]?[...SPLIT[ch]]:[ch];
}
/** 글 전체를 글쇠 차례로. char: 몇 번째 글자인지, step: 그 글자의 몇 번째 글쇠인지. */
export function strokes(text){
  const out=[];
  [...text].forEach((ch,char)=>{
    jamoOf(ch).forEach((j,step)=>{
      const key=JAMO[j]??OTHER[j];
      if(!key)throw new Error(`칠 수 없는 글자: ${ch}`);
      out.push({code:key[0],shift:key[1],jamo:j,char,step});
    });
  });
  return out;
}
/** 글자 ch를 k번 글쇠까지 쳤을 때 보이는 모습. */
export function partial(ch,k){
  const list=jamoOf(ch);if(k<=0)return '';if(k>=list.length)return ch;
  const c=ch.charCodeAt(0);if(c<0xac00||c>0xd7a3)return list.slice(0,k).join('');
  if(k===1)return list[0];
  const n=c-0xac00,jung=JUNG[Math.floor(n%588/28)],jungKeys=[...(SPLIT[jung]??jung)],rest=list.slice(1+jungKeys.length);
  const v=jungKeys.slice(0,Math.min(k-1,jungKeys.length)).join(''),f=rest.slice(0,Math.max(0,k-1-jungKeys.length)).join('');
  const vi=JUNG.indexOf(JOIN[v]??v),fi=JONG.indexOf(JOIN[f]??f);
  return String.fromCharCode(0xac00+CHO.indexOf(list[0])*588+vi*28+Math.max(0,fi));
}
/** 친 글쇠가 맞는지. 쌍자음처럼 윗글쇠가 필요한 것만 shift를 따진다. */
export function hit(stroke,code,shift){return stroke.code===code&&(!stroke.shift||shift)&&(stroke.shift||!shift||!SHIFT[code]);}

const J=s=>s.split(' ');
/** 타자 공방의 단계. drill은 낱자, 나머지는 낱말과 문장. */
export const LESSONS=[
  {id:'t01',title:'기본 자리 · 왼손',note:'ㅁ ㄴ ㅇ ㄹ',items:J('ㅁㄴㅇㄹ ㄹㅇㄴㅁ ㅁㅁㄴㄴ ㅇㅇㄹㄹ ㅁㅇㄴㄹ ㄹㄴㅇㅁ ㄴㅁㄹㅇ ㅇㄹㅁㄴ ㅁㄹㅁㄹ ㄴㅇㄴㅇ')},
  {id:'t02',title:'기본 자리 · 오른손',note:'ㅓ ㅏ ㅣ ㅗ ㅎ',items:J('ㅓㅏㅣ ㅣㅏㅓ ㅗㅓㅏ ㅎㅗㅎ 아이 나라 어머니 오리 하나 이마 머리 나이 아니 오이')},
  {id:'t03',title:'윗줄',note:'ㅂ ㅈ ㄷ ㄱ ㅅ ㅛ ㅕ ㅑ ㅐ ㅔ',items:J('ㅂㅈㄷㄱㅅ ㅛㅕㅑㅐㅔ 바다 사자 개미 세모 기차 대나무 고기 가게 배 야호 여기 요리 새')},
  {id:'t04',title:'아랫줄',note:'ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ',items:J('ㅋㅌㅊㅍ ㅠㅜㅡ 나무 포도 우유 두부 코 치즈 토마토 크기 파도 추위 그네 구두 휴지')},
  {id:'t05',title:'받침 낱말',note:'돌, 집, 섬',items:J('돌 집 섬 물 별 산 문 공방 블록 친구 연준 모모 작업대 곡괭이 등불 설계도 나무판 벽돌 수정 바닷가')},
  {id:'t06',title:'윗글쇠 글자',note:'ㄲ ㄸ ㅃ ㅆ ㅉ',items:J('꽃 빵 딸기 토끼 짜장 쓰기 뿌리 아빠 오빠 꼬리 떡 씨앗 찌개 예쁜 얘기 깡충 뚝딱')},
  {id:'t07',title:'짧은 문장',note:'띄어쓰기와 마침표',items:['모모가 돌을 캐요.','나무로 다리를 놓아요.','밤에는 별이 떠요.','집을 예쁘게 지어요.','친구와 같이 놀아요.','작업대에서 만들어요.','오늘도 잘했어요!','섬에 누가 살까?']},
];
/** 한 판에 낼 문제를 고른다. */
export function round(lesson,count,rng=Math.random){
  const pool=[...lesson.items];for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return pool.slice(0,Math.min(count,pool.length));
}
/** 결과: 정확도(%)와 분당 타수. */
export function score(hits,misses,ms){
  const total=hits+misses;return {accuracy:total?Math.round(hits/total*100):0,speed:ms>0?Math.round(hits/(ms/60000)):0};
}
export const PASS=80;
