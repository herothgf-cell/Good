"""Plan 03 math sets on a phone-sized screen, offline demo data only.
Run after npm run build: python tests/math_tracks_browser_test.py. Screenshots go to artifacts/.
"""
import json
import os
from pathlib import Path
import shutil
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []
CHECKS = []
TRACKS = ['math-ladder','math-shapes','math-rules','math-order','think-analogy','think-odd','think-matrix','think-symbol','think-clue','think-why']

def passed(message):
    CHECKS.append(message)
    print('PASS:', message, flush=True)

def action(page, name):
    return page.locator(f'[data-lab-action="{name}"]')

def nav(page, screen):
    page.locator(f'.mobile-nav [data-nav="{screen}"]').click()

def role(page, actor):
    page.locator('.user-switch').click()
    page.locator(f'[data-demo-role="{actor}"]').click()

def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'page is wider than the phone'
    for control in page.locator('.think-question button:visible').all():
        box = control.bounding_box()
        assert box and box['x'] >= -1 and box['x'] + box['width'] <= 391 and box['height'] >= 44, box

def finish_question(page, alone):
    """Works one question: the worked example if there is one, the clue routine, then the answer (alone or with all three hints)."""
    while action(page, 'think-walk').count():
        action(page, 'think-walk').click()
    if action(page, 'think-ask').count():
        expect(page.locator('.think-option:not([disabled])')).to_have_count(0)
        action(page, 'think-ask').click()
    while page.locator('.think-clue:not(.used):not([disabled])').count():
        page.locator('.think-clue:not(.used)').first.click()
    fits(page)
    demo = page.locator('.think-walk').count() > 0
    if not demo and not alone:
        for label in ['👀', '💡', '']:
            action(page, 'think-hint').click()
            if label:
                expect(page.locator('.lab-hint').last).to_contain_text(label)
    if page.locator('#lab-answer').count():
        answer = page.evaluate("""()=>{const model=document.querySelector('.think-model strong');if(model)return model.textContent.trim();
          const lines=[...document.querySelectorAll('.think-walk p')].map(p=>p.textContent);return (lines[2].match(/(\\d+)\\D*$/)||[])[1];}""") if demo or not alone else None
        assert answer, 'the shown answer is readable'
        for digit in answer:
            page.locator(f'[data-lab-action="digit"][data-digit="{digit}"]').click()
        page.locator('.lab-answer-form button[type=submit]').click()
    elif action(page, 'think-order-model').count():
        action(page, 'think-order-model').click()
    else:
        while page.locator('.think-option.lead').count():
            page.locator('.think-option.lead').first.click()
        if action(page, 'think-order-check').count():
            action(page, 'think-order-check').click()
    if action(page, 'think-reason').count():
        action(page, 'think-reason').first.click()
    expect(action(page, 'next')).to_be_visible()
    action(page, 'next').click()

