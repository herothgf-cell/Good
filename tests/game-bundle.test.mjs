import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

// `npm test` builds first, so dist/ reflects the current sources.
test('the single build publishes the MazeMath 15.2 release under /game/',()=>{
  assert.ok(existsSync('dist/index.html'),'praise app is built');
  assert.ok(existsSync('dist/game/index.html'),'game is built into dist/game');
  const game=readFileSync('dist/game/index.html','utf8');
  assert.ok(game.includes("VERSION='15.2'"),'game is the generated 15.2 release, not the 15.1 baseline');
  assert.equal(game,readFileSync('games/mazemath/_site/index.html','utf8'),'published game equals the tested build output');
});

test('the game stays a separate page: not in the praise shell, worker cache or standalone preview',()=>{
  const sw=readFileSync('dist/sw.js','utf8');
  assert.ok(!sw.includes('game/'),'service worker does not cache the game');
  assert.ok(!readFileSync('preview.html','utf8').includes('mazemath.instant'),'standalone preview has no game');
  assert.ok(!readFileSync('dist/game/index.html','utf8').includes('supabase'),'game has no backend access in phase 1-A');
});
