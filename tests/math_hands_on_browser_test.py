"""Hands-on math sets (bundles of ten, times tables) on a phone-sized screen, offline demo data only.
Run after npm run build: python tests/math_hands_on_browser_test.py. Screenshots go to artifacts/.
"""
import json
import os
import re
from pathlib import Path
import shutil
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []
CHECKS = []

def passed(message):
    CHECKS.append(message)
    print('PASS:', message, flush=True)

def action(page, name):
    return page.locator(f'[data-lab-action="{name}"]')

def op(page, name):
    return page.locator(f'[data-lab-action="think-mat"][data-op="{name}"]:not([disabled])')

def nav(page, screen):
    page.locator(f'.mobile-nav [data-nav="{screen}"]').click()

def role(page, actor):
    page.locator('.user-switch').click()
    page.locator(f'[data-demo-role="{actor}"]').click()

def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'page is wider than the phone'
    for control in page.locator('.think-question button:visible').all():
        box = control.bounding_box()
        assert box and box['x'] >= -1 and box['x'] + box['width'] <= 391 and box['height'] >= 40 and box['width'] >= 40, box

def type_answer(page, answer):
    for digit in str(answer):
        page.locator(f'[data-lab-action="digit"][data-digit="{digit}"]').click()
    page.locator('.lab-answer-form button[type=submit]').click()

def title(page):
    return page.locator('#lab-question-title').inner_text().strip()