def main():
    out = ROOT / 'artifacts'; out.mkdir(exist_ok=True)
    html = (ROOT / 'preview.html').read_text()
    with sync_playwright() as p:
        executable = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        kind = getattr(p, os.environ.get('PW_BROWSER', 'chromium'))
        browser = kind.launch(**({'executable_path': executable} if executable and kind is p.chromium else {}), headless=True, **({'args': ['--no-sandbox']} if kind is p.chromium else {}))
        tab = browser.new_page(viewport={'width': 390, 'height': 844}, locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='reduce')
        tab.evaluate('window.PRAISE_SHOW_ALL_PARTS=true')  # these scenarios walk the whole page; the guardian sub-menu has its own test
        tab.on('pageerror', lambda e: ERRORS.append(str(e)))
        tab.route('**/*', lambda route: route.abort())
        # about:blank has no usable storage; the demo keeps its data in this in-memory stand-in.
        tab.evaluate("""()=>{const memory=new Map([['praise-star.demo-actor','dad']]);
          const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>{memory.set(k,String(v));},removeItem:k=>memory.delete(k)};
          Object.defineProperty(window,'localStorage',{value:storage});Object.defineProperty(window,'sessionStorage',{value:storage});
          if(!crypto.randomUUID)crypto.randomUUID=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const s=[...b].map(n=>n.toString(16).padStart(2,'0')).join('');return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20);};}""")
        tab.set_content(html, wait_until='load')
        expect(tab.locator('#main-content')).to_be_visible()
        nav(tab, 'learning')
        expect(action(tab, 'set-level')).to_have_count(10)
        # Guardian tries a higher level without moving the child, then opens every new set to the child.
        card = tab.locator('article:has([data-lesson-id="think-matrix"])')
        card.locator('select').select_option('5'); card.locator('[data-lab-action="start"]').click()
        expect(tab.locator('.think-grid.think-cols-3 .think-cell')).to_have_count(9)
        fits(tab); tab.screenshot(path=str(out / 'math-tracks-guardian-matrix-390.png'), full_page=True)
        action(tab, 'back').click()
        expect(tab.locator('[data-track-row="think-matrix"] select')).to_have_value('1')
        form = tab.locator('[data-lab-form="child"]')
        form.locator('input[name="enabled"]').check()
        for track in TRACKS:
            form.locator(f'input[name="lesson"][value="{track}"]').check()
        form.locator('button[type="submit"]').click()
        expect(tab.locator('.lab-heading')).to_contain_text('아이에게 일부 공개 중')
        tab.locator('[data-track-row="math-ladder"] select').select_option('5')
        tab.locator('[data-lab-action="set-level"][data-track-id="math-ladder"]').click()
        expect(tab.locator('[data-track-row="math-ladder"] select')).to_have_value('5')
        passed('guardian previews any level, opens the ten sets and sets the ladder level')

        role(tab, 'child'); nav(tab, 'learning')
        for track in TRACKS:
            expect(tab.locator(f'.kid-card[data-lesson-id="{track}"]')).to_be_visible()
        expect(tab.locator('.kid-card[data-lesson-id="math-ladder"]')).to_contain_text('5단계')
        assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        tab.screenshot(path=str(out / 'math-tracks-child-list-390.png'), full_page=True)

        # Inference set: worked example, clue routine, three-step hints, reason, finish.
        tab.locator('.kid-card[data-lesson-id="think-clue"]').click()
        expect(tab.locator('.think-say')).to_contain_text('모모가 먼저 풀어 볼게요')
        expect(tab.locator('.kid-dots i')).to_have_count(3)
        tab.screenshot(path=str(out / 'math-tracks-child-example-390.png'), full_page=True)
        finish_question(tab, False)
        expect(tab.locator('.think-steps li')).to_have_count(3)
        text = tab.locator('.lab-page').inner_text()
        assert '시간은 재지 않아요' in text and '초' not in text.replace('초록', ''), 'no countdown on the question screen'
        tab.screenshot(path=str(out / 'math-tracks-child-clue-390.png'), full_page=True)
        finish_question(tab, False); finish_question(tab, False)
        expect(tab.locator('.kr-summary')).to_contain_text('끝까지 해냈어요')
        action(tab, 'restart').click()  # an inference set never repeats on the same day
        expect(tab.locator('.kid-card[data-lesson-id="think-why"]')).to_be_disabled()
        expect(tab.locator('.kid-card[data-lesson-id="think-why"]')).to_contain_text('내일 또 해요')
        passed('child inference set: example first, answers locked until clues are touched, one set a day')

        # Every other kind of set runs to the end on the phone; the ladder uses the number pad.
        for track in ['math-ladder', 'math-shapes', 'math-rules', 'math-order']:
            tab.locator(f'.kid-card[data-lesson-id="{track}"]').click()
            count = tab.locator('.kid-dots i').count()
            assert count == (5 if track == 'math-ladder' else 4), count
            if track == 'math-ladder':
                expect(tab.locator('.lab-place-values')).to_have_count(1)  # shown with the worked example
            for index in range(count):
                if index == 1:
                    tab.screenshot(path=str(out / f'math-tracks-child-{track}-390.png'), full_page=True)
                    if track == 'math-ladder':
                        expect(tab.locator('.lab-place-values')).to_have_count(0)  # rods wait for the first hint
                finish_question(tab, False)
            expect(tab.locator('.kr-summary')).to_contain_text('끝까지 해냈어요')
            action(tab, 'restart').click()
            action(tab, 'back').click()
            expect(tab.locator(f'.kid-card[data-lesson-id="{track}"]')).to_contain_text('오늘 1번')
        passed('child calculation, shapes, rules and order sets run to the end at 390px')
        assert not ERRORS, ERRORS
        (out / 'math-tracks-browser-results.json').write_text(json.dumps({'checks': CHECKS, 'errors': ERRORS}, ensure_ascii=False, indent=2))
        browser.close()

if __name__ == '__main__': main()
