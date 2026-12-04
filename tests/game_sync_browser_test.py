"""Built launcher + real game page + real sync module in Chromium. Only the network is simulated:
dist/ is served from a fake HTTPS origin and the Supabase REST boundary is an in-test fake."""
import json, os, shutil, mimetypes
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
APP='https://app.test/Good/';API='https://fake.supabase.co'
SESSION_KEY='praise-star.auth.fake.supabase.co';SAVE_KEY='mazemath.instant.v1';MARK_KEY='mazemath.cloud.v1'

def main():
    out=ROOT/'artifacts';out.mkdir(exist_ok=True);checks=[];errors=[]
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
        def device(cloud,role='child',row=None,hang=False,session=True,save=None):
            server={'row':row,'gets':0,'puts':0,'calls':0,'pending':[]}
            context=browser.new_context(viewport={'width':393,'height':852},locale='ko-KR')
            seed={}
            if session:seed[SESSION_KEY]=json.dumps({'access_token':'t','refresh_token':'r','expires_at':4102444800,'user':{'id':'u1'}})
            if save is not None:seed[SAVE_KEY]=save
            context.add_init_script('for(const [k,v] of Object.entries(%s))if(localStorage.getItem(k)===null&&!sessionStorage.getItem("seeded:"+k)){localStorage.setItem(k,v);sessionStorage.setItem("seeded:"+k,"1");}'%json.dumps(seed))
            def handle(route):
                url=route.request.url
                if url.startswith(API):
                    server['calls']+=1
                    if hang:server['pending'].append(route);return  # left unanswered: the launcher must still continue
                    if '/rest/v1/family_members' in url:return route.fulfill(json=[{'family_id':'a0000000-0000-4000-8000-000000000001','role':role}] if role else [])
                    if url.endswith('/rpc/game_save_get'):
                        server['gets']+=1;return route.fulfill(json=server['row'])
                    if url.endswith('/rpc/game_save_put'):
                        server['puts']+=1;body=route.request.post_data_json;current=server['row']['revision'] if server['row'] else 0
                        if role!='child':return route.fulfill(status=403,json={'message':'denied'})
                        if body['p_expected_revision']!=current:return route.fulfill(json={'conflict':True,'revision':current})
                        server['row']={'save':body['p_save'],'revision':current+1};return route.fulfill(json={'revision':current+1})
                    return route.fulfill(status=404,json={})
                if not url.startswith(APP):return route.abort()
                path=url[len(APP):].split('?')[0].split('#')[0] or 'index.html'
                if path.endswith('/'):path+='index.html'
                if path=='config.js' and cloud:return route.fulfill(content_type='text/javascript',body='window.PRAISE_CONFIG = %s;'%json.dumps({'supabaseUrl':API,'supabaseAnonKey':'sb_publishable_test'}))
                file=ROOT/'dist'/path
                if not file.is_file():return route.fulfill(status=404,body='')
                route.fulfill(content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream',body=file.read_bytes())
            context.route('**/*',handle)
            page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
            return page,server,context
        def play(page,query=''):
            page.goto(APP+'game/'+query);page.wait_for_url('**/game/play.html'+query,timeout=9000)
            page.wait_for_function("window.MMApp&&window.MMApp.version==='15.2'")

        # Demo build (no Supabase configuration): launcher continues without any backend request.
        page,server,context=device(cloud=False)
        play(page,'?test=1');assert server['calls']==0
        first=page.evaluate('JSON.stringify(MMApp.inspect().campaign)');assert json.loads(first)['v']==3
        context.close();checks.append('demo build: /game/ keeps the query, opens the tested 15.2 game and makes no backend request');print('PASS:',checks[-1],flush=True)

        # First child device uploads its existing progress once.
        page,server,context=device(cloud=True,save=first)
        play(page);assert server['row']['revision']==1 and server['row']['save']==json.loads(first)
        assert page.evaluate('localStorage.getItem(%s)'%json.dumps(SAVE_KEY))==first
        cloud_row=server['row'];context.close()
        checks.append('child device with existing progress uploads it once and keeps its own save');print('PASS:',checks[-1],flush=True)

        # A second, empty child device receives it, the game offers to continue, and later progress is uploaded.
        page,server,context=device(cloud=True,row=cloud_row)
        play(page);assert json.loads(page.evaluate('localStorage.getItem(%s)'%json.dumps(SAVE_KEY)))==json.loads(first)
        expect(page.locator('#continue')).to_be_visible()
        changed=json.loads(first);changed['xp']=changed['xp']+7
        page.evaluate('([k,v])=>{localStorage.setItem(k,v);window.dispatchEvent(new Event("pagehide"));}',[SAVE_KEY,json.dumps(changed)])
        page.wait_for_function('JSON.parse(localStorage.getItem(%s)).revision===2'%json.dumps(MARK_KEY))
        assert server['row']=={'save':changed,'revision':2}
        context.close();checks.append('new child device receives cloud progress, can continue, and uploads later progress with the expected revision');print('PASS:',checks[-1],flush=True)

        # Brand-new child device and empty cloud: the first play is uploaded without reopening the game.
        page,server,context=device(cloud=True)
        play(page);page.wait_for_function('localStorage.getItem(%s)!==null'%json.dumps(MARK_KEY))
        assert server['row'] is None and server['puts']==0
        fresh={'v':3,'seed':7,'chapter':'chapter-01','xp':12,'completedChapters':['chapter-01'],'states':{}}
        page.evaluate('([k,v])=>{localStorage.setItem(k,v);window.dispatchEvent(new Event("pagehide"));}',[SAVE_KEY,json.dumps(fresh)])
        page.wait_for_function('JSON.parse(localStorage.getItem(%s)).revision===1'%json.dumps(MARK_KEY))
        assert server['row']=={'save':fresh,'revision':1}
        context.close();checks.append('brand-new child device with an empty cloud uploads its first play in the same session');print('PASS:',checks[-1],flush=True)

        # Guardian session: plays locally, never reads or writes the child's save.
        page,server,context=device(cloud=True,role='admin',row=cloud_row,save=first)
        play(page);page.evaluate('window.dispatchEvent(new Event("pagehide"))');page.wait_for_timeout(300)
        assert server['gets']==0 and server['puts']==0 and page.evaluate('localStorage.getItem(%s)'%json.dumps(MARK_KEY)) is None
        context.close();checks.append('guardian session never reads or overwrites the child save');print('PASS:',checks[-1],flush=True)

        # No session, and a backend that never answers: the game still opens with the device save intact.
        page,server,context=device(cloud=True,session=False,save=first)
        play(page);assert server['gets']==0 and server['puts']==0;context.close()
        page,server,context=device(cloud=True,hang=True,save=first)
        play(page);assert page.evaluate('localStorage.getItem(%s)'%json.dumps(SAVE_KEY))==first and server['pending']
        for route in server['pending']:route.abort()
        context.close();checks.append('signed-out device and unresponsive backend both fail open into the game');print('PASS:',checks[-1],flush=True)
        assert not errors,errors;browser.close()
    (out/'game-sync-browser-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'realBackendUsed':False},ensure_ascii=False,indent=2))

if __name__=='__main__':main()
