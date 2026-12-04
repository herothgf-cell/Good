# 모모의 블록 섬

옆에서 보는 2D 블록 세계 게임(기획서 `plan/v1/04_game_v1.html`). 빌드 단계 없이 `scripts/build.mjs`가 `dist/game/island/`로 복사한다.

- `js/world.js` 지형·설계도·캐기와 놓기 규칙, `js/problems.js` 문제 생성(계산 C1~C7, 묶어 세기, 무늬 규칙, 영어 이름표), `js/quests.js` 퀘스트와 제작법, `js/hangul.js` 한글 타자(두벌식 글쇠 풀이), `js/save.js` 저장. 모두 화면 없이 테스트한다(`tests/island-game.test.mjs`).
- `js/game.js` 화면과 조작, `js/ui.js` 대화 상자와 문제 풀이, `js/typing.js` 타자 공방(키보드가 있는 컴퓨터용), `js/art.js` 코드로 그린 그림, `js/stars.js` 퀘스트 별 알림.
- 저장은 기기의 `localStorage`(`island.save.v1`). `?test=1`은 보호자 테스트로, 다른 칸에 저장하고 별을 알리지 않는다.
- 퀘스트와 타자 단계의 첫 통과는 서버의 `game/quest-clear`로 알린다. 별은 서버가 보호자 설정(게임 별)으로 정한다. 목록은 `supabase/functions/_shared/domain.ts`의 `ISLAND_QUESTS`와 같아야 한다(`tests/island-server.test.mjs`).
- 아직 없는 것: 다른 기기와의 저장 동기화, 학습 프로필에서 난이도 읽기(지금은 게임 안 보호자 설정), 나머지 섬.
