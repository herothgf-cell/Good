# 1차-A MazeMath 가져오기 — 검증 기록 (2026-12-01)

- 원본: `herothgf-cell/MazeMath` main `1398c33`의 `Web/Instant` (웹판 커밋 48개를 subtree로 유지).
- 위치: `games/mazemath/`. 게임 플레이 소스는 수정하지 않았다. 바뀐 것은 `quiz/build.cjs`·`quiz/browser.cjs`·`quiz/integration.test.cjs`의 저장소 경로, README의 명령 경로, 그리고 `games/mazemath/package.json`(`"type":"commonjs"`) 추가다. 마지막 항목은 Good 루트가 ES module 패키지라 게임의 `.js`가 CommonJS로 읽히도록 하기 위한 것이다(없으면 회귀 검사 22개가 모두 실패함을 확인).

## 동일성

원본 저장소에서 만든 `_site/index.html`과 Good의 `dist/game/index.html`의 SHA-256이 같다.

`a28b6b645334b2cc31124e165b6381cc8a6ee43bd14187e900c2721f07996a19` (194,475 bytes)

## 이 개발 환경에서 실행한 결과

| 검사 | 결과 |
|---|---|
| `npm run typecheck` | 통과 |
| `npm test` (Good 단위·통합 + 새 `game-bundle` 2개) | 542/542 통과 |
| `npm run test:game` (10.1 회귀 22 + 15.2 퀴즈·경로 14) | 36/36 통과 |
| `npm run test:game:browser`, Chromium, 실제 HTTP | 15개 챕터 골렘 연속 문제와 사고력·저장 새로고침·모바일 레이아웃 통과 |

`game-bundle` 검사는 빌드 연결 전에 실패(RED), 연결 후 통과(GREEN)를 확인했다.

## 여기서 실행하지 않은 것

- WebKit 브라우저 검사와 Good의 Python 브라우저 시나리오·PostgreSQL 검사: PR의 GitHub Actions 결과가 근거다.
- 실제 `https://herothgf-cell.github.io/Good/game/` 접속, 기존 기기의 저장 이어하기, iPad/휴대폰 플레이: 병합·배포 후 확인 필요.
- Vercel 배포에서는 `vercel.json`의 CSP(`script-src 'self'`) 때문에 인라인 스크립트인 게임이 실행되지 않는다. 운영 배포는 Pages이므로 변경하지 않았다.
- 옛 `…/MazeMath/` 주소 안내 전환은 하지 않았다(계획 6번, 보호자 확인 후).

## CI에서 발견한 기존 검사 문제 (이 변경과 무관)

첫 CI 실행에서 `tests/learning_integrated_browser_test.py`가 실패했다. `main`(40d622a)을 그대로 받아 최신 Chromium으로 실행해도 같은 줄에서 실패하므로 가져오기 때문이 아니다. 원인은 새 Chromium이 `align-self:flex-end`의 계산값을 `flex-end`가 아닌 다른 문자열(`flow-end`)로 돌려주는 것이다. CSS와 화면은 그대로다. 검사를 문자열 비교에서 **실제 말풍선 위치(사용자 오른쪽, AI 왼쪽) 비교**로 바꿨고, 검사를 건너뛰거나 끄지 않았다. 수정 후 Good 브라우저 시나리오 9개 파일을 이 환경의 Chromium으로 모두 실행해 통과했다.
