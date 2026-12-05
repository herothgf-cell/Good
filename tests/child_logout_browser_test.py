"""A child device cannot leave the child account alone (built app, phone viewport, stand-in backend).
Logging out of a child device needs a guardian's own email and password; a wrong password keeps the
child session, a right one disconnects the device. A guardian device still logs out directly."""
from browser_launch import launch
import json, mimetypes, subprocess, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
APP='https://app.test/Good/';API='https://fake.supabase.co';FAMILY='a0000000-0000-4000-8000-000000000001'
SESSION_KEY='praise-star.auth.fake.supabase.co'

def main():
    checks=[];errors=[];auth_calls=[]
    def passed(name):checks.append(name);print('PASS:',name,flush=True)
    node=subprocess.Popen(['node',str(ROOT/'tests'/'unified-stars-server.mjs')],stdout=subprocess.PIPE,text=True,cwd=ROOT)
    rules='http://127.0.0.1:'+node.stdout.readline().strip()
    try:
        with sync_playwright() as p:
            browser=launch(p)
            def device(role):
                context=browser.new_context(viewport={'width':393,'height':852},locale='ko-KR',timezone_id='Asia/Seoul',service_workers='block')
                user={'id':'u1','is_anonymous':True} if role=='child' else {'id':'u2','email':'mom@example.com'}
                seed={SESSION_KEY:json.dumps({'access_token':'t','refresh_token':'r','expires_at':4102444800,'user':user}),'praise-star.mode':'cloud'}
                context.add_init_script('for(const [k,v] of Object.entries(%s))if(localStorage.getItem(k)===null&&!sessionStorage.getItem("seeded:"+k)){localStorage.setItem(k,v);sessionStorage.setItem("seeded:"+k,"1");}'%json.dumps(seed))
                def handle(route):
                    url=route.request.url
                    if url.startswith(API):
                        if '/auth/v1/token?grant_type=password' in url:
                            body=route.request.post_data_json;auth_calls.append(('password',body['email']))
                            if body['password']=='right-password':return route.fulfill(json={'access_token':'adult','refresh_token':'ar','expires_in':3600,'user':{'id':'u2','email':body['email']}})
                            return route.fulfill(status=400,json={'error_code':'invalid_credentials','msg':'Invalid login credentials'})
                        if '/auth/v1/logout' in url:auth_calls.append(('logout',route.request.headers.get('authorization','')));return route.fulfill(status=204,body='')
                        if '/rest/v1/family_members' in url:return route.fulfill(json=[{'family_id':FAMILY,'user_id':user['id'],'display_name':'연준' if role=='child' else '엄마','role':role}])
                        if '/rest/v1/families' in url:
                            with urllib.request.urlopen(rules+'/state') as response:server=json.loads(response.read())
                            return route.fulfill(json=[{'state':server['state'],'revision':server['revision']}])
                        if '/rest/v1/rpc/' in url:return route.fulfill(json=None)
                        return route.fulfill(status=404,json={})
                    if not url.startswith(APP):return route.abort()
                    path=url[len(APP):].split('?')[0].split('#')[0] or 'index.html'
                    if path.endswith('/'):path+='index.html'
                    if path=='config.js':return route.fulfill(content_type='text/javascript',body='window.PRAISE_CONFIG = %s;'%json.dumps({'supabaseUrl':API,'supabaseAnonKey':'sb_publishable_test'}))
                    file=ROOT/'dist'/path
                    if not file.is_file():return route.fulfill(status=404,body='')
                    route.fulfill(content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream',body=file.read_bytes())
                context.route('**/*',handle)
                page=context.new_page();page.set_default_timeout(9000);page.on('pageerror',lambda e:errors.append(str(e)))
                return page,context
            stored=lambda page:page.evaluate("localStorage.getItem('%s')"%SESSION_KEY)
            def open_logout(page):
                page.goto(APP);expect(page.locator('#main-content')).to_be_visible()
                page.evaluate("document.body.insertAdjacentHTML('beforeend','<button id=\"t-logout\" data-action=\"logout\" style=\"position:fixed;top:0;left:0;z-index:99999\">x</button>')")
                page.locator('#t-logout').click()

            page,context=device('child');open_logout(page)
            form=page.locator('#child-logout-form');expect(form).to_be_visible()
            assert stored(page) and not auth_calls
            expect(page.locator('#login-form')).to_have_count(0)
            passed('logout on a child device asks for a guardian instead of showing the login screen')

            form.locator('[name=guardianEmail]').fill('mom@example.com');form.locator('[name=guardianSecret]').fill('wrong-password')
            form.locator('button[type=submit]').click()
            expect(page.locator('.dialog-error')).to_contain_text('비밀번호를 확인')
            assert stored(page) and json.loads(stored(page))['user']['is_anonymous'] is True
            passed('a wrong guardian password keeps the child session')

            page.locator('[data-action=close-modal]').last.click();expect(form).to_be_hidden()
            expect(page.locator('#main-content')).to_be_visible();assert stored(page)
            passed('the child can cancel and keep using the app')

            page.locator('#t-logout').click()
            form.locator('[name=guardianEmail]').fill('mom@example.com');form.locator('[name=guardianSecret]').fill('right-password')
            form.locator('button[type=submit]').click()
            expect(page.locator('#login-form')).to_be_visible()
            assert stored(page) is None
            assert ('logout','Bearer adult') in auth_calls and ('logout','Bearer t') in auth_calls
            passed('the right guardian password disconnects the child device and the check session is not kept')
            context.close()

            auth_calls.clear();page,context=device('admin');open_logout(page)
            expect(page.locator('#login-form')).to_be_visible();expect(page.locator('#child-logout-form')).to_have_count(0)
            assert stored(page) is None and not any(kind=='password' for kind,_ in auth_calls)
            passed('a guardian device still logs out directly')
            context.close();browser.close()
        assert not errors,errors
        print(f'{len(checks)} checks passed')
    finally:node.terminate()
if __name__=='__main__':main()
