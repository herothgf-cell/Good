"""Phase 1-C in Chromium: guardian settings and child game card (built app, demo storage), then the real
game page + real sync module sending chapter events to the real domain rules (served by a local Node
stand-in for the Edge function). No real backend is used. Most chapter clears are simulated by writing
the game's own save key; one scenario plays the chapter 6 golem through the real game buttons."""
from browser_launch import launch
import json, os, shutil, mimetypes, subprocess, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
APP='https://app.test/Good/';API='https://fake.supabase.co';FAMILY='a0000000-0000-4000-8000-000000000001'
SESSION_KEY='praise-star.auth.fake.supabase.co';SAVE_KEY='mazemath.instant.v1';STARS_KEY='mazemath.stars.v1'

def main():
    out=ROOT/'artifacts';out.mkdir(exist_ok=True);checks=[];errors=[]
    def passed(name):checks.append(name);print('PASS:',name,flush=True)
    node=subprocess.Popen(['node',str(ROOT/'tests'/'unified-stars-server.mjs')],stdout=subprocess.PIPE,text=True,cwd=ROOT)
    rules='http://127.0.0.1:'+node.stdout.readline().strip()
    def call(path,body=None,role='admin'):
        request=urllib.request.Request(rules+path,data=None if body is None else json.dumps(body).encode(),headers={'x-test-role':role,'content-type':'application/json'})
        try:
            with urllib.request.urlopen(request) as response:return response.status,json.loads(response.read())
        except urllib.error.HTTPError as error:return error.code,json.loads(error.read())
    def act(action,role='admin'):
        status,body=call('/functions/v1/family-action',{'familyId':FAMILY,'requestId':'r','action':action},role);assert status==200,body;return body
    def server_state():return call('/state')[1]
    try:
        with sync_playwright() as p:
            browser=launch(p)
            def device(cloud,role='child',seed=None,width=393):
                context=browser.new_context(viewport={'width':width,'height':852},locale='ko-KR',timezone_id='Asia/Seoul',service_workers='block')
                seed=dict(seed or {})
                if cloud:seed[SESSION_KEY]=json.dumps({'access_token':'t','refresh_token':'r','expires_at':4102444800,'user':{'id':'u1'}})
                context.add_init_script('for(const [k,v] of Object.entries(%s))if(localStorage.getItem(k)===null&&!sessionStorage.getItem("seeded:"+k)){localStorage.setItem(k,v);sessionStorage.setItem("seeded:"+k,"1");}'%json.dumps(seed))
                def handle(route):
                    url=route.request.url
                    if url.startswith(API):
                        if '/rest/v1/family_members' in url:return route.fulfill(json=[{'family_id':FAMILY,'role':role}])
                        if url.endswith('/rpc/game_save_get'):return route.fulfill(json=None)
                        if url.endswith('/rpc/game_save_put'):return route.fulfill(json={'revision':1})
                        if url.endswith('/functions/v1/family-action'):
                            status,body=call('/functions/v1/family-action',route.request.post_data_json,role);return route.fulfill(status=status,json=body)
                        return route.fulfill(status=404,json={})
                    if not url.startswith(APP):return route.abort()
                    path=url[len(APP):].split('?')[0].split('#')[0] or 'index.html'
                    if path.endswith('/'):path+='index.html'
                    if path=='config.js' and cloud:return route.fulfill(content_type='text/javascript',body='window.PRAISE_CONFIG = %s;'%json.dumps({'supabaseUrl':API,'supabaseAnonKey':'sb_publishable_test'}))
                    file=ROOT/'dist'/path
                    if not file.is_file():return route.fulfill(status=404,body='')
                    route.fulfill(content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream',body=file.read_bytes())
                context.route('**/*',handle)
                page=context.new_page();page.set_default_timeout(9000);page.on('pageerror',lambda e:errors.append(str(e)))
                return page,context

            # ---- Praise app, demo storage: defaults, guardian settings, child card ----
            page,context=device(cloud=False,seed={'praise-star.demo-actor':'child'})
            page.goto(APP);expect(page.locator('#main-content')).to_be_visible()
            expect(page.locator('.game-card')).to_have_count(0)
            demo=lambda:page.evaluate("JSON.parse(localStorage.getItem('praise-star.demo.v1')).state")
            assert 'earn' not in demo() and 'gameAwards' not in demo()
            passed('before a guardian changes anything the child home has no game card and the state has no earn data')

            def role(who):
                page.locator('.user-switch').click();page.locator(f'[data-demo-role="{who}"]').click();expect(page.locator('#modal')).not_to_be_visible()
            role('dad');page.locator('.mobile-nav [data-nav="family"]').click()
            form=page.locator('#earn-form');expect(form).to_be_visible()
            assert not form.locator('[name=gameMenu]').is_checked()
            assert form.locator('[name=chapterStars]').input_value()=='0' and form.locator('[name=gameMode]').input_value()=='confirm' and form.locator('[name=learningMode]').input_value()=='confirm'
            passed('guardian settings start with everything off: menu hidden, no chapter stars, both sources wait for a guardian')

            form.locator('[name=gameMenu]').check();form.locator('button[type=submit]').click()
            expect(page.locator('#toast')).to_contain_text('별 모으기 설정을 저장했어요')
            assert demo()['earn']=={'gameMenu':True,'chapterStars':0,'gameMode':'confirm','learningMode':'confirm','dailyCap':5,'version':1}
            role('child');card=page.locator('.game-card');expect(card).to_be_visible()
            expect(card.locator('[data-testid=game-card-note]')).to_have_text('골렘 친구들과 수학 모험을 떠나요.')
            assert card.locator('[data-testid=game-link]').get_attribute('href')=='game/'
            box=card.bounding_box();assert box['x']>=0 and box['x']+box['width']<=393,'card fits the phone width'
            passed('showing the menu alone adds a game card to the child home that promises no stars')

            role('dad');page.locator('.mobile-nav [data-nav="family"]').click();form=page.locator('#earn-form')
            form.locator('[name=chapterStars]').select_option('2');form.locator('[name=gameMode]').select_option('instant');form.locator('[name=dailyCap]').fill('3')
            form.locator('button[type=submit]').click();page.wait_for_function("JSON.parse(localStorage.getItem('praise-star.demo.v1')).state.earn.version===2")
            assert demo()['earn']=={'gameMenu':True,'chapterStars':2,'gameMode':'instant','learningMode':'confirm','dailyCap':3,'version':2}
            role('child');expect(page.locator('[data-testid=game-card-note]')).to_have_text('새 장을 끝내면 별 2개! 오늘 바로 받을 수 있는 별 3개')
            page.screenshot(path=str(out/'unified-stars-child-home.png'),full_page=True)
            page.locator('[data-testid=game-link]').click();page.wait_for_url('**/game/play.html',timeout=9000)
            page.wait_for_function("window.MMApp&&window.MMApp.version==='15.2'")
            context.close();passed('with stars and "right away" the card shows today\'s remaining stars and its link opens the game')

            # ---- Guardian home: stars waiting for confirmation ----
            page,context=device(cloud=False,seed={'praise-star.demo-actor':'dad'})
            page.goto(APP);expect(page.locator('#main-content')).to_be_visible();expect(page.locator('.pending-stars')).to_have_count(0)
            page.evaluate("""()=>{const key='praise-star.demo.v1',oldValue=localStorage.getItem(key),env=JSON.parse(oldValue);
              env.state.gameAwards=[4,5].map(n=>({id:'award-'+n,chapterId:'chapter-0'+n,stars:2,status:'pending',day:'2026-12-01',createdAt:'2026-12-01T03:00:00.000Z'}));env.revision++;
              const newValue=JSON.stringify(env);localStorage.setItem(key,newValue);window.dispatchEvent(new StorageEvent('storage',{key,oldValue,newValue}));}""")
            rows=page.locator('.pending-stars .task-row');expect(rows).to_have_count(2)
            expect(rows.first).to_contain_text('모험 4장 「수정 회로 연구소」 완료 · ✦ 2개')
            demo=lambda:page.evaluate("JSON.parse(localStorage.getItem('praise-star.demo.v1')).state")
            balance=demo()['balance'];page.screenshot(path=str(out/'unified-stars-guardian-pending.png'),full_page=True)
            for row in rows.all():
                box=row.bounding_box();assert box['x']>=0 and box['x']+box['width']<=393
            rows.first.locator('[data-action=earn-confirm]').click();expect(rows).to_have_count(1)
            state=demo();assert state['balance']==balance+2 and state['praises'][-1]['category']=='게임 모험' and state['praises'][-1]['gameChapterId']=='chapter-04'
            rows.first.locator('[data-action=earn-dismiss]').click();expect(page.locator('.pending-stars')).to_have_count(0)
            state=demo();assert state['balance']==balance+2 and [a['status'] for a in state['gameAwards']]==['paid','dismissed']
            context.close();passed('guardian home lists waiting game stars; "give" pays with a letter, "do not give" closes the record without stars')

            # ---- Game page against the real rules ----
            save=lambda *n:json.dumps({'v':3,'seed':1,'chapter':'chapter-01','xp':0,'completedChapters':['chapter-%02d'%i for i in n]})
            def play(page):
                page.goto(APP+'game/');page.wait_for_url('**/game/play.html',timeout=9000);page.wait_for_function("window.MMApp&&window.MMApp.version==='15.2'")
            def clear(page,*n):page.evaluate('([k,v])=>localStorage.setItem(k,v)',[SAVE_KEY,save(*n)])
            def game_events():return [r for r in server_state()['requests'] if r['action']['type']=='game/chapter-clear']

            # Edge function not redeployed yet: the event is refused, the game keeps running, nothing is shown.
            call('/deployed',False)
            page,context=device(cloud=True,seed={SAVE_KEY:save()})
            play(page);page.wait_for_function('localStorage.getItem(%s)!==null'%json.dumps(STARS_KEY))
            clear(page,1);page.wait_for_timeout(4500)
            assert len(game_events())==1 and server_state()['state']['balance']==0
            expect(page.locator('[data-star-notice]')).to_have_count(0)
            assert json.loads(page.evaluate('localStorage.getItem(%s)'%json.dumps(STARS_KEY)))['seen']==[],'kept for a later retry'
            assert page.evaluate('MMApp.inspect().campaign.v')==3,'game still answers'
            context.close();call('/deployed',True)
            passed('before the Edge function is redeployed a chapter event is refused quietly and the game is unaffected')

            # Defaults on the server: the retried chapter is recorded without stars.
            page,context=device(cloud=True,seed={SAVE_KEY:save(1),STARS_KEY:json.dumps({'familyId':FAMILY,'seen':[]})})
            play(page);page.wait_for_function('JSON.parse(localStorage.getItem(%s)).seen.length===1'%json.dumps(STARS_KEY))
            state=server_state()['state'];assert state['balance']==0 and state['gameAwards'][0]['status']=='none' and not state['praises']
            expect(page.locator('[data-star-notice]')).to_have_count(0);context.close()
            passed('with the default settings a cleared chapter pays nothing and shows nothing')

            act({'type':'earn/save-settings','settings':{'gameMenu':True,'chapterStars':2,'gameMode':'instant','learningMode':'confirm','dailyCap':3},'version':0})
            before=len(game_events())
            # A device that already finished chapters 1-3 before the star link: none of them is sent.
            page,context=device(cloud=True,seed={SAVE_KEY:save(1,2,3)})
            play(page);page.wait_for_function('localStorage.getItem(%s)!==null'%json.dumps(STARS_KEY));page.wait_for_timeout(3500)
            assert len(game_events())==before and server_state()['state']['balance']==0
            passed('chapters finished before stars were switched on are never sent: only newly cleared chapters count')

            clear(page,1,2,3,4)
            notice=page.locator('[data-star-notice]');expect(notice).to_have_text('⭐ 별 2개를 받았어요!')
            assert notice.evaluate("e=>getComputedStyle(e).pointerEvents")=='none','notice never blocks the game'
            page.screenshot(path=str(out/'unified-stars-game-notice.png'))
            state=server_state()['state'];assert state['balance']==2
            letter=state['praises'][-1];assert letter['category']=='게임 모험' and letter['auto'] is True and letter['gameChapterId']=='chapter-04' and letter['stars']==2
            assert game_events()[-1]['action']=={'type':'game/chapter-clear','chapterId':'chapter-04'}
            passed('a newly cleared chapter sends one event without a star count; the server pays 2 stars as a letter and the game shows a notice')

            clear(page,1,2,3,4,5)
            expect(page.locator('[data-star-notice]').last).to_have_text('⭐ 별 2개는 보호자가 확인해 줄 거예요')
            state=server_state()['state'];assert state['balance']==2
            waiting=[a for a in state['gameAwards'] if a['status']=='pending'];assert len(waiting)==1 and waiting[0]['chapterId']=='chapter-05'
            passed('over the daily limit (3) the next chapter is not lost: it waits for a guardian and the child is told so')

            sent=len(game_events());page.reload();page.wait_for_function("window.MMApp&&window.MMApp.version==='15.2'");page.wait_for_timeout(3500)
            assert len(game_events())==sent;context.close()
            passed('reopening the game sends nothing again')

            confirmed=act({'type':'earn/confirm','awardId':waiting[0]['id']})
            assert confirmed['state']['balance']==4 and confirmed['state']['praises'][-1]['actorName']=='아빠'
            status,body=call('/functions/v1/family-action',{'familyId':FAMILY,'requestId':'r','action':{'type':'earn/confirm','awardId':waiting[0]['id']}});assert status==400 and body['code']=='INVALID_STATE'
            passed('guardian confirmation pays the waiting stars exactly once')

            # A real chapter clear: the child answers every golem question through the game's own buttons.
            # Nothing writes the save by hand, so this also covers when the game saves and the sync module notices.
            act({'type':'earn/save-settings','settings':{'gameMenu':True,'chapterStars':2,'gameMode':'instant','learningMode':'confirm','dailyCap':10},'version':1})
            fixture=subprocess.run(['node',str(ROOT/'tests'/'game-fixture.cjs'),'6'],capture_output=True,text=True,check=True,cwd=ROOT).stdout
            seen=json.dumps({'familyId':FAMILY,'seen':['chapter-%02d'%i for i in range(1,6)]})
            page,context=device(cloud=True,seed={SAVE_KEY:fixture,STARS_KEY:seen})
            context.add_init_script('window.__MM_TEST__=true')
            balance=server_state()['state']['balance'];sent=len(game_events())
            play(page);page.locator('#continue').click();frames=lambda n:page.evaluate('n=>MMApp.testFrames(n)',n);frames(1)
            inspect=lambda:page.evaluate('MMApp.inspect()')
            def enter(n):
                for ch in str(n):page.locator('#key'+('10' if ch=='0' else str(int(ch)-1))).click()
                page.locator('#key11').click()
            def solve(qid):
                p=inspect()['state']['puzzles'][qid]
                if p['type'] in ('number','cards','symbols'):enter(p['answer'])
                elif p['type']=='rule':page.locator('#rule%d'%p['options'].index(p['answer'])).click()
                elif p['type'] in ('order','memory','equipment'):
                    if p['type']=='memory':page.wait_for_timeout(1000+len(p['sequence'])*150)
                    choices=p['sequence'] if p['type']=='order' else [0,1,2,3,4]
                    for value in p['sequence'][0 if p['type']=='memory' else len(p['input']):]:page.locator('#seq%d'%choices.index(value)).click()
                elif p['type']=='pipe':
                    target=page.evaluate('id=>MMPuzzles.solvePipe(MMApp.inspect().state.puzzles[id])',qid)
                    for i,cell in enumerate(p['cells']):
                        if not cell:continue
                        for _ in range((target[i]-p['rotations'][i]+4)%4):
                            if qid in inspect()['state']['flags']:break
                            page.locator('#pipe%d'%i).click()
                elif p['type']=='laser':
                    target=page.evaluate('id=>MMPuzzles.solveLaser(MMApp.inspect().state.puzzles[id])',qid)
                    for i,r in enumerate(target):
                        if qid in inspect()['state']['flags']:break
                        if r!=p['rotations'][i]:page.locator('#mirror%d'%i).click()
                elif p['type']=='sokoban':
                    for m in page.evaluate('id=>MMPuzzles.solveSokoban(MMApp.inspect().state.puzzles[id])',qid):page.locator(['#sUp','#sRight','#sDown','#sLeft'][m]).click()
                else:raise AssertionError('no solver for '+p['type'])
            page.locator('#use').click();page.locator('#acceptQuestion').click()
            for _ in range(20):
                info=inspect()
                if info['boss']['cleared']:break
                qid=info['boss']['next']['id']
                page.wait_for_function("id=>MMApp.modal==='boss-question'&&!!MMApp.inspect().state.puzzles[id]",arg=qid)
                solve(qid)
                page.wait_for_function('id=>MMApp.inspect().state.flags.includes(id)',arg=qid)
                page.wait_for_function("id=>MMApp.inspect().boss.cleared||MMApp.inspect().boss.next?.id!==id",arg=qid,timeout=5000)
            assert inspect()['boss']['cleared'],'every golem question answered'
            page.wait_for_function("MMApp.inspect().campaign.completedChapters.includes('chapter-06')")
            expect(page.locator('[data-star-notice]').last).to_have_text('⭐ 별 2개를 받았어요!',timeout=9000)
            state=server_state()['state'];assert state['balance']==balance+2,(state['balance'],balance)
            assert [r['action'] for r in game_events()[sent:]]==[{'type':'game/chapter-clear','chapterId':'chapter-06'}]
            assert state['praises'][-1]['gameChapterId']=='chapter-06' and state['praises'][-1]['auto'] is True
            page.screenshot(path=str(out/'unified-stars-real-clear.png'));context.close()
            passed('answering the chapter 6 golem through the real game buttons saves the clear, sends one event and pays 2 stars')

            # Guardian trying the game on their own login never creates events.
            sent=len(game_events());page,context=device(cloud=True,role='admin',seed={SAVE_KEY:save(1)})
            play(page);clear(page,1,2,3,4,5,6);page.wait_for_timeout(3500)
            assert len(game_events())==sent and page.evaluate('localStorage.getItem(%s)'%json.dumps(STARS_KEY)) is None;context.close()
            passed('a guardian session playing the game sends no chapter events')
            # WebKit reports an upload still in flight when a test closes its page as an access-control error.
            # The sync code catches it (game-sync.ts never throws); only that message is set aside.
            errors=[e for e in errors if not ('game_save_put' in e and 'access control checks' in e)]
            assert not errors,errors;browser.close()
    finally:node.terminate()
    (out/'unified-stars-browser-results.json').write_text(json.dumps({'checks':checks,'errors':errors,'realBackendUsed':False},ensure_ascii=False,indent=2))

if __name__=='__main__':main()
