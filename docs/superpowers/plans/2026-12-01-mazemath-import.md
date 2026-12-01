# 1차-A MazeMath 가져오기 실행 계획

**Goal:** MazeMath 모바일 웹판 15.2를 Good 저장소의 `games/mazemath/`로 옮기고, 한 번의 빌드·검사·배포로 `/game/`에 게시한다.
**Architecture:** subtree로 가져온 독립 게임 모듈 + Good 빌드가 산출물을 `dist/game/`으로 복사. 런타임 연결 없음.
**Tech Stack:** 기존 그대로(TypeScript 5.8.3, Node 22, Playwright). 새 런타임 의존성 없음.
**Spec:** docs/superpowers/specs/2026-12-01-mazemath-import-design.md

## Global constraints
게임 플레이 코드·저장 형식·칭찬 앱 동작 변경 없음. Unity 미포함. Supabase/DB 변경 없음. 병합 전에는 운영 배포에 영향 없음.

## Review focus
- 가져온 뒤 생성한 `dist/game/index.html`이 원본 저장소 빌드와 동일한가.
- 경로 수정이 검사 의미를 바꾸지 않았는가(검사 삭제·건너뛰기 금지).
- 게임 검사가 실패하면 Pages 배포가 막히는가.
- 서비스 워커·CSP·체험판(`preview.html`)에 의도하지 않은 영향이 없는가.

## Tasks
- [ ] 1: `Web/Instant` 히스토리를 분리해 `games/mazemath/`에 subtree add.
- [ ] 2: `quiz/build.cjs`, `quiz/browser.cjs`, `quiz/integration.test.cjs`의 저장소 경로를 새 위치로 수정. 원본 빌드와 바이트 비교.
- [ ] 3: `scripts/build.mjs`에서 게임 빌드 후 `dist/game/` 복사, `.gitignore`에 `games/mazemath/_site`·`TestResults` 추가, `npm run test:game` 스크립트 추가.
- [ ] 4: `ci.yml`에 `game` 작업(Node 검사 + Chromium/WebKit) 추가. Pages 워크플로는 `npm run build` 결과에 `/game/`이 포함되는지 확인.
- [ ] 5: Good 전체 검사와 게임 Node 검사 실행, 결과를 `docs/verification/MAZEMATH_IMPORT.md`에 기록. README·CURRENT_STATUS 갱신.
- [ ] 6 (병합·배포 후, 보호자 확인 필요): 실제 `/Good/game/` 확인 → MazeMath 저장소 Pages를 안내 페이지로 전환.
