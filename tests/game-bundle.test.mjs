import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

// `npm test` builds first, so dist/ reflects the current sources.
const INJECTED='<script src="../config.js"></script><script type="module">import {watch} from "../src/game-sync.js";watch(window);</script>\n';

test('the single build publishes the tested MazeMath 15.2 release as /game/play.html plus one sync line',()=>{
  assert.ok(existsSync('dist/index.html'),'praise app is built');
  const play=readFileSync('dist/game/play.html','utf8');
  assert.ok(play.includes("VERSION='15.2'"),'game is the generated 15.2 release, not the 15.1 baseline');
  assert.equal(play.split(INJECTED).length,2,'exactly one injected sync line');
  assert.equal(play.replace(INJECTED,''),readFileSync('games/mazemath/_site/index.html','utf8'),'apart from that line the published game equals the tested build output');
  assert.ok(play.indexOf(INJECTED)>play.lastIndexOf("VERSION='15.2'"),'sync loads after the game scripts');
});

test('/game/ is a fail-open launcher that reconciles then continues to the game',()=>{
  const launcher=readFileSync('dist/game/index.html','utf8');
  assert.ok(launcher.includes('import {launch} from "../src/game-sync.js"'));
  assert.ok(launcher.includes('<script src="../config.js"></script>'));
  assert.match(launcher,/setTimeout\(function\(\)\{location\.replace\('play\.html'\+location\.search\+location\.hash\);\},7000\)/,'continues even if the module never loads');
  assert.ok(launcher.includes('href="play.html"'),'manual link without scripts');
  assert.ok(!launcher.includes('supabase'),'no backend address or key is baked into the launcher');
  assert.ok(existsSync('dist/src/game-sync.js')&&existsSync('dist/src/auth.js'),'modules the launcher imports are published');
});

test('the game stays out of the praise shell, worker cache and standalone preview',()=>{
  const sw=readFileSync('dist/sw.js','utf8');
  assert.ok(!sw.includes('game/')&&!sw.includes('game-sync'),'service worker does not cache the game or its sync module');
  assert.ok(!readFileSync('preview.html','utf8').includes("VERSION='15.2'"),'standalone preview does not embed the game runtime');
  assert.ok(!readFileSync('games/mazemath/_site/index.html','utf8').includes('supabase'),'game runtime itself has no backend access');
});

test('the guardian test copy /game/test.html isolates its save and never loads the sync or star module',()=>{
  const page=readFileSync('dist/game/test.html','utf8');
  assert.ok(page.indexOf('mazemath.guardian-test.')<page.indexOf('</head>'),'storage sandbox runs before the game');
  assert.ok(!page.includes('game-sync')&&!page.includes('config.js'),'no cloud sync or star reports');
  assert.ok(page.includes('보호자 테스트 모드'));
});
