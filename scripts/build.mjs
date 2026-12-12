import {loadPublicConfig} from './env.mjs';
import {checkDeployment} from './deployment.mjs';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync,rmSync,existsSync} from 'node:fs';
import path from 'node:path';
const config=loadPublicConfig(process.env,existsSync('.env.local')?readFileSync('.env.local','utf8'):'');
const mode=checkDeployment(config,{requireCloud:process.env.REQUIRE_CLOUD_CONFIG==='1'});
console.log(`Building ${mode} mode.`);
rmSync('dist',{recursive:true,force:true});
execFileSync(process.platform==='win32'?'tsc.cmd':'tsc',['-p','tsconfig.json'],{stdio:'inherit',shell:process.platform==='win32'});
cpSync('public','dist',{recursive:true});
// MazeMath mobile web: build the tested release and publish it under /game/ (separate page, no shared runtime).
execFileSync(process.execPath,['games/mazemath/quiz/build.cjs'],{stdio:'inherit'});
// /game/play.html is the tested release plus one line that loads the cloud-save watcher; /game/ is a fail-open
// launcher that reconciles the save first. The game sources and games/mazemath/_site stay untouched.
const gameHtml=readFileSync('games/mazemath/_site/index.html','utf8');
const gameSync='<script src="../config.js"></script><script type="module">import {watch} from "../src/game-sync.js";watch(window);</script>\n';
if(gameHtml.split('</body>').length!==2)throw new Error('Unrecognized game page; review before injecting the sync line.');
mkdirSync('dist/game',{recursive:true});
writeFileSync('dist/game/play.html',gameHtml.replace('</body>',gameSync+'</body>'));
// /game/test.html: guardian test copy. No cloud sync and no star reports, and every "mazemath.*" storage key is
// moved under "mazemath.guardian-test.*" before the game runs, so the child's save on this device is never touched.
const gameSandbox='<script>(function(){var P="mazemath.",T="mazemath.guardian-test.",S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem;function m(k){k=String(k);return k.indexOf(P)===0&&k.indexOf(T)!==0?T+k.slice(P.length):k;}S.getItem=function(k){return g.call(this,m(k));};S.setItem=function(k,v){return s.call(this,m(k),v);};S.removeItem=function(k){return r.call(this,m(k));};window.MM_GUARDIAN_TEST=true;})();</script>';
const testBadge='<div data-guardian-test role="status" style="position:fixed;left:50%;bottom:max(8px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;pointer-events:none;padding:4px 12px;border-radius:999px;background:rgba(29,36,51,.82);color:#ffe7a3;font:700 12px/1.4 system-ui,sans-serif;white-space:nowrap">보호자 테스트 모드 · 별·아이 저장에 영향 없음</div>\n';
if(gameHtml.split('<head>').length!==2)throw new Error('Unrecognized game page head; review before injecting the test sandbox.');
writeFileSync('dist/game/test.html',gameHtml.replace('<head>','<head>'+gameSandbox).replace('</body>',testBadge+'</body>'));
writeFileSync('dist/game/index.html',`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#1d2433"><title>모모의 공방 모험</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1d2433;color:#f4f1e8;font-family:system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;text-align:center}a{color:#f2b84b}</style></head><body><main><p>모험을 불러오는 중이에요…</p><p><a href="play.html">바로 시작하기</a></p></main><script>setTimeout(function(){location.replace('play.html'+location.search+location.hash);},7000);</script><script src="../config.js"></script><script type="module">import {launch} from "../src/game-sync.js";launch(window);</script></body></html>\n`);
const styles=['src/styles.css','src/experience.css','src/learning.css','src/learning-lab.css','src/learning-dictation.css','src/learning-realtime.css','src/learning-mobile.css','src/english.css','src/learning-think.css','src/learning-mat.css','src/kid.css'].map(file=>readFileSync(file,'utf8')).join('\n');
writeFileSync('dist/styles.css',styles);
writeFileSync('dist/config.js',`window.PRAISE_CONFIG = ${JSON.stringify(config)};\n`);
// 모모의 블록 섬 (/game/island/): 빌드 단계가 없는 모듈 그대로 복사한다. 테스트 파일은 올리지 않는다.
cpSync('games/island','dist/game/island',{recursive:true,filter:src=>!/\.(test\.mjs|cjs|md)$/.test(src)});
execFileSync(process.platform==='win32'?'tsc.cmd':'tsc',['-p','tsconfig.json','--module','CommonJS','--moduleResolution','Node','--outDir','.bundle'],{stdio:'inherit',shell:process.platform==='win32'});
const modules=[];
function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())walk(p);else if(p.endsWith('.js')){const id=path.relative('.bundle',p).split(path.sep).join('/');modules.push(`${JSON.stringify(id)}:function(module,exports,require){\n${readFileSync(p,'utf8')}\n}`);}}}
walk('.bundle');
const js=`(()=>{const modules={${modules.join(',\n')}};const cache={};function load(id){if(cache[id])return cache[id].exports;if(!modules[id])throw Error('Missing module '+id);const module={exports:{}};cache[id]=module;modules[id](module,module.exports,(req)=>{const parts=(id.slice(0,id.lastIndexOf('/')+1)+req).split('/');const resolved=[];for(const part of parts){if(part==='..')resolved.pop();else if(part!=='.'&&part!=='')resolved.push(part);}return load(resolved.join('/'));});return module.exports;}load('src/main.js');})();`;
const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#7550c8"><title>연준이의 칭찬 별나라 · 체험판</title><style>${styles}</style></head><body><div id="app"></div><dialog id="modal"></dialog><div id="toast" role="status" aria-live="polite"></div><script>window.PRAISE_STANDALONE=true;window.PRAISE_CONFIG={supabaseUrl:'',supabaseAnonKey:''};${js.replaceAll('</script','<\\/script')}</script></body></html>`;
writeFileSync('preview.html',html);
rmSync('.bundle',{recursive:true,force:true});
console.log('Built dist/ and standalone preview.html (no external runtime dependencies).');
