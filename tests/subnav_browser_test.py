"""Guardian sub-menu: the learning test and settings pages show one part at a time, chosen from the left menu
(wide screens) or from the chip row (phones). Demo mode only; no network."""
from browser_launch import launch
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]

def main():
    checks=[];errors=[]
    html=(ROOT/'preview.html').read_text()
    with sync_playwright() as pw:
        browser=launch(pw)
        for width,nav,sub in [(1280,'.sidebar','.subnav'),(390,'.mobile-nav','.subnav-chips')]:
            tab=browser.new_page(viewport={'width':width,'height':844},locale='ko-KR')
            tab.on('pageerror',lambda e:errors.append(str(e)))
            tab.route('**/*',lambda route:route.abort())
            # about:blank has no usable storage; the demo keeps its data in this in-memory stand-in, signed in as a guardian.
            tab.evaluate("""()=>{const memory=new Map([['praise-star.demo-actor','dad']]);
              const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>{memory.set(k,String(v));},removeItem:k=>memory.delete(k)};
              Object.defineProperty(window,'localStorage',{value:storage});Object.defineProperty(window,'sessionStorage',{value:storage});
              if(!crypto.randomUUID)crypto.randomUUID=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const s=[...b].map(n=>n.toString(16).padStart(2,'0')).join('');return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20);};}""")
            tab.set_content(html,wait_until='load')
            tab.locator(f'{nav} [data-nav="learning"]').click()
            labels=tab.locator(f'{sub} button').all_inner_texts()
            assert labels[:2]==['영어','수학'] and '아이에게 열기' in labels and '기록' in labels,labels
            visible=lambda:tab.locator('.lab-page > section:visible, .lab-page > footer:visible').count()
            assert tab.locator('.lab-page > .lab-section:visible').count()==1
            expect(tab.locator('.lab-child-access')).to_be_hidden()
            tab.locator(f'{sub} button',has_text='아이에게 열기').click()
            expect(tab.locator('.lab-child-access')).to_be_visible()
            assert tab.locator('.lab-page > .lab-section:visible').count()==0
            # The choice survives a re-render (saving the form) and leaving and coming back.
            tab.locator('form[data-lab-form="child"] input[name="enabled"]').check()
            tab.locator('form[data-lab-form="child"] button[type="submit"]').click()
            expect(tab.locator('.lab-child-access')).to_be_visible()
            tab.locator(f'{nav} [data-nav="praise"]').click();tab.locator(f'{nav} [data-nav="learning"]').click()
            expect(tab.locator(f'{sub} button.active')).to_have_text('아이에게 열기')
            # Starting an activity hides the sub-menu; the list returns with it.
            tab.locator(f'{sub} button',has_text='수학').click()
            tab.locator('.lab-section:visible [data-lab-action="start"]').first.click()
            expect(tab.locator(sub)).to_have_count(0)
            tab.locator('[data-lab-action="back"]').first.click()
            expect(tab.locator(f'{sub} button.active')).to_have_text('수학')
            tab.locator(f'{nav} [data-nav="family"]').click()
            assert tab.locator(f'{sub} button').all_inner_texts()==['별·게임 설정','별 규칙','가족·기기','기록·연결','테스트·바로가기']
            expect(tab.locator('.earn-rules')).to_be_hidden();expect(tab.locator('#earn-form')).to_be_visible()
            tab.locator(f'{sub} button',has_text='가족·기기').click()
            expect(tab.locator('#profile-form')).to_be_visible();expect(tab.locator('#earn-form')).to_be_hidden()
            assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth')
            checks.append(f'{width}px: one part at a time on learning and settings, choice kept, hidden during an activity')
            tab.close()
        browser.close()
    assert not errors,errors
    for c in checks:print('PASS:',c)

if __name__=='__main__':main()
