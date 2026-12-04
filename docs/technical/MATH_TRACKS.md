# 수학 세트 (기획서 03): 계산 사다리, 사고력, 유추·추론

기획: `plan/v1/03_math_v1.html`. 목록: `plan/v1/06_catalog_v1.html` 6장.

## 어디에 있나

| 파일 | 하는 일 |
|---|---|
| `supabase/functions/_shared/math-tracks.ts` | 10개 활동의 문제 생성, 그림·말 문제 묶음, 단계 조절 규칙(`nextTrack`) |
| `supabase/functions/_shared/learning-lab-content.ts` | 활동 목록에 10개 추가, `buildLabLesson(id, settings, seed, level)`, 순서 놓기(`order`) 답 확인 |
| `supabase/functions/_shared/learning-lab.ts` | 아이의 단계 저장(`learningLab.tracks`), 세트 완료 때 단계 이동, `learning-lab/set-level` |
| `src/learning-think.ts`, `src/learning-think.css` | 문제 화면: 풀이 예시, 단서 짚기, 3단계 힌트, 이유 고르기, 그림 |
| `src/learning-lab.ts` | 화면 연결, 아이 배우기 목록, 오늘의 모험 요일 구성, 보호자의 "단계" 패널 |

## 규칙

- 세트는 (활동, 단계, 씨앗 값)으로 정해진다. 서버가 같은 값으로 다시 만들어 답을 확인한다.
- 아이의 세트는 지금 단계로만 받는다. 단계가 그 사이 바뀌었으면 `QUOTE_CHANGED`로 돌려보낸다. 보호자 테스트는 어느 단계든 해 볼 수 있고 아이의 단계를 움직이지 않는다.
- 계산: 스스로 맞힌 것이 (채점 문항 − 1)개 이상인 세트가 서로 다른 날 두 번이면 한 단계 위로, 2개 이하인 세트가 두 번 이어지면 한 단계 아래로.
- 사고력·추론: 힌트 없이 2문항 이상 맞힌 세트가 세 번 이어지면 위로, ③번 힌트(같이 답 보기)나 "다음에 다시"로 끝낸 세트가 두 번 이어지면 아래로.
- 추론 세트의 첫 문항과, 단계가 바뀐 뒤 첫 세트의 첫 문항은 풀이 예시다. 채점하지 않는다.
- 걸린 시간은 어디에도 기록하지 않고 쓰지 않는다.
- 힌트 기록: ① 볼 곳 알려 주기 = `replay`, ② 한 단계 = `hint`, ③ 같이 답 보기 = `model`. 기존 답 기록의 `help` 칸을 그대로 쓴다.
- 별은 다른 학습과 같다(`learning-lab/complete-child`의 결과). 수학 세트는 별 규칙표의 `math-set`을 따른다. 단계가 오른 것에 대한 별(`level-up`)은 아직 연결하지 않았다.

## 배포

- `LAB_CONTENT_VERSION`과 기존 활동의 문제는 바뀌지 않았다. 서버를 다시 배포해도 main의 앱은 그대로 동작한다.
- 새 활동은 Edge Function `family-action`을 다시 배포해야 저장된다. 배포 전에는 dev 화면에서 세트를 끝까지 풀 수는 있지만 마지막 기록이 서버에서 거절된다(체험 모드는 배포 없이 동작).

## 테스트

- `tests/math-tracks.test.mjs`: 모든 활동·단계를 120개 씨앗으로 만들어 답이 하나뿐인지, 단계 규칙, 서버 흐름, 화면 흐름을 확인한다.
- `tests/math_tracks_browser_test.py`: 390px 화면에서 보호자 공개 → 아이가 다섯 종류의 세트를 끝까지.
