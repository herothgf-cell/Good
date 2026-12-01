# 1차-B 게임 로그인 공유·서버 저장 실행 계획

**Goal:** 아이 세션으로 게임 진행을 Supabase에 저장하고 다른 기기에서 이어 한다.
**Architecture:** `game_saves` 테이블 + CAS RPC 2개, Good의 `src/game-sync.ts`(순수 결정 함수 + 클라이언트), 빌드가 만드는 입구 페이지와 `play.html`. 게임 소스 무변경.
**Tech Stack:** 기존 그대로. 새 의존성 없음.
**Spec:** docs/superpowers/specs/2026-12-01-game-cloud-save-design.md

## Global constraints
Fail-open, child 전용 쓰기, 가족 상태 JSON·Edge Function 무변경, 게임 저장 형식 무변경.

## Review focus
- 어떤 실패에서도 입구가 게임으로 넘어가는가(4초 상한).
- 보호자 세션이 아이 진행을 덮어쓸 수 없는가(클라이언트와 DB 양쪽).
- 양쪽이 바뀐 경우 덜 진행한 쪽이 사라지지 않고 백업되는가.
- 오래된 기기의 올리기가 CAS로 거절되는가.

## Tasks
- [x] 1: 마이그레이션(`game_saves`, `game_save_get/put`)과 `tests/db_test.py` 권한·CAS·크기 검사.
- [x] 2: `src/game-sync.ts` 결정 함수·지문·진행 비교, RED→GREEN 단위 검사.
- [x] 3: 클라이언트(세션 재사용, 역할 확인, 받기/올리기, 플레이 중 감시)와 가짜 서버 검사.
- [x] 4: 빌드: 입구 `index.html`, `play.html` 스크립트 주입, 번들 검사 갱신. 게임 브라우저 검사는 주입 전 산출물을 계속 검사.
- [x] 5: 전체 검사, 문서(배포 안내·검증 기록·README·CURRENT_STATUS).
- [ ] 6 (보호자 작업 필요): Supabase에 마이그레이션 적용 후 아이 기기에서 확인.
