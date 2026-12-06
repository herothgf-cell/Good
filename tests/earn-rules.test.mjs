import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,emptyState,earnFor,earnRuleFor,earnPreview,pendingEarnClaims,studyDaysThisWeek,weekStart,autoRemaining,EARN_RULES,AUTO_SENDER} from '../dist/supabase/functions/_shared/domain.js';

const now='2026-12-01T03:00:00.000Z'; // Tuesday noon in Korea
const at=(day,hour=3)=>`2026-12-${String(day).padStart(2,'0')}T${String(hour).padStart(2,'0')}:00:00.000Z`;
const actors={admin:{id:'dad',name:'아빠',role:'admin'},child:{id:'kid',name:'연준이',role:'child'},giver:{id:'gran',name:'할머니',role:'giver'}};
let seq=0;
const act=(s,a,role='admin',time=now)=>applyAction(s,a,{actor:actors[role],now:time,newId:()=>`id-${++seq}`,random:()=>0.1});
const code=(run,expected)=>assert.throws(run,e=>e.code===expected,expected);
const consistent=s=>assert.equal(s.balance,s.ledger.reduce((n,l)=>n+l.delta,0));
const settings=(s,over={})=>act(s,{type:'earn/save-settings',settings:{gameMenu:false,chapterStars:0,gameMode:'instant',learningMode:'instant',dailyCap:5,...over},version:earnFor(s).version}).state;
const rules=(s,r)=>act(s,{type:'earn/save-rules',rules:r,version:earnFor(s).version}).state;
const on=(ids,over={})=>rules(settings(emptyState(),over),Object.fromEntries(ids.map(id=>[id,{on:true,stars:EARN_RULES.find(r=>r.id===id).stars}])));
const claim=(s,ruleId,key,time=now,label)=>act(s,{type:'earn/claim',ruleId,key,...(label?{label}:{})},'child',time);

test('every rule starts off: a claim is recorded but pays nothing and promises nothing',()=>{
  const s=emptyState();
  for(const rule of EARN_RULES)assert.deepEqual(earnRuleFor(s,rule.id),{on:false,stars:rule.stars});
  const r=claim(s,'english-session','run-1');
  assert.deepEqual(r.result.earn,{status:'none',stars:0});
  assert.equal(r.state.balance,0);assert.equal(r.state.praises.length,0);assert.deepEqual(pendingEarnClaims(r.state),[]);
  assert.deepEqual(earnPreview(s,'english-session',now),{on:false,now:0,later:0,instant:false,leftToday:2});
  // Turning the rule on later never pays for what was already judged.
  const later=claim(rules(settings(r.state),{'english-session':{on:true,stars:1}}),'english-session','run-1');
  assert.deepEqual(later.result.earn,{status:'none',stars:0});assert.equal(later.state.balance,0);
});

test('a finished session pays at once as a letter, once per key, up to the rule\'s daily count',()=>{
  let s=on(['english-session']);
  assert.deepEqual(earnPreview(s,'english-session',now),{on:true,now:1,later:0,instant:true,leftToday:2});
  let r=claim(s,'english-session','run-1',now,'파닉스 3단원');
  assert.deepEqual(r.result.earn,{status:'paid',stars:1});
  s=r.state;const p=s.praises[0];
  assert.equal(s.balance,1);consistent(s);
  assert.equal(p.auto,true);assert.equal(p.actorName,AUTO_SENDER);assert.equal(p.category,'학습 노력');
  assert.ok(p.reason.includes('영어 한 회차')&&p.reason.includes('파닉스 3단원'));
  assert.equal(p.earnClaimId,s.earnClaims[0].id);assert.equal(r.result.praiseId,p.id);assert.equal(s.ledger[0].kind,'praise');
  r=claim(s,'english-session','run-1');
  assert.deepEqual(r.result.earn,{status:'paid',stars:1});assert.equal(r.state.balance,1);assert.equal(r.state.earnClaims.length,1);
  s=claim(s,'english-session','run-2').state;assert.equal(s.balance,2);
  r=claim(s,'english-session','run-3');
  assert.deepEqual(r.result.earn,{status:'none',stars:0});assert.equal(r.state.balance,2);
  assert.equal(earnPreview(r.state,'english-session',now).leftToday,0);
  // A new Korean day opens the count again.
  assert.equal(claim(r.state,'english-session','run-4',at(2)).result.earn.status,'paid');
});

