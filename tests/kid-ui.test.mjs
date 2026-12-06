import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,demoState} from '../dist/supabase/functions/_shared/domain.js';
import * as content from '../dist/supabase/functions/_shared/learning-lab-content.js';
import {renderKidStep,renderKidSummary,kidPrompt} from '../dist/src/learning-lab-kid.js';
import {kidHome,kidShop,guardianToday,weekDays,isKid} from '../dist/src/kid-home.js';
import {renderExperience} from '../dist/src/experience.js';
const now=new Date().toISOString();
const ctx=(role='admin',id='dad')=>({actor:{id,name:id,role},now,newId:()=>crypto.randomUUID(),random:()=>.1});
const open=state=>applyAction(state,{type:'learning-lab/save-child',child:{enabled:true,lessonIds:['english-phonics','math-calculation'],dailyLimit:2,starsPerSession:1},version:0},ctx()).state;
const view=(state,role='child',screen='home')=>({snapshot:{state,me:{id:role==='child'?'child':'dad',name:role==='child'?'연준이':'아빠',role},members:[],familyId:'f',revision:0},screen,mode:'demo',busy:false,pending:false,syncError:'',lastSync:'',inventoryFilter:'all'});
const session=(lesson,extra={})=>({lesson,index:0,input:'',feedback:'',revealed:false,hint:false,pending:null,paused:false,stale:false,attempts:0,...extra});
const settings={...content.DEFAULT_LAB_SETTINGS};

test('a number step puts the confirm key inside the keypad and shows one short line',()=>{
 const lesson=content.buildLabLesson('math-calculation',settings,7),html=renderKidStep(session(lesson),'덧셈과 뺄셈');
 assert.match(html,/class="kr-pad"[\s\S]*type="submit" class="kr-key kr-key-ok"/);
 assert.match(html,/inputmode="none"/);
 assert.equal((html.match(/<i class="(done|now|)"><\/i>/g)??[]).length,lesson.steps.length);
 assert.match(html,/data-lab-action="back"/);
 assert.doesNotMatch(html,/서두르지|Enter로도/);
});
test('a wrong try gets a calm line, never a cross; a right one offers the next step',()=>{
 const lesson=content.buildLabLesson('math-calculation',settings,7),step=lesson.steps[0];
 const wrong=renderKidStep(session(lesson,{attempts:1,input:'1',feedback:'아직'}),'덧셈과 뺄셈');
 assert.match(wrong,/다시 볼까\?/);assert.doesNotMatch(wrong,/[×✗❌]/);
 const right=renderKidStep(session(lesson,{attempts:1,input:step.answer,pending:{stepId:step.id,value:step.answer,attempts:1,help:'none'}}),'덧셈과 뺄셈');
 assert.match(right,/data-lab-action="next"/);assert.match(right,/맞았어/);
});
test('pattern prompts are shortened for the child and other prompts stay as reviewed',()=>{
 const lesson=content.buildLabLesson('math-patterns',settings,3);
 for(const step of lesson.steps)assert.match(kidPrompt(step),/^\d+씩 커져요\. 빈칸은\?$/);
 const calc=content.buildLabLesson('math-calculation',settings,3).steps[0];
 assert.equal(kidPrompt(calc),calc.prompt);
});
test('a phonics listening step shows only the picture, the word, listen and next',()=>{
 const lesson=content.buildLabLesson('english-phonics',settings,0),html=renderKidStep(session(lesson),'파닉스',{phase:'idle',message:'',canReplay:false});
 assert.match(html,/data-lab-action="listen"/);assert.match(html,/data-lab-action="practice-next"/);
 assert.doesNotMatch(html,/오늘의 소리|AI가 생성한|data-lab-action="hint"/);
});
test('the end screen shows the star, today\'s jobs and two equal ways out',()=>{
 const html=renderKidSummary({title:'덧셈과 뺄셈',saved:true,saving:false,stale:false,balance:24,star:{state:'paid',stars:1},lessonId:'math-calculation',jobs:[{lessonId:'english-phonics',title:'파닉스',icon:'🔤',subject:'english',done:false},{lessonId:'math-calculation',title:'덧셈과 뺄셈',icon:'✏️',subject:'math',done:true}]});
 assert.match(html,/\+1/);assert.match(html,/✦ 24/);
 assert.match(html,/data-action="start-lesson" data-id="english-phonics"/);
 assert.match(html,/class="kr-duo"><button[^>]*data-lab-action="restart"[^>]*>한 번 더<\/button><button[^>]*data-nav="home"[^>]*>오늘은 여기까지<\/button>/);
});
test('the child shell: star count in the top bar, home · learn · shop, coupons inside the shop',()=>{
 const state=open(demoState(now));
 assert.equal(isKid(view(state)),true);assert.equal(isKid(view(demoState(now))),false);
 const home=renderExperience(view(state),()=>'');
 assert.match(home,/data-testid="star-pill"/);assert.match(home,/class="kid-jobs kid-jobs-2"/);
 const nav=home.slice(home.indexOf('<nav class="mobile-nav"'));
 assert.deepEqual([...nav.matchAll(/data-nav="(\w+)"/g)].map(m=>m[1]),['home','learning','shop']);
 const coupons=renderExperience(view(state,'child','inventory'),()=>'');
 assert.match(coupons,/class="kid-tabs"/);assert.match(coupons.slice(coupons.indexOf('<nav class="mobile-nav"')),/class="active selected" data-nav="shop"/);
 assert.match(kidShop(view(state,'child','shop')),/kid-reward-grid/);
 assert.match(kidHome(view(state),''),/영어 한 번[\s\S]*수학 한 번/);
});
test('the guardian card appears only once learning is open, and the week has seven days with today marked',()=>{
 assert.equal(guardianToday(view(demoState(now),'admin')),'');
 const card=guardianToday(view(open(demoState(now)),'admin'));
 assert.match(card,/오늘 연준이/);assert.match(card,/아직 학습을 하지 않았어요/);assert.match(card,/지금 단계/);
 const days=weekDays(demoState(now),'2026-12-04T17:00:00.000Z');
 assert.equal(days.length,7);assert.equal(days[0].day,'2026-11-30');assert.equal(days.find(d=>d.today).day,'2026-12-05');
});
