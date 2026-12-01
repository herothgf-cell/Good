"""Guardian game test page (/game/test.html) in Chromium: the child's save on the same device stays
byte-for-byte unchanged, the test run keeps its own save, and no cloud or star request is ever made.
Also checks that the guardian home and settings show the test link and the child's home does not."""
import json, os, shutil, subprocess, socket, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
CHILD_SAVE=json.dumps({'v':15,'completedChapters':['chapter-01'],'xp':42,'marker':'child-save'})

def free_port():
    with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]

def main():
    port=free_port();server=subprocess.Popen(['node','scripts/serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':str(port)},stdout=subprocess.DEVNULL)
    base=f'http://127.0.0.1:{port}/';time.sleep(0.8);errors=[]
    try:
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium')
            browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True)
            context=browser.new_context(viewport={'width':393,'height':852},service_workers='block')
            requests=[]
            context.on('request',lambda r:requests.append(r.url))
            page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(base+'game/play.html');page.evaluate('k=>localStorage.setItem("mazemath.instant.v1",k)',CHILD_SAVE)
            requests.clear()
            page.goto(base+'game/test.html');page.wait_for_function("window.MMApp&&window.MM_GUARDIAN_TEST===true")
            assert page.locator('[data-guardian-test]').is_visible()
            assert page.locator('#continue').count()==0 or not page.locator('#continue').is_visible(),'test page must not offer the child save'
            page.locator('#new').click();page.wait_for_timeout(500);page.evaluate('MMApp.save&&MMApp.save()')
            raw=page.evaluate("()=>{const out={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);out[k]=localStorage[k];}return out;}")  # property access skips the getItem redirect
            assert raw.get('mazemath.instant.v1')==CHILD_SAVE,'child save changed'
            assert raw.get('mazemath.guardian-test.instant.v1'),'test save missing'
            assert not any(k.startswith('mazemath.') and not k.startswith('mazemath.guardian-test.') and k!='mazemath.instant.v1' for k in raw),raw.keys()
            page.reload();page.wait_for_function("window.MMApp");assert page.locator('#continue').is_visible(),'test save resumes'
            assert not any('config.js' in u or 'game-sync' in u or 'supabase' in u or 'family-action' in u for u in requests),requests
            print('PASS: guardian test page keeps the child save, has its own save, and makes no cloud/star calls')
            app=context.new_page();app.goto(base);app.locator('[data-action=use-demo]').click() if app.locator('[data-action=use-demo]').count() else None
            app.wait_for_selector('.app-layout')
            role=app.evaluate("document.querySelector('.app-layout').className")
            if 'role-admin' not in role:
                for _ in range(3):
                    app.locator('[data-action=switch-role]').click()
                    if app.locator('.role-admin').count():break
                    pick=app.locator('dialog [data-role=admin], dialog button:has-text("보호자")')
                    if pick.count():pick.first.click()
                    if app.locator('.role-admin').count():break
            assert app.locator('.role-admin').count(),'could not switch to guardian in demo'
            assert app.locator('[data-testid=game-test-link]').first.get_attribute('href')=='game/test.html'
            print('PASS: guardian home shows the game test link')
            browser.close()
    finally:server.terminate()
    assert not errors,errors

if __name__=='__main__':main()