test('confirm mode and the shared daily cap make stars wait instead of losing them',()=>{
  let s=on(['math-set'],{learningMode:'confirm'});
  let r=claim(s,'math-set','set-1');
  assert.deepEqual(r.result.earn,{status:'pending',stars:1});assert.equal(r.state.balance,0);
  const waiting=pendingEarnClaims(r.state)[0];
  const paid=act(r.state,{type:'earn/confirm',awardId:waiting.id});
  assert.equal(paid.state.balance,1);assert.equal(paid.state.praises[0].auto,undefined);assert.equal(paid.state.praises[0].actorName,'아빠');
  code(()=>act(paid.state,{type:'earn/confirm',awardId:waiting.id}),'INVALID_STATE');
  const closed=act(r.state,{type:'earn/dismiss',awardId:waiting.id});
  assert.equal(closed.state.balance,0);assert.deepEqual(pendingEarnClaims(closed.state),[]);
  assert.equal(claim(closed.state,'math-set','set-1').result.earn.status,'none');
  // Cap 1: the second automatic star of the day waits.
  s=on(['math-set','english-session'],{dailyCap:1});
  s=claim(s,'math-set','set-1').state;assert.equal(autoRemaining(s,now),0);
  r=claim(s,'english-session','run-1');
  assert.deepEqual(r.result.earn,{status:'pending',stars:1});assert.equal(r.state.balance,1);
});

test('mastery splits: one star at once, the rest with a guardian\'s words; once per unit',()=>{
  let s=on(['phonics-unit']);
  assert.deepEqual(earnPreview(s,'phonics-unit',now),{on:true,now:1,later:2,instant:true,leftToday:null});
  let r=claim(s,'phonics-unit','unit-07',now,'7단원');
  assert.deepEqual(r.result.earn,{status:'paid',stars:1,later:2});
  assert.ok(r.result.message.includes('칭찬과 함께'));
  s=r.state;assert.equal(s.balance,1);
  const later=pendingEarnClaims(s);assert.equal(later.length,1);assert.equal(later[0].part,'later');assert.equal(later[0].stars,2);
  assert.deepEqual(claim(s,'phonics-unit','unit-07',at(9)).result.earn,{status:'paid',stars:1,later:2});
  code(()=>act(s,{type:'earn/confirm',awardId:later[0].id,note:'x'.repeat(101)}),'INVALID_INPUT');
  r=act(s,{type:'earn/confirm',awardId:later[0].id,note:'매일 연습한 게 멋졌어'});
  assert.equal(r.state.balance,3);consistent(r.state);
  assert.ok(r.state.praises[1].reason.endsWith('매일 연습한 게 멋졌어'));assert.equal(r.state.praises[1].actorName,'아빠');
  assert.deepEqual(claim(r.state,'phonics-unit','unit-07').result.earn,{status:'paid',stars:1});
  // A stage has no instant part: all ten wait.
  r=claim(on(['phonics-stage']),'phonics-stage','A');
  assert.deepEqual(r.result.earn,{status:'pending',stars:10});assert.equal(r.state.balance,0);assert.equal(pendingEarnClaims(r.state)[0].part,'later');
  // With stars set to 1 nothing is left to wait.
  r=claim(rules(settings(emptyState()),{'level-up':{on:true,stars:1}}),'level-up','calc-3');
  assert.deepEqual(r.result.earn,{status:'paid',stars:1});assert.deepEqual(pendingEarnClaims(r.state),[]);
});

