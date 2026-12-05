import test from 'node:test';import assert from 'node:assert/strict';import {existsSync} from 'node:fs';
const url=new URL('../dist/src/learning-realtime-ui.js',import.meta.url);
const view={phase:'idle',active:false,available:null,message:'Ready',caption:'',captions:false,messages:[],responses:0,remainingSeconds:300,voice:'marin',scene:'any'};
async function api(){assert.ok(existsSync(url),'Voice-first panel must exist');return import(url.href);}
test('voice panel has start stop and no text input or TTS button',async()=>{const {renderRealtimePanel}=await api();const html=renderRealtimePanel(view);assert.match(html,/실시간 음성 대화/);assert.match(html,/data-lab-action="realtime-start"/);assert.match(html,/한글로도 보여요/);assert.match(html,/data-lab-action="realtime-scene" data-value="weather"/);assert.doesNotMatch(html,/<textarea|speechSynthesis|data-lab-action="listen"/);assert.doesNotMatch(html,/bad/);});
test('history escapes provider text, keeps both speakers in order, and blocked audio offers manual playback',async()=>{const {renderRealtimePanel}=await api();
 const html=renderRealtimePanel({...view,phase:'audio-blocked',active:true,messages:[{id:'ai-1',role:'assistant',text:'<script>bad</script> Hi!'},{id:'u1',role:'user',text:'',pending:true},{id:'u2',role:'user',text:''}]});
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.ok(html.indexOf('voice-line-assistant')<html.indexOf('voice-line-user'));assert.match(html,/받아 적는 중/);assert.match(html,/글로 받지 못했어요/);
 assert.match(html,/data-lab-action="realtime-audio"/);assert.match(html,/data-lab-action="realtime-stop"/);assert.doesNotMatch(html,/realtime-captions/);});
test('an empty history says where the talk will appear, and a finished talk offers to continue',async()=>{const {renderRealtimePanel}=await api();
 assert.match(renderRealtimePanel(view),/voice-log-empty/);assert.match(renderRealtimePanel({...view,phase:'ended',messages:[{id:'ai-1',role:'assistant',text:'Hi!'}]}),/대화 이어서 시작/);});
test('conversation opens on the voice panel, checks the connection by itself, and keeps the typed chat one tap away',async()=>{
 const {LearningLabController}=await import('../dist/src/learning-lab.js');const {emptyState}=await import('../dist/supabase/functions/_shared/domain.js');
 const snapshot={state:emptyState(),me:{id:'dad',name:'아빠',role:'admin'},familyId:'f',members:[],revision:0};let stops=0,starts=0,checks=0,voiceChecks=0;
 const realtime={view:()=>({...view}),reconcile(){},leave(){stops++},stop(){stops++},start:async()=>{starts++},check:async()=>{voiceChecks++},enableAudio:async()=>{},toggleCaptions(){},setVoice(){}};
 const coach={view:()=>({phase:'idle',available:null,message:'',messages:[],turns:0}),leave(){},check:async()=>{checks++},startRecording:async()=>{},finishRecording:async()=>{},sendText:async()=>{}};
 const c=new LearningLabController({snapshot:()=>snapshot,perform:async()=>true,render(){},toast(){},coach,realtime});const click=(action,extra={})=>c.handleClick({dataset:{labAction:action,...extra}});
 await click('start',{lessonId:'english-conversation'});let html=c.render(snapshot);assert.equal(voiceChecks,1,'connection check runs without a button press');
 assert.match(html,/realtime-start/);assert.match(html,/voice-log/);assert.doesNotMatch(html,/lab-coach-message|coach-record/);
 await click('realtime-start');assert.equal(starts,1);
 await click('legacy-coach-toggle');html=c.render(snapshot);assert.match(html,/lab-coach-message/);assert.doesNotMatch(html,/realtime-start/);
 const n=stops;await click('coach-check');assert.ok(stops>n);assert.equal(checks,1);await click('back');assert.ok(stops>n+1);
});
test('AI lines show Korean: a prepared line from the table, anything else from the side translation',async()=>{const {renderRealtimeLog}=await api();
 const html=renderRealtimeLog({...view,scene:'island',messages:[{id:'a1',role:'assistant',text:'Nice! Big or small?'},{id:'a2',role:'assistant',text:'I like <b>trains</b>.',ko:'나는 <b>기차</b>가 좋아.'},{id:'u1',role:'user',text:'Big!',ko:'x'}]});
 assert.match(html,/큰 거, 작은 거\?/);assert.match(html,/나는 &lt;b&gt;기차&lt;\/b&gt;가 좋아\./);assert.equal(html.split('voice-ko').length-1,2,'only AI lines');});
