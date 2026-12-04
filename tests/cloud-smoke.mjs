// Read-only checks against the actual project. No user account or test family is created.
import assert from 'node:assert/strict';
const base = 'https://oqygpsltwyvwdfiyhzdw.supabase.co';
const key = 'sb_publishable_r1pTte6b-Sa4xdURkcz_zg_HafV6yLz';
const origin = 'https://herothgf-cell.github.io';
async function request(path, options = {}) {
  return fetch(base + path, {
    ...options,
    headers: { apikey: key, ...options.headers },
    signal: AbortSignal.timeout(20000),
  });
}
// Later checks keep running after a failure so one run reports every problem; the exit code still fails.
const failures=[];
function soft(name,fn){try{fn();console.log('PASS',name);}catch(error){failures.push(name);console.log('FAIL',name,'-',error.message.split('\n')[0]);}}
const settings = await request('/auth/v1/settings');
assert.equal(settings.status, 200, 'Supabase Auth must be reachable with the publishable key');
console.log('PASS Auth endpoint reachable');
console.log('Public authentication settings:', JSON.stringify(await settings.json()));
const data = await request('/rest/v1/families?select=id&limit=1');
assert.ok([401,403].includes(data.status), `Anonymous table read must be denied, got ${data.status}`);
console.log('PASS Anonymous family data access denied');
for (const authorization of [null, 'Bearer invalid-test-token']) {
  const response = await request('/functions/v1/family-action', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}) },
    body: '{}',
  });
  assert.equal(response.status, 401, 'Missing or invalid user authentication must be denied');
  console.log('PASS', authorization ? 'Invalid user token denied' : 'Public key alone cannot authorize a command');
}
const preflight = await request('/functions/v1/family-action', {
  method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,apikey,content-type' },
});
soft('Pages origin CORS preflight',()=>{
  assert.ok([200,204].includes(preflight.status), `Preflight failed: ${preflight.status}`);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin, `CORS origin must match Good Pages, got ${preflight.headers.get('access-control-allow-origin')}`);
});
console.log('Not tested: real login, authenticated mutations, child sign-in, or cross-device synchronization.');

// New Realtime broker: exercise only unauthenticated read-only boundaries.
for (const authorization of [null,'Bearer invalid-test-token']) {
 const r=await request('/functions/v1/learning-realtime',{method:'POST',headers:{'Content-Type':'application/json',...(authorization?{Authorization:authorization}:{})},body:'{}'});
 assert.equal(r.status,401,'Realtime requires a valid user JWT');
}
const rt=await request('/functions/v1/learning-realtime',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,apikey,content-type'}});
console.log('PASS Realtime no/invalid JWT rejection (no user data or paid call created)');
soft('Realtime Pages CORS',()=>{assert.ok([200,204].includes(rt.status));assert.equal(rt.headers.get('access-control-allow-origin'),origin);});

// Game cloud save (migration 20261201090000_game_saves.sql). Anonymous callers have no EXECUTE grant,
// so an applied migration answers "permission denied"; a missing one answers PostgREST "function not found".
const gameSave=await request('/rest/v1/rpc/game_save_get',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({p_game:'mazemath'})});
const gameSaveBody=await gameSave.json().catch(()=>({}));
soft('Game save migration applied and anonymous access denied',()=>{
  assert.notEqual(gameSaveBody.code,'PGRST202','game_save_get is missing: apply supabase/migrations/20261201090000_game_saves.sql');
  assert.ok([401,403].includes(gameSave.status),`Anonymous game save read must be denied, got ${gameSave.status} ${JSON.stringify(gameSaveBody)}`);
});

// Game/learning stars need the redeployed family-action. Its preflight names the action set it serves.
const actions=preflight.headers.get('x-good-actions')??'';
if(actions.split(',').includes('game-v1'))console.log('PASS family-action serves game chapter stars');
else console.log('WARN family-action does not announce game-v1: redeploy supabase/deploy/good-praise.ts (game stars are not paid until then)');
if(actions.split(',').includes('earn-rules-v1'))console.log('PASS family-action serves the star rules of plan 05');
else console.log('WARN family-action does not announce earn-rules-v1: redeploy family-action (new learning and island stars are not paid until then)');

if(failures.length){console.log('Failed checks:',failures.join(' / '));process.exit(1);}
