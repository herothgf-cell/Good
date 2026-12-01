# 1차-A: MazeMath 웹판을 Good 저장소로 가져오기

보호자 결정(2026-11-28, 2026-12-01): Good 저장소를 뼈대로 MazeMath **모바일 웹판(15.2)**을 합친다. Unity 본편은 기존 MazeMath 저장소에 보관만 한다. 전체 방향은 통합 기획서(Claude Docs "Good × MazeMath 통합 기획서")를 따른다.

이 단계의 목표는 **"한 저장소, 한 번의 빌드, 한 주소"**이며 두 앱의 동작은 바꾸지 않는다. 로그인 공유·클라우드 저장(1차-B)과 별 연결(1차-C)은 범위 밖이다.

## 접근

- `herothgf-cell/MazeMath`의 `Web/Instant/`만 `git subtree split`으로 떼어 `games/mazemath/`에 `git subtree add`한다. 웹판 커밋 히스토리는 유지하고 Unity 자산·씬·도구는 가져오지 않는다.
- 게임 소스는 고치지 않는다. 바꾸는 것은 빌드·검사 스크립트의 **경로뿐**이다(`Web/Instant/…` → `games/mazemath/…`, 산출물 `_site` → `games/mazemath/_site`).
- Good의 `scripts/build.mjs`가 게임 빌드(`games/mazemath/quiz/build.cjs`)를 실행해 결과를 `dist/game/index.html`로 복사한다. 체험판 `preview.html`에는 게임을 넣지 않는다.
- 배포 주소: `https://herothgf-cell.github.io/Good/game/`. 기존 `…/MazeMath/`와 **같은 출처(origin)**이므로 localStorage 저장 `mazemath.instant.v1`이 그대로 이어진다. 저장 이전 작업은 필요 없다.
- Good 앱 화면에는 아직 게임 메뉴를 추가하지 않는다(1차-B에서 보호자 공개 설정과 함께 추가). 이 단계에서 게임은 주소로만 접근한다.

## 검사와 배포 관문

- `Verify Praise Star` 워크플로에 `game` 작업을 추가한다: 10.1 회귀 Node 검사 → 15.2 빌드 → 퀴즈/경로 Node 검사 → Chromium·WebKit HTTP 브라우저 검사. MazeMath 저장소에서 쓰던 것과 같은 명령·같은 Playwright 버전(1.63.0)이다.
- Pages 배포는 지금처럼 `Verify Praise Star` 전체 성공 뒤에만 실행된다. 따라서 게임 검사가 실패하면 칭찬 앱도 배포되지 않는다(의도한 관문).
- Good의 기존 타입·단위·브라우저·DB 검사는 변경 없이 모두 통과해야 한다.

## 안전 경계

- 서비스 워커(`public/sw.js`)는 목록에 있는 앱 셸만 캐시하므로 `/game/` 요청에 관여하지 않는다. 이 단계에서 게임 오프라인 캐시는 추가하지 않는다.
- 게임은 인라인 스크립트로 된 단일 HTML이다. GitHub Pages에는 CSP 헤더가 없어 동작하지만, `vercel.json`의 `script-src 'self'`에서는 실행되지 않는다. 현재 운영 배포는 Pages이므로 Vercel용 `/game/` 예외는 **추가하지 않고** 제한으로 기록한다.
- 게임은 Supabase·가족 데이터·세션에 접근하지 않는다. 새 의존성, 분석, 외부 스크립트 없음.

## 옛 주소 처리 (별도 후속, 보호자 확인 후)

Good 쪽 배포가 실제로 확인된 뒤에 MazeMath 저장소의 Pages를 "새 주소로 안내" 페이지로 바꾸고 `Web/Instant` 자동 배포를 멈춘다. 그 전까지 옛 주소는 그대로 동작한다. 두 주소가 같은 저장 데이터를 쓰므로 병행 기간에 진행이 갈라지지 않는다. Unity 소스와 MazeMath 저장소 자체는 삭제하지 않는다.

## 완료 기준

1. `npm run build` 한 번으로 `dist/index.html`(칭찬 앱)과 `dist/game/index.html`(15.2)이 생긴다.
2. `dist/game/index.html`이 MazeMath `main`(1398c33)에서 만든 `_site/index.html`과 바이트 단위로 같다.
3. Good 기존 검사 전부와 MazeMath Node 검사 전부가 통과한다. 브라우저 검사는 CI의 Chromium/WebKit 결과를 근거로 한다.
4. 실제 Pages 주소 확인, 실기기 플레이, 옛 주소 안내는 병합·배포 후 별도로 확인하고 이 문서만으로 완료를 주장하지 않는다.
