// 그림: 모두 코드로 그린 우리 것. 16×16 점 그림 타일과 모모, 주민, 밤 친구.
import {T} from './world.js';
function lcg(seed){let s=seed>>>0;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);}
function tex(draw){const c=document.createElement('canvas');c.width=c.height=16;draw(c.getContext('2d'));return c;}
function speck(g,base,colors,n,seed){const r=lcg(seed);g.fillStyle=base;g.fillRect(0,0,16,16);for(let i=0;i<n;i++){g.fillStyle=colors[Math.floor(r()*colors.length)];g.fillRect(Math.floor(r()*16),Math.floor(r()*16),r()<.3?2:1,1);}}
function edge(g){g.fillStyle='rgba(255,255,255,.10)';g.fillRect(0,0,16,1);g.fillRect(0,0,1,16);g.fillStyle='rgba(0,0,0,.14)';g.fillRect(0,15,16,1);g.fillRect(15,0,1,16);}
export function makeTiles(){
  const a={};
  a[T.DIRT]=tex(g=>{speck(g,'#8a5a3a',['#7a4d30','#9c6a45','#6d432a'],46,11);edge(g);});
  a[T.GRASS]=tex(g=>{speck(g,'#8a5a3a',['#7a4d30','#9c6a45'],30,12);g.fillStyle='#57b44a';g.fillRect(0,0,16,4);g.fillStyle='#6fce5c';g.fillRect(0,0,16,2);g.fillStyle='#57b44a';for(const x of [1,4,6,9,12,14])g.fillRect(x,4,1,1+(x%2));g.fillStyle='#8ee07a';for(const x of [2,7,11])g.fillRect(x,0,2,1);});
  a[T.STONE]=tex(g=>{speck(g,'#8d939e',['#7c828d','#a0a6b0','#6f7580'],40,13);g.fillStyle='#6f7580';g.fillRect(3,5,5,1);g.fillRect(9,11,4,1);edge(g);});
  a[T.SAND]=tex(g=>{speck(g,'#e8d48a',['#dcc677','#f3e3a4','#cfb968'],40,14);edge(g);});
  a[T.BEDROCK]=tex(g=>{speck(g,'#3b3f4a',['#2c3039','#4a4f5c','#23262e'],60,15);});
  a[T.COPPER]=tex(g=>{g.drawImage(a[T.STONE],0,0);g.fillStyle='#d9803a';for(const [x,y] of [[3,3],[10,4],[6,9],[12,11],[2,12]]){g.fillRect(x,y,3,2);}g.fillStyle='#f4a860';for(const [x,y] of [[3,3],[10,4],[6,9],[12,11],[2,12]])g.fillRect(x,y,1,1);});
  a[T.CRYSTAL]=tex(g=>{g.drawImage(a[T.STONE],0,0);for(const [x,y] of [[4,3],[10,8],[3,10]]){g.fillStyle='#5fd6e8';g.fillRect(x,y+1,3,3);g.fillRect(x+1,y,1,5);g.fillStyle='#d6fbff';g.fillRect(x+1,y+1,1,1);}});
  a[T.TRUNK]=tex(g=>{g.fillStyle='#7b4f2c';g.fillRect(3,0,10,16);g.fillStyle='#63401f';g.fillRect(3,0,2,16);g.fillRect(8,2,1,5);g.fillRect(10,9,1,5);g.fillStyle='#96663a';g.fillRect(6,0,1,16);g.fillRect(11,0,1,16);});
  a[T.LEAF]=tex(g=>{const r=lcg(16);g.fillStyle='#3f9a45';g.fillRect(0,0,16,16);for(let i=0;i<34;i++){g.fillStyle=['#58b85a','#2f7f39','#74cf6c'][Math.floor(r()*3)];g.fillRect(Math.floor(r()*16),Math.floor(r()*16),2,1);}});
  a[T.PLANK]=tex(g=>{g.fillStyle='#d79a55';g.fillRect(0,0,16,16);g.fillStyle='#b97c3d';for(const y of [3,7,11,15])g.fillRect(0,y,16,1);g.fillRect(5,0,1,3);g.fillRect(11,4,1,3);g.fillRect(3,8,1,3);g.fillRect(9,12,1,3);g.fillStyle='#e9b371';for(const y of [0,4,8,12])g.fillRect(0,y,16,1);});
  a[T.BRICK]=tex(g=>{g.fillStyle='#9aa0ab';g.fillRect(0,0,16,16);g.fillStyle='#6e7480';for(const y of [3,7,11,15])g.fillRect(0,y,16,1);for(const [x,y] of [[7,0],[3,4],[11,4],[7,8],[3,12],[11,12]])g.fillRect(x,y,1,3);g.fillStyle='#b4bac4';for(const y of [0,4,8,12])g.fillRect(0,y,16,1);});
  a[T.GLASS]=tex(g=>{g.fillStyle='rgba(170,225,245,.55)';g.fillRect(0,0,16,16);g.strokeStyle='#e9fbff';g.lineWidth=1;g.strokeRect(.5,.5,15,15);g.fillStyle='rgba(255,255,255,.75)';g.fillRect(3,3,1,5);g.fillRect(4,3,3,1);g.fillRect(10,10,3,1);});
  a[T.BENCH]=tex(g=>{g.fillStyle='#b97c3d';g.fillRect(0,4,16,4);g.fillStyle='#e9b371';g.fillRect(0,4,16,1);g.fillStyle='#7b4f2c';g.fillRect(1,8,3,8);g.fillRect(12,8,3,8);g.fillRect(4,10,8,2);g.fillStyle='#8d939e';g.fillRect(3,1,6,2);g.fillStyle='#7b4f2c';g.fillRect(8,2,5,1);g.fillStyle='#f2b84b';g.fillRect(11,0,3,3);});
  a[T.DESK]=tex(g=>{g.fillStyle='#5b6b8c';g.fillRect(0,7,16,3);g.fillStyle='#3f4a66';g.fillRect(1,10,2,6);g.fillRect(13,10,2,6);g.fillStyle='#2b2f3a';g.fillRect(3,0,10,6);g.fillStyle='#8ee0ff';g.fillRect(4,1,8,4);g.fillStyle='#fff';g.fillRect(5,2,3,1);g.fillRect(5,4,5,1);g.fillStyle='#d8dde8';g.fillRect(3,6,10,1);});
  a[T.LAMP]=tex(g=>{g.fillStyle='#63401f';g.fillRect(7,8,2,8);g.fillRect(5,15,6,1);g.fillStyle='#f2b84b';g.fillRect(5,2,6,6);g.fillStyle='#fff3b0';g.fillRect(6,3,4,4);g.fillStyle='#63401f';g.fillRect(4,1,8,1);g.fillRect(4,8,8,1);});
  a[T.LADDER]=tex(g=>{g.fillStyle='#8a5a30';g.fillRect(2,0,2,16);g.fillRect(12,0,2,16);g.fillStyle='#c98f4a';for(const y of [2,6,10,14])g.fillRect(2,y,12,2);g.fillStyle='#e9b371';for(const y of [2,6,10,14])g.fillRect(4,y,8,1);});
  a[T.FENCE]=tex(g=>{g.fillStyle='#b97c3d';for(const x of [1,6,11])g.fillRect(x,3,4,13);g.fillStyle='#e9b371';for(const x of [1,6,11]){g.fillRect(x,3,1,13);g.fillRect(x+1,1,2,2);}g.fillStyle='#7b4f2c';g.fillRect(0,6,16,2);g.fillRect(0,12,16,2);});
  a[T.SNOOZE]=tex(g=>{g.fillStyle='#4a4f6c';g.fillRect(7,9,2,7);g.fillRect(5,15,6,1);g.fillStyle='#7d6ad8';g.fillRect(4,2,8,7);g.fillStyle='#d9d0ff';g.fillRect(5,3,6,5);g.fillStyle='#4a4f6c';g.fillRect(3,1,10,1);g.fillRect(3,9,10,1);g.fillStyle='#7d6ad8';g.fillRect(6,4,3,1);g.fillRect(8,5,1,1);g.fillRect(7,6,1,1);g.fillRect(6,7,3,1);});
  a[T.BELL]=tex(g=>{g.fillStyle='#63401f';g.fillRect(2,2,2,14);g.fillRect(2,2,11,2);g.fillStyle='#f2b84b';g.fillRect(8,5,5,5);g.fillRect(7,9,7,2);g.fillStyle='#fff3b0';g.fillRect(9,6,1,3);g.fillStyle='#c98f2c';g.fillRect(10,11,1,2);g.fillStyle='#63401f';g.fillRect(10,4,1,1);});
  return a;
}
/** 모모: 공방의 작은 로봇. u는 점 하나의 크기(화면 픽셀), (x,y)는 발 가운데. */
export function drawMomo(g,x,y,u,face,phase,mining,gear={}){
  const R=(px,py,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+(face<0?-(px+w):px)*u),Math.round(y+py*u),Math.ceil(w*u),Math.ceil(h*u));};
  const step=Math.sin(phase*10),leg=Math.round(step*1.5),shoe=gear.feet?'#e0523f':'#4d5a78';
  R(-4,-4+Math.min(0,leg),3,4-Math.min(0,leg),'#4d5a78');R(1,-4+Math.min(0,-leg),3,4-Math.min(0,-leg),'#4d5a78');   // 다리
  if(gear.feet){R(-5,-2,4,2,shoe);R(1,-2,4,2,shoe);}                                                              // 스프링 장화
  R(-5,-14,10,10,'#f2b84b');R(-5,-14,10,1,'#ffd98a');R(-5,-5,10,1,'#c98f2c');                                     // 몸
  R(-2,-11,4,4,'#fff3d0');R(-1,-10,2,2,'#ff7f6b');                                                                // 가슴 불빛
  if(gear.body){R(-4,-12,8,8,'#3f8f5a');R(-4,-12,8,1,'#6bc487');R(-2,-8,4,3,'#2f6f45');R(-3,-14,1,2,'#3f8f5a');R(2,-14,1,2,'#3f8f5a');} // 공방 앞치마
  R(-6,-23,12,9,'#f6c768');R(-6,-23,12,1,'#ffe3a6');                                                              // 머리
  R(-4,-21,9,5,'#2b3350');R(-1,-20,2,3,'#7df0ff');R(3,-20,2,3,'#7df0ff');                                         // 눈가리개와 눈
  R(-1,-26,2,3,'#8d939e');R(-2,-28,4,3,'#ff7f6b');                                                                // 더듬이
  if(gear.head){R(-7,-25,14,12,'rgba(120,200,255,.35)');R(-7,-25,14,1,'#e9fbff');R(-7,-14,14,1,'#4f8fc0');R(-7,-25,1,12,'#e9fbff');R(6,-25,1,12,'#4f8fc0');} // 잠수 헬멧
  const arm=mining?Math.round(Math.sin(mining*30)*2):0;
  R(4,-13+arm,3,6,'#d99a35');                                                                                     // 팔
  if(gear.tool){const head=gear.tool==='pick3'?'#d9803a':gear.tool==='pick2'?'#b4bac4':'#c98f4a',edge=gear.tool==='pick3'?'#f4a860':gear.tool==='pick2'?'#e3e7ee':'#e9b371';   // 든 곡괭이: 나무는 갈색, 돌은 회색
    R(8,-16+arm,2,9,'#7b4f2c');R(5,-18+arm,8,2,head);R(5,-18+arm,8,1,edge);R(4,-17+arm,1,2,head);R(13,-17+arm,1,2,head);}
  R(-7,-13,2,6,'#d99a35');
}
/** 주민 토리: 초록 두건을 쓴 섬 아이. */
export function drawTori(g,x,y,u,t){
  const bob=Math.round(Math.sin(t*2)*1),R=(px,py,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+px*u),Math.round(y+(py+bob)*u),Math.ceil(w*u),Math.ceil(h*u));};
  R(-4,-4,3,4,'#5a4636');R(1,-4,3,4,'#5a4636');R(-5,-13,10,9,'#4fa36a');R(-5,-13,10,1,'#74c78c');
  R(-6,-22,12,9,'#3c8a56');R(-4,-20,8,6,'#ffd9b0');R(-2,-18,1,2,'#3a2a20');R(1,-18,1,2,'#3a2a20');R(-1,-15,2,1,'#e0705a');R(-1,-25,2,3,'#3c8a56');
}
/** 밤 친구 콩콩이: 둥글고 뿔이 작은 장난꾸러기. friend면 웃는다. */
export function drawKong(g,x,y,u,t,friend){
  const hop=Math.round(Math.abs(Math.sin(t*4))*-3),R=(px,py,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+px*u),Math.round(y+(py+hop)*u),Math.ceil(w*u),Math.ceil(h*u));};
  R(-6,-10,12,10,'#8f6ad8');R(-5,-12,10,2,'#8f6ad8');R(-6,-10,12,1,'#b494f0');R(-5,-15,2,3,'#ffd76a');R(3,-15,2,3,'#ffd76a');
  R(-4,-8,3,3,'#fff');R(1,-8,3,3,'#fff');R(-3,-7,1,2,'#2b2040');R(2,-7,1,2,'#2b2040');
  if(friend){R(-2,-3,4,1,'#2b2040');R(-3,-4,1,1,'#2b2040');R(2,-4,1,1,'#2b2040');}else R(-1,-3,2,2,'#2b2040');
}
/**
 * 밤 지키기에 오는 친구들. def는 defense.js의 MOBS 한 줄. mood: 'walk' | 'sleep' | 'home'(달래져서 돌아감) | 'stop'.
 * 모두 같은 둥근 몸에 색과 장식만 다르다(깡충이는 귀, 반짝이는 더듬이 불빛, 뚱이는 넓은 몸, 대장은 크고 왕관).
 */
