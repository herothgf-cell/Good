# 영어 진도 (기획서 02)

아이의 영어는 보호자 테스트 설정과 따로 `state.english`에 저장한다. 보호자가 "연준이에게 열기"에서 파닉스(`english-phonics`)를 열면 진도가, AI 영어 회화(`english-conversation`)를 열면 아이용 AI 톡이 열린다.

| 파일 | 내용 |
|---|---|
| `supabase/functions/_shared/english-bank.ts` | 구간 A~E, 진단 문항 낱말, AI 톡 상황과 준비된 대화 |
| `supabase/functions/_shared/english.ts` | 상태, 회차 만들기, 채점, 숙달·복습 규칙, 낱말장 |
| `src/english.ts`, `src/english.css` | 아이 화면(낱말 탐험, 회차, 낱말장, AI 톡)과 보호자 "영어 진도" |
| `tests/english-domain.test.mjs` | 규칙 검사 |

## 명령

| 명령 | 누가 | 하는 일 |
|---|---|---|
| `english/placement` | 아이 | 진단 한 구간(4문항) 기록. 3개 이상이면 다음 구간, 아니면 틀린 규칙의 단원에서 시작. 하루 두 구간 |
| `english/complete-session` | 아이 | 빠른 확인·회차·복습 기록. 서버가 같은 회차를 다시 만들어 답을 확인한다 |
| `english/complete-talk` | 아이 | AI 톡 한 번 기록. 쓴 과정 낱말에 "말해요" 표시 |
| `english/set-unit` | 보호자 | 시작 단원 지정. 그 단원은 첫 낱말부터 가르친다 |
| `english/reset-placement` | 보호자 | 낱말 탐험 다시 열기. 배운 기록은 그대로 |

수치(80%, 두 날, 절반 미만 두 번, 통과 3개, 하루 두 구간)는 `english.ts`의 `MASTERY`, 복습 간격은 `REVIEW_DAYS`에 있다.

## 배포

- `family-action`: 새 명령 5개. 재배포 전에는 아이 화면에서 기록이 저장되지 않는다.
- `learning-coach`: 진단 낱말의 AI 음성(`unitId: "placement"`)과 아이의 AI 대화 차례 예약. 재배포 전에는 진단 소리가 기기 음성으로 나온다.
- `learning-realtime`: 아이용 AI 톡의 실시간 음성(`start`에 `scene`). 보호자가 AI 영어 회화를 열어 둔 동안만 아이 기기를 받는다. 재배포 전에는 AI 톡이 준비된 대화로 동작한다.
- DB 변경 없음. 운영(`main`) 화면은 새 명령을 쓰지 않으므로 영향이 없다.

## 남은 일

- 아이용 AI 톡의 실시간 음성은 실제 계정으로 아직 확인하지 못했다(자동 검사와 체험 모드의 준비된 대화만 확인).
- 낱말장과 게임 아이템 연결(04).