test('the weekly goal is filled, not lost: third study day of a Korean week pays once',()=>{
  assert.equal(weekStart('2026-12-01'),'2026-11-30');assert.equal(weekStart('2026-12-06'),'2026-11-30');assert.equal(weekStart('2026-12-07'),'2026-12-07');
  let s=on(['weekly-3days']); // session stars themselves stay off
  s=claim(s,'math-set','a',at(1)).state;
  s=claim(s,'math-set','b',at(1,5)).state;
  let r=claim(s,'dictation-set','c',at(3));
  assert.equal(r.result.earn.weekly,undefined);assert.deepEqual(studyDaysThisWeek(r.state,at(3)),['2026-12-01','2026-12-03']);
  r=claim(r.state,'ai-talk','d',at(5)); // skipping days in between is fine
  assert.deepEqual(r.result.earn,{status:'none',stars:0,weekly:{status:'paid',stars:3}});
  assert.equal(r.state.balance,3);assert.ok(r.state.praises[0].reason.includes('3일'));
  r=claim(r.state,'math-set','e',at(6));
  assert.equal(r.result.earn.weekly,undefined);assert.equal(r.state.balance,3);
  // Sunday 16:00 UTC is already Monday in Korea: a new week starts from zero.
  assert.deepEqual(studyDaysThisWeek(r.state,'2026-12-06T16:00:00.000Z'),[]);
  code(()=>claim(s,'weekly-3days','2026-11-30'),'INVALID_INPUT');
});

test('settings are guarded, versioned, and survive the older settings form',()=>{
  let s=on(['math-set']);
  code(()=>act(s,{type:'earn/save-rules',rules:{'math-set':{on:true,stars:4}},version:earnFor(s).version}),'INVALID_INPUT');
  code(()=>act(s,{type:'earn/save-rules',rules:{'nope':{on:true,stars:1}},version:earnFor(s).version}),'INVALID_INPUT');
  code(()=>act(s,{type:'earn/save-rules',rules:{'math-set':{on:true,stars:1}},version:0}),'QUOTE_CHANGED');
  code(()=>act(s,{type:'earn/save-rules',rules:{},version:earnFor(s).version},'child'),'FORBIDDEN');
  code(()=>act(s,{type:'earn/claim',ruleId:'math-set',key:'a'},'admin'),'FORBIDDEN');
  code(()=>claim(s,'unknown','a'),'INVALID_INPUT');
  code(()=>claim(s,'math-set',''),'INVALID_INPUT');
  // The live app's form does not know about rules; saving it must not switch them off.
  s=settings(s,{dailyCap:7});
  assert.deepEqual(earnRuleFor(s,'math-set'),{on:true,stars:1});assert.equal(earnFor(s).dailyCap,7);
  s=rules(s,{'ai-talk':{on:true,stars:2}});
  assert.deepEqual(earnRuleFor(s,'math-set'),{on:true,stars:1});assert.deepEqual(earnRuleFor(s,'ai-talk'),{on:true,stars:2});
});

test('everyday records are trimmed after five weeks; once-only and waiting records stay',()=>{
  let s=on(['math-set','phonics-unit'],{learningMode:'confirm'});
  s=claim(s,'math-set','old-wait','2026-10-01T03:00:00.000Z').state;
  s=settings(s,{learningMode:'instant'});
  s=claim(s,'math-set','old-paid','2026-10-02T03:00:00.000Z').state;
  s=claim(s,'phonics-unit','unit-01','2026-10-02T03:00:00.000Z').state;
  s=claim(s,'math-set','new',now).state;
  const keys=s.earnClaims.map(c=>`${c.key}:${c.part}`);
  assert.deepEqual(keys,['old-wait:now','unit-01:now','unit-01:later','new:now']);
  assert.equal(s.balance,3);consistent(s);
});

test('a wrongly paid star is taken back with the existing praise reversal',()=>{
  let s=claim(on(['math-set']),'math-set','a').state;
  s=act(s,{type:'praise/reverse',id:s.praises[0].id,reason:'잘못 눌렀어요'}).state;
  assert.equal(s.balance,0);assert.equal(autoRemaining(s,now),5);consistent(s);
});