def solve(page, shots, name):
    """Works one question with the hands first, the way the child would. Returns the kind of question."""
    while action(page, 'think-walk').count():
        action(page, 'think-walk').click()
    text = title(page); fits(page)
    if page.locator('.mat-groups').count():
        kind = 'plates'
        expect(page.locator('.lab-keypad')).to_have_count(0)
        if name and kind not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-plates-390.png'), full_page=True); shots[kind] = 1
        size, groups = map(int, re.search(r'(\d+)개에 \S+ (\d+)개씩', text).groups()[::-1])
        while op(page, 'plate').count():
            op(page, 'plate').first.click()
        expect(page.locator('.mat-ok')).to_be_visible(); fits(page)
        if name and 'plates-done' not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-plates-done-390.png'), full_page=True); shots['plates-done'] = 1
        type_answer(page, size * groups)
    elif page.locator('.mat-build').count():
        kind = 'build'
        n = int(re.search(r'(\d+)[을를] 만들어요', text).group(1))
        for _ in range(n // 10): op(page, 'add-ten').click()
        for _ in range(n % 10): op(page, 'add-one').click()
        fits(page)
        if name and kind not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-build-390.png'), full_page=True); shots[kind] = 1
        action(page, 'think-mat-check').click()
    elif page.locator('.mat-tie').count():
        kind = 'tie'
        expect(page.locator('.lab-keypad')).to_have_count(0)
        if name and kind not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-tie-390.png'), full_page=True); shots[kind] = 1
        while page.locator('.mat-wait').count():
            op(page, 'one').first.click()
        fits(page)
        if name and 'tie-done' not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-tie-done-390.png'), full_page=True); shots['tie-done'] = 1
        type_answer(page, page.locator('.mat-ten:not(.small)').count() * 10 + page.locator('.mat-one:not(.small)').count())
    elif page.locator('.mat-take').count():
        kind = 'take'
        expect(page.locator('.lab-keypad')).to_have_count(0)
        if name and kind not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-take-390.png'), full_page=True); shots[kind] = 1
        guard = 0
        while page.locator('.mat-wait').count() and guard < 80:
            guard += 1
            left = int(re.search(r'이제 (\d+)개 더', page.locator('.mat-wait').inner_text()).group(1))
            (op(page, 'ten') if left >= 10 or not op(page, 'one').count() else op(page, 'one')).first.click()
        fits(page)
        if name and 'take-done' not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-take-done-390.png'), full_page=True); shots['take-done'] = 1
        type_answer(page, page.locator('.mat-board .mat-ten').count() * 10 + page.locator('.mat-board .mat-one').count())
    else:
        kind = 'number'
        expect(page.locator('.mat-times')).to_have_count(0 if '묶음 있어요' not in text and not page.locator('.think-walk').count() else 1)
        for _ in range(3): action(page, 'think-hint').click() if action(page, 'think-hint').count() else None
        if page.locator('.mat-times').count() and name and 'rows' not in shots: page.screenshot(path=str(shots['dir'] / f'{name}-rows-390.png'), full_page=True); shots['rows'] = 1
        answer = page.evaluate("""()=>{const model=document.querySelector('.think-model strong');if(model)return model.textContent.trim();
          const lines=[...document.querySelectorAll('.think-walk p')].map(p=>p.textContent);return (lines[2].match(/(\\d+)\\D*$/)||[])[1];}""")
        type_answer(page, answer)
    expect(action(page, 'next')).to_be_visible()
    expect(page.locator('.lab-feedback')).to_contain_text('맞았어요')
    action(page, 'next').click()
    return kind

def main():
    out = ROOT / 'artifacts'; out.mkdir(exist_ok=True)
    html = (ROOT / 'preview.html').read_text()
    with sync_playwright() as p:
        executable = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
        kind = getattr(p, os.environ.get('PW_BROWSER', 'chromium'))
        browser = kind.launch(**({'executable_path': executable} if executable and kind is p.chromium else {}), headless=True, **({'args': ['--no-sandbox']} if kind is p.chromium else {}))
        tab = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=float(os.environ.get('SHOT_SCALE', '1')), locale='ko-KR', timezone_id='Asia/Seoul', reduced_motion='reduce')
        tab.evaluate('window.PRAISE_SHOW_ALL_PARTS=true')
        tab.on('pageerror', lambda e: ERRORS.append(str(e)))
        tab.route('**/*', lambda route: route.abort())
        tab.evaluate("""()=>{const memory=new Map([['praise-star.demo-actor','dad']]);
          const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>{memory.set(k,String(v));},removeItem:k=>memory.delete(k)};
          Object.defineProperty(window,'localStorage',{value:storage});Object.defineProperty(window,'sessionStorage',{value:storage});
          if(!crypto.randomUUID)crypto.randomUUID=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const s=[...b].map(n=>n.toString(16).padStart(2,'0')).join('');return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20);};}""")
        tab.set_content(html, wait_until='load')
        expect(tab.locator('#main-content')).to_be_visible()
        nav(tab, 'learning')
        form = tab.locator('[data-lab-form="child"]')
        form.locator('input[name="enabled"]').check()
        for track in ['math-bundle', 'math-times']:
            form.locator(f'input[name="lesson"][value="{track}"]').check()
        form.locator('button[type="submit"]').click()
        expect(tab.locator('[data-track-row="math-bundle"] select')).to_have_value('3')
        expect(tab.locator('[data-track-row="math-times"] select')).to_have_value('1')
        expect(tab.locator('[data-track-row="math-times"] select option')).to_have_count(11)
        passed('guardian opens the two sets; bundles start at level 3, times tables at the 2s')

        shots = {'dir': out}
        def child_set(track, size, name):
            role(tab, 'child'); nav(tab, 'learning')
            tab.locator(f'.kid-card[data-lesson-id="{track}"]').click()
            expect(tab.locator('.kid-dots i')).to_have_count(size)
            kinds = [solve(tab, shots, name) for _ in range(size)]
            expect(tab.locator('.kr-summary')).to_contain_text('끝까지 해냈어요')
            tab.screenshot(path=str(out / f'{name}-summary-390.png'), full_page=True)
            action(tab, 'restart').click(); action(tab, 'back').click()
            expect(tab.locator(f'.kid-card[data-lesson-id="{track}"]')).to_contain_text('✓ 오늘')
            return kinds
        def level(track, value):
            role(tab, 'dad'); nav(tab, 'learning')
            tab.locator(f'[data-track-row="{track}"] select').select_option(str(value))
            tab.locator(f'[data-lab-action="set-level"][data-track-id="{track}"]').click()
            expect(tab.locator(f'[data-track-row="{track}"] select')).to_have_value(str(value))

        role(tab, 'child'); nav(tab, 'learning')
        tab.screenshot(path=str(out / 'hands-on-child-list-390.png'), full_page=True)
        assert child_set('math-bundle', 4, 'bundle-l3') == ['tie'] * 4
        passed('child ties loose ones into bundles to add (level 3, with a level 2 last question)')
        kinds = child_set('math-times', 5, 'times-l1')
        assert kinds == ['plates', 'number', 'plates', 'number', 'number'], kinds
        passed('child fills plates by twos, skip counts and adds the same number (2s, level 1)')
        level('math-bundle', 6); shots.pop('tie', None)
        assert child_set('math-bundle', 4, 'bundle-l6') == ['take', 'take', 'take', 'tie']
        passed('child unties a bundle to subtract two-digit numbers (level 6)')
        level('math-bundle', 1)
        assert child_set('math-bundle', 4, 'bundle-l1') == ['build'] * 4
        passed('child lays bundles and ones to make a number (level 1)')
        level('math-times', 10); shots.pop('plates', None); shots.pop('plates-done', None)
        assert child_set('math-times', 5, 'times-l10')[:2] == ['plates', 'number']
        passed('the 9s open with plates of nine before the facts (level 10)')
        assert not ERRORS, ERRORS
        (out / 'math-hands-on-browser-results.json').write_text(json.dumps({'checks': CHECKS, 'errors': ERRORS}, ensure_ascii=False, indent=2))
        browser.close()

if __name__ == '__main__': main()
