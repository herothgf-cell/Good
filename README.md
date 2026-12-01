## 통합 1차-C: 게임·학습으로 별 모으기 (적용 준비된 변경)

게임의 새 장 클리어와 학습 완료가 보호자 설정에 따라 바로 또는 확인 후 별이 됩니다. **처음 값은 모두 미지급**이며 새로 깨는 장부터 셉니다. **Edge Function `family-action` 재배포가 필요합니다**(DB 변경 없음). [사용·적용 안내](docs/technical/UNIFIED_STARS.md) · [설계](docs/superpowers/specs/2026-12-01-unified-stars-design.md) · [검증 기록](docs/verification/UNIFIED_STARS.md).

## 통합 1차-B: 게임 진행 서버 저장 (적용 준비된 변경)

`/game/`이 입구가 되어 아이 기기의 게임 진행을 Supabase에 저장하고 다른 기기에서 이어 합니다. 게임 소스는 그대로이며, 서버가 없거나 로그인하지 않아도 게임은 지금처럼 동작합니다. **DB 마이그레이션 1개를 적용해야 켜집니다.** [사용·적용 안내](docs/technical/GAME_CLOUD_SAVE.md) · [검증 기록](docs/verification/GAME_CLOUD_SAVE.md).

## 통합 1차-A: MazeMath 웹판 포함 (적용 준비된 변경)

`games/mazemath/`에 모모의 공방 모험 15.2(모바일 웹판)를 히스토리와 함께 가져왔습니다. `npm run build`가 게임을 `dist/game/`에 함께 만들고, 배포 후 주소는 `…/Good/game/`입니다. 칭찬 앱 화면·별·쿠폰과는 아직 연결하지 않았습니다. [설계](docs/superpowers/specs/2026-12-01-mazemath-import-design.md) · [검증 기록](docs/verification/MAZEMATH_IMPORT.md). 게임 검사: `npm run test:game`, `npm run test:game:browser`.

## v0.11 통합 대화와 편지 관리

AI 글·음성을 같은 말풍선 대화로 표시하고, 행동 삭제/순서 수정·새 편지/보관함 분리·칭찬일자 선택을 추가했습니다. [사용 안내](docs/technical/CHAT_LETTERS_V11.md)와 [검증 범위](docs/verification/CHAT_LETTERS_V11_REVIEW.md)를 참고하세요. 학습은 보호자 테스트 전용입니다.

# 연준이의 칭찬 별나라 ✦

**v0.8.0 · 가족 공동 칭찬·쿠폰·보호자 학습 테스트 웹앱**

소스 저장소: **herothgf-cell/Good**. TypeScript 정적 PWA + Supabase로 만들었습니다.

> **중요:** GitHub에 소스를 올리는 것과 가족 공유 서비스를 운영하는 것은 다릅니다. Supabase DB/함수와 웹 호스팅을 연결하기 전에는 **체험판**이며 기록이 기기마다 다릅니다. 실제 가족 기록, 비밀번호, `service_role` 및 `sb_secret_…` 키를 이 저장소에 올리지 마세요.

## 구현 기능

- 가족 칭찬: 1~3개 별, 사유·지급자 기록, 지급 오류 정정.
- 확정 상점: 원하는 선물 교환, 잔액·재고 검사, 목표 선물.
- 꽝 없는 뽑기: 아이 화면에서는 기본 숨김. 보호자 설정에서 공개/숨김 전환. 비용·일일 횟수·확률 편집, 결과 저장, 중복 요청 방지.
- 보관함: 사용 요청 → 보호자 승인 → 사용 완료, 취소·반려.
- 시간 쿠폰: TV 30분 이용권 등을 분 단위로 나눠 지급·사용. 남은 시간과 사용 이력 표시, 보호자 사용 완료 시에만 차감. [사용법](docs/technical/TIME_COUPONS.md).
- 새 보호자 학습 테스트: 영어 회화·단어 회상·ai/ay 읽기와 두 자리 계산·돈 응용·시계·달력·묶음·규칙 등 9개 활동. 직접 입력, 영역별 설정, 도움/관찰 기록. 새 활동은 보호자만 사용하며 별 0개·아이 미공개입니다. [v0.8 사용법과 AI 연결](docs/technical/LEARNING_V2.md).
- 이전 v0.7 학습 기록·공개 설정은 별도 이전 메뉴에서 보존합니다. [이전 사용법](docs/technical/LEARNING_LAB.md).
- 보호자 AI 대화 시험: 서버에서 음성 인식과 짧은 AI 응답, 기기의 영어 음성 재생. 서버 키와 활성화 설정이 있어야 하며 음성·대화 전문은 앱에 저장하지 않습니다. 아이 음성 공개는 포함하지 않습니다.
- 가족 공유 코드: 성인 로그인, 아이 기기 연결, 1회용 초대, 역할별 권한, 15초 갱신.
- 보상 관리·칭찬 기록·JSON/CSV 내보내기, 모바일 화면, PWA 자산.

**v0.2 추가:** Supabase 신형/레거시 서버 키 지원, 공개 설정 사전 검사, GitHub 자동 검사, PostgreSQL 권한·동시 요청 테스트, 선택형 Pages 배포 워크플로.

