# 통합 1차-C 검증 기록 (2026-12-01)

## 실행한 검사 (클라우드 개발 컨테이너)

| 검사 | 결과 |
|---|---|
| `npm run typecheck` | 통과 |
| `npm test` | 568개 통과 (신규: `earn-domain` 12개, `game-sync` 사건 7개) |
| `tests/unified_stars_browser_test.py` | 13개 시나리오 통과 |
| 기존 브라우저 검사 (experience, learning, learning_integrated, letters_rules, game_sync, time_coupons, mobile_learning) | 통과 |

브라우저 시나리오는 빌드된 앱·실제 게임 화면·실제 동기화 모듈·실제 서버 규칙(`domain.ts`)을 쓰고, 네트워크와 Edge Function 자리만 테스트용 대역입니다. 챕터 클리어는 게임이 쓰는 저장 값을 직접 바꿔 흉내 냈습니다.

확인한 내용: 기본값에서 지급·화면 변화 없음 / 설정 후 아이 홈 카드 / 이전에 끝낸 장 미전송 / 새 장 1건 전송(별 개수 없음)·편지·알림 / 한도 초과 시 대기 / 보호자 확인 1회만 지급 / 주지 않기 / 재실행 시 재전송 없음 / 보호자 세션 미전송 / Edge 미배포 시 조용히 거절.

## 확인하지 못한 것

- **실제 Supabase Edge Function 재배포와 실기기 동작.** 이 컨테이너에서는 Supabase에 접속할 수 없습니다.
- 실제 게임 플레이로 챕터를 끝냈을 때의 전체 흐름(저장 시점 포함)은 실기기에서 확인이 필요합니다.
- 학습 "바로 지급"은 서버 규칙 단위 검사와 문구 변경만 했고, 브라우저 시나리오는 추가하지 않았습니다.