export function drawMob(g,x,y,u,t,kind,def,mood,face=1){
  if(def.big)u*=1.5;
  const hop=mood==='sleep'?0:Math.round(Math.abs(Math.sin(t*(def.hops?7:4)))*(def.hops?-5:-3)),wide=kind==='tum'?2:0;
  const R=(px,py,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+(face<0?-(px+w):px)*u),Math.round(y+(py+hop)*u),Math.ceil(w*u),Math.ceil(h*u));};
  R(-6-wide,-10,12+wide*2,10,def.color);R(-5-wide,-12,10+wide*2,2,def.color);R(-6-wide,-10,12+wide*2,1,def.light);
  if(kind==='hop'){R(-5,-18,2,6,def.color);R(3,-18,2,6,def.color);R(-5,-18,2,1,def.light);R(3,-18,2,1,def.light);}
  else if(kind==='glow'){R(-1,-16,2,4,def.color);R(-2,-19,4,3,'#fff7a8');}
  else if(kind==='boss'){R(-5,-15,10,3,'#ffd76a');R(-5,-17,2,2,'#ffd76a');R(-1,-17,2,2,'#ffd76a');R(3,-17,2,2,'#ffd76a');}
  else{R(-5,-15,2,3,'#ffd76a');R(3,-15,2,3,'#ffd76a');}
  if(mood==='sleep'){R(-4,-7,3,1,'#2b2040');R(1,-7,3,1,'#2b2040');}
  else{R(-4,-8,3,3,'#fff');R(1,-8,3,3,'#fff');R(-3,-7,1,2,'#2b2040');R(2,-7,1,2,'#2b2040');}
  if(mood==='home'){R(-2,-3,4,1,'#2b2040');R(-3,-4,1,1,'#2b2040');R(2,-4,1,1,'#2b2040');}else R(-1,-3,2,2,'#2b2040');
}
