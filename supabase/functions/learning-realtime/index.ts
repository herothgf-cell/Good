import {loadServerConfig} from '../_server/config.js';
import {createRealtimeHandler,createRealtimeProvider} from '../_server/realtime.js';
import {createRealtimeAdapter,createRealtimeStore} from '../_server/realtime-store.js';
import {talkOpen,talkWords} from '../_shared/english.ts';
import {TALK_SCENES} from '../_shared/english-bank.ts';
import type {State} from '../_shared/domain.ts';
const config=loadServerConfig(name=>name==='APP_ORIGIN'?'https://herothgf-cell.github.io':Deno.env.get(name));
const apiKey=Deno.env.get('OPENAI_API_KEY')||'';
const model=Deno.env.get('LEARNING_REALTIME_MODEL')||'gpt-realtime-2.1-mini';
const adapter=createRealtimeAdapter(config);
Deno.serve(createRealtimeHandler({
 // What the child talk may use: whether a guardian opened it, the scenes and the words of the current unit.
 async childTalk(familyId:string){const state=(await adapter.load(familyId)).state as unknown as State;return {open:talkOpen(state),scenes:TALK_SCENES,words:talkWords(state,new Date().toISOString())};},
 origin:config.origin,configured:!!apiKey&&Deno.env.get('LEARNING_COACH_ENABLED')==='guardian',model,
 async verify(bearer){
  const response=await fetch(`${config.url}/auth/v1/user`,{headers:{apikey:config.publicKey,Authorization:bearer},signal:AbortSignal.timeout(10000)});
  if(!response.ok)return null;const user=await response.json();return typeof user.id==='string'?user.id:null;
 },
 store:createRealtimeStore(adapter,Date.now,state=>talkOpen(state as unknown as State)),provider:createRealtimeProvider({apiKey,model})
}));
