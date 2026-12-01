// Test-only stand-in for the Edge function: the real domain rules behind HTTP, state in memory.
// Used by tests/unified_stars_browser_test.py. Prints its port as the first line.
import {createServer} from 'node:http';
import {applyAction,emptyState} from '../dist/supabase/functions/_shared/domain.js';
const actors={admin:{id:'dad',name:'아빠',role:'admin'},child:{id:'kid',name:'연준이',role:'child'},giver:{id:'gran',name:'할머니',role:'giver'}};
let state=emptyState(),revision=0,deployed=true;const requests=[];
const server=createServer(async(req,res)=>{
  let text='';for await(const chunk of req)text+=chunk;
  const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(body));};
  if(req.url==='/state')return send(200,{state,revision,requests});
  if(req.url==='/deployed'){deployed=JSON.parse(text);return send(200,{deployed});}
  if(req.url!=='/functions/v1/family-action')return send(404,{});
  const body=JSON.parse(text),role=req.headers['x-test-role'];
  requests.push({role,action:body.action});
  if(!deployed&&String(body.action?.type).match(/^(game|earn)\//))return send(400,{code:'UNKNOWN_ACTION',message:'알 수 없는 명령이에요.'});
  try{
    const next=applyAction(state,body.action,{actor:actors[role],now:new Date().toISOString(),newId:()=>crypto.randomUUID(),random:()=>0.1});
    state=next.state;revision++;send(200,{state,revision,result:next.result});
  }catch(error){send(400,{code:error.code??'ERROR',message:error.message});}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