## PC에서 실행

Node.js 22 이상과 npm을 설치한 뒤 이 저장소를 내려받고 프로젝트 폴더에서 실행합니다.

```powershell
npm ci
npm run dev
```

표시된 `http://localhost:3000`으로 접속합니다. Windows에서는 `start-dev.cmd`도 사용할 수 있습니다. 변경 후 다시 실행해야 하며 자동 핫 리로드는 없습니다.

```powershell
npm run typecheck
npm test
npm run build
```

`dist/`는 웹 서버 배포용입니다. 생성된 `preview.html`은 설치 없이 파일로 열 수 있는 **체험판**입니다. 체험판의 별 23개·쿠폰 1개는 샘플이며 실제 가족 생성 시 별은 0개입니다. 체험판 역할 전환은 보안 인증이 아닙니다.

## 가족 공유 연결

자세한 순서: **[배포 안내](docs/technical/DEPLOYMENT.md)**.

1. 새 Supabase 프로젝트에 `supabase/migrations/202610260001_praise_star.sql`을 적용하고 `family-action` 함수를 배포합니다.
2. `.env.example`을 참고해 공개 URL과 공개 키만 설정합니다.
3. `npm run check:deploy`로 설정을 확인하고 Vercel 또는 GitHub Pages에 배포합니다.
4. 보호자가 로그인해 가족을 만들고 다른 가족·아이 기기를 초대합니다.

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_KEY
```

`SUPABASE_ANON_KEY`도 호환됩니다. `check:deploy`는 **설정 형식 검사**이며 실제 서버 접근 성공을 보증하지 않습니다. 공유 모드 배포의 프로세스 환경 변수에 `REQUIRE_CLOUD_CONFIG=1`을 설정하면 (`.env.local`에 적는 것만으로는 적용되지 않음) 설정 누락으로 체험판이 잘못 게시되는 것을 막습니다.

## GitHub에서 검사 / Pages 배포

- **Actions → Verify Praise Star:** 커밋마다 타입·도메인/동시성 자동 검사·기존 화면·시간 쿠폰·학습 브라우저 시나리오·PostgreSQL 검사를 실행합니다. 결과와 체험판은 실행 상세의 Artifacts에서 받습니다.
- **Pages를 사용할 때:** Settings → Pages → Source를 **GitHub Actions**로 설정한 뒤 Actions → **Deploy family web app to Pages** → Run workflow를 실행합니다.
- `demo`는 서버 없는 체험판, `cloud`는 공유 서버 연결용입니다. `cloud`는 Settings → Secrets and variables → Actions → **Variables**에 공개 URL/공개 키가 있어야 합니다. 서버 비밀 키는 넣지 않습니다.
- Pages를 켠 경우 예상 주소는 `https://herothgf-cell.github.io/Good/`입니다. **실제 배포 성공 전에는 접속 가능한 주소라고 간주하지 마세요.**

Vercel은 `vercel.json`의 Other / `npm run build` / `dist` 설정을 사용합니다. 서비스 가입·연결·Pages 설정은 별도 단계입니다.

## 확인한 검증 결과

2026-10-26 [GitHub 실제 실행](https://github.com/herothgf-cell/Good/actions/runs/40338145636)에서 `npm ci`, 타입 검사, **83개 자동 검사·13개 브라우저 시나리오·15개 PostgreSQL 시나리오 그룹**이 통과했습니다. DB는 테스트 Auth 스키마를 사용하며 실제 Supabase 서비스 연결 검증과는 다릅니다. 이후 변경은 Actions의 최신 결과를 확인하세요.

## 문서

- [현재 개발 상태와 다음 작업](docs/CURRENT_STATUS.md)
- [구조와 보안 경계](docs/technical/ARCHITECTURE.md)
- [서버 연결과 배포](docs/technical/DEPLOYMENT.md)
- [검증 결과와 한계](docs/verification/TEST_REPORT.md)
- [이번 작업 계획](docs/superpowers/plans/2026-10-26-good-repository.md)

아직 포함하지 않은 기능: QR 초대, 보상 사진, 주간 사용 제한, 천장, 알림, 다자녀, JSON 복원 UI. 실제 기기 간 공유·동시 거래와 iPhone/Android 설치는 서버 배포 후 별도로 검증해야 합니다.

## 통합 영어 v0.10 (적용 준비된 변경)

- 기존 채팅 화면에서 같은 답변을 글과 AI 생성 음성으로 제공합니다.
- 단어 회상과 문장 읽기를 `파닉스 · 듣고 읽고 쓰기`로 통합합니다.
- 제공된 **15분 파닉스**의 22개 단원 순서와 출처를 유지합니다.
- [통합 영어 사용·배포 안내](docs/technical/LEARNING_INTEGRATED_ENGLISH.md)
- [원자료 대응표](docs/references/PHONICS_15MIN.md)
- [검증 및 남은 확인](docs/verification/INTEGRATED_ENGLISH_REVIEW.md)

현재 작업 패키지는 로컬 검증본입니다. GitHub와 Supabase 운영 반영은 별도 배포 단계이며, 문서만으로 배포 완료를 뜻하지 않습니다.
