// 퀘스트를 끝냈다고 가족 서버에 알린다. 별을 줄지는 서버(보호자 설정)만 정한다.
// 어떤 실패도 게임을 멈추지 않는다: 보내지 못한 것은 저장에 남아 다음에 다시 보낸다.
let client;
async function connect(win){
  if(client!==undefined)return client;
  client=null;
  try{
    const config=win.PRAISE_CONFIG;if(!config?.supabaseUrl)return null;
    const auth=await import('../../../src/auth.js');
    if(!auth.validateConfig(config))return null;
    const cloud=new auth.AuthClient(config,win.localStorage),session=await cloud.validSession();
    const rows=await cloud.api(`/rest/v1/family_members?user_id=eq.${encodeURIComponent(session.user.id)}&select=family_id,role`);
    // 아이 계정만 보낸다. 보호자가 해 본 것은 별이 되지 않는다.
    if(rows?.[0]?.role==='child'&&typeof rows[0].family_id==='string')client={cloud,familyId:rows[0].family_id};
  }catch{client=null;}
  return client;
}
/** queue의 퀘스트를 차례로 보낸다. 보낸 것은 onSent(id, earn)로 알린다. 돌려주는 값: 다시 해 볼 만한지. */
export async function flush(win,queue,onSent){
  if(!queue.length)return true;
  const c=await connect(win);if(!c)return false;
  for(const questId of [...queue]){
    try{
      const response=await c.cloud.api('/functions/v1/family-action',{familyId:c.familyId,requestId:win.crypto.randomUUID(),action:{type:'game/quest-clear',questId}});
      onSent(questId,response?.result?.earn??null);
    }catch{return false;}
  }
  return true;
}
