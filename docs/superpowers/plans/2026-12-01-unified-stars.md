# 1차-C 통합 별 경제 실행 계획

**Goal:** 게임 챕터 클리어와 학습 완료가 보호자 설정에 따라 바로 또는 확인 후 별이 된다.
**Architecture:** `domain.ts`에 `earn` 설정·지급 판단·게임 사건 추가(칭찬 편지 + 기존 원장 재사용), `game-sync.ts`가 완료 챕터 증가를 사건으로 전송, 보호자 설정·확인 UI와 아이 홈 카드.
**Tech Stack:** 기존 그대로. DB 스키마 변경 없음, Edge `family-action` 재배포 필요.
**Spec:** docs/superpowers/specs/2026-12-01-unified-stars-design.md

## Global constraints
게임 소스 무변경. 기존 칭찬·상점·쿠폰·학습 "확인 후" 동작 무변경. 보호자가 켜기 전 아이 화면 무변경. 새 원장 종류 없음.

## Review focus
- 별 개수가 어떤 경로로도 클라이언트 입력에서 오지 않는가.
- 같은 챕터·같은 학습 기록이 두 번 지급되지 않는가(재전송, 두 기기, 대기 후 확인).
- 한도 초과분이 사라지지 않고 대기로 남는가.
- Edge 재배포 전후 어느 순서로 배포돼도 기존 기능이 깨지지 않는가.

## Tasks
- [x] 1: `earn` 설정 타입·기본값·`earn/save-settings`(admin, 버전 검사). RED→GREEN.
- [x] 2: 공통 지급 판단 함수(즉시/대기/없음)와 날짜별 자동 지급 합계. 표의 모든 칸 검사.
- [x] 3: `game/chapter-clear`(child), `earn/confirm`·`earn/dismiss`(admin). 챕터 목록은 게임 데이터에서 생성해 고정하고 일치 검사 추가.
- [x] 4: 학습 "바로 지급" 분기. 기존 `learning/praise` 회귀 검사.
- [x] 5: `game-sync.ts`: 완료 챕터 증가 감지 → 사건 전송 → 게임 화면 알림. 실패 시 다음 실행 재전송.
- [x] 6: UI: 보호자 "별 모으기 설정"·"확인할 별", 아이 홈 게임 카드·남은 별.
- [x] 7: 브라우저 시나리오, 문서(배포 순서·검증 기록), Edge 배포 묶음 갱신.
- [ ] 8 (보호자 작업 필요): Edge `family-action` 재배포 후 실기기 확인.
