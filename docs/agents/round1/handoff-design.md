# 인계 — 디자인·UX팀 (2026-11-26)

다음 디자인·UX팀 대화가 이 문서 하나로 이어서 일할 수 있게 쓴다. 규칙은 CLAUDE.md(프로젝트)가 먼저다. 업무 지시와 보고 창구는 팀장 세션이다.

## 1. 지금 상태 (한 줄씩)

- 미커밋 변경 없음. 마지막 디자인·UX팀 커밋은 31d6705(P-011)이다. 이후 mvp 끝은 9f47b1b(팀장 문서)다.
- 운영 배포: 6ad24ea 까지만 운영에 있다. 횟수 표시 묶음 · P-010 · P-011 · 카드뉴스는 팀장이 묶어 배포한다(배포 요청 보냄). 팀은 `mvp:main` 을 올리지 않는다.
- 그림 AI: 대표 승인 10장을 썼다. 요청 5번, 서버 안 재시도 포함 최대 10장. 더 그리려면 팀장에게 장수·금액을 먼저 말한다.

## 2. 열린 일

| 일 | 상태 | 근거 |
|---|---|---|
| **P-012 묶음 ① "바로 할 것"** | 다음 대화에서 시작한다(팀장 지시). 대표 결정 없이 가능하다:<br>• 작업 화면 묶음 제목 16→20<br>• 휴대폰 1단계 아래 띠 바닥 고정<br>• 내 디자인 빈 상태 · 마이페이지 빈 카드<br>• 휴대폰 로그인 배경 포스터<br>• 편집 작업판 `#eef0f3`→`subtle`<br>• 홈 주황 줄이기<br>• 요금제 카드 버튼 → 아래 주 버튼 하나 | `docs/design/ux-review-2026-11-26/design-opinion.md` 6-4 ① · `audit.md` |
| P-012 묶음 ② 공용 부품 통일 · ③ 홈 다시 짜기 · DESIGN.md 고치기 · 로그인 늦추기 · 구역 문구 | **대표 결정 대기 — 답 오기 전 손대지 않는다** | design-opinion.md 6-5 · references.md |
| 운영 확인 (배포 뒤) | 아래를 실제 사이트에서 [운영 반영]으로 확인:<br>• P-002 ⑥ 누름 4번 · 헬스장 예시<br>• 횟수 표시(체험·등급 계정)<br>• P-004 수정 화면 다섯 동작(떼기 1~2번, 허락 5번 안)<br>• P-010 카톡 안 브라우저(대표 폰)<br>• P-011 14일 유지(대표)<br>• 카드뉴스 버튼 | P-002-create.md · P-004-editor-ux.md · 배포 요청 메시지 |
| 헬스 "미니멀" 예시 그림 | 예산 한도로 안 그렸다(짜임 그림으로 보임) | b1aa9c7 |
| 체험 대기 계정의 만들기 옆 | 지금 "유료 전용" → "오늘 무료 체험 마감"으로 맞추면 더 정확하다. 요금제팀 다음 묶음 후보이고, 지금 고칠 필요 없다 | P-003-charges.md 17장 |
| 빈 편집기 휴대폰 템플릿 패널이 캔버스를 미는 것 | 업데이트 예정이다. CLAUDE.md 줄은 팀장이 적는다 | P-004-editor-ux.md 남은 문제 2 |
| 엔진 품질 (기능전담팀 몫, 알림만 함) | • 헬스 "컬러 블록"이 포스터를 회색 벽 목업처럼 그림<br>• 음식점 16:9 풀 사진·점심 특선 글자 검사 2번 탈락 | 기능전담팀에 보낸 메시지 |

## 3. 근거 문서

- 이번 라운드 결과:
  - `docs/agents/round1/P-002-create.md` (만들기 재구성)
  - `P-001-screens.md` (화면·문구)
  - `P-004-editor-ux.md` (수정 화면 조작)
  - `docs/design/ux-review-2026-11-26/audit.md` · `design-opinion.md` (P-012)
- 다른 팀 근거:
  - `P-002-measure.md`(서비스기획 전·후 측정)
  - `P-001-audit.md` · `P-001-naming.md`(점검표·동작 이름 표)
  - `P-003-charges.md`(차감·횟수 표시 기준, 7·8·12·15·17장)
  - `P-007-mobile-app.md`
  - `handoff-service-planning.md`
- 이용 횟수 표시 함수: `src/components/auto-banner/usage.ts`
  - `accountOf` · `remainLabel(account, balance, trial)` · `makeUseLabel` · `usedTail`
  - 이름이 `use…`로 시작하면 리액트 훅 규칙(eslint)에 걸려 `usedTail` 로 지었다.
- 체험 잠금 말: `src/lib/credits/trialLock.ts` `TRIAL_LOCK_LABEL`("유료 전용") · `trialLocked`.
- 만들기 단계 막대: `StepBar.tsx`. 1단계 접힘·자동 넘김은 `BriefForm.tsx`(`folded`, `advance`, `data-part`).

## 4. 로컬 시험 (로그인 뒤 화면 보기)

- 앱: `.claude/launch.json` 의 `promo-dev`(3000). 이미 떠 있으면 같이 쓴다.
- 에뮬레이터: 서비스기획·요금제팀이 띄운다. auth 127.0.0.1:9099 · firestore 8080 · storage 9199. 밤사이 꺼지면 데이터가 비고, 이 컴퓨터에는 Java 가 없다.
- 시험 계정 만들기 (구글 창은 내장 브라우저에서 팝업이 안 열림). localhost:3000 페이지에서 JS 로 한다.
  1. `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake-api-key` 에 POST 한다.
     - `{ requestUri: "http://localhost", postBody: "id_token=" + encodeURIComponent(JSON.stringify({ sub, email: "…@example.test", email_verified: true })) + "&providerId=google.com", returnSecureToken: true }`
  2. 받은 `idToken` 으로 `/api/auth/session` 에 `{ idToken, consents: { terms: true, privacy: true, marketing: false } }` 를 POST 한다. 그러면 무료 체험 손님 세션이 생긴다.
  3. 처음이면 `/create/welcome` → "건너뛰기".
- 로컬은 `AI_MODE=mock` + 그림 키 없음이라 분석·그림은 안 된다(결과 화면은 운영에서만 보인다).
- 로그인 없이 화면만 보려면 `__session=아무값` 쿠키로 /create 가 열린다(손님 기능은 안 보임).
- 실제 사이트는 관리자 구글 로그인이 있어야 한다. 브라우저를 다시 켜면 로그아웃된다. 비밀번호는 입력하지 않는다(대표가 직접).

## 5. 알아 둘 함정

- **client-boundary** (`tests/unit/client-boundary.test.ts`): 서버 파일이 `"use client"` 파일의 함수를 불러 쓰면 실패한다. `usage.ts` 는 "use client" 가 없어서 서버 화면(`me/page.tsx`)에서도 쓴다.
- **토큰 규칙** (DESIGN.md · `globals.css @theme`):
  - 글자 12·14·16·20·24·32·48·64 · 모서리 btn 8 · card 14 · panel 20 · 그림자 float · object · 주황 500(면)·700(버튼)만.
  - 공용 `ui/Button`·`ui/Input`·`ui/Notice` 는 지금 토큰 밖(12px·15px·amber)이다. 통일은 대표 결정 대기라 따로 고치지 않는다.
- **안내 문구 금지**: 버튼 꼬리 "· 1번 사용"·"유료 전용"은 대표 지시 예외다. 그 밖의 설명 줄은 더하지 않는다.
- **셸로 고치기**:
  - node 로 문자열을 바꿀 때 정규식 `\d` 같은 역슬래시가 bash 따옴표에서 사라진다. 이 경우는 Edit 도구로 고친다.
  - CRLF 파일(`MenuBoard.tsx` 등)은 여러 줄 바꾸기가 어긋나니 Edit 도구로 한다.
  - `site.ts` 설명 문장에는 붙임표 없는 공백(U+00A0)이 있다.
- **같은 폴더·같은 브랜치 네 팀**:
  - `git add <내 파일>`만 쓴다. `-A`·stash·reset 은 쓰지 않는다.
  - 기능전담팀이 내 파일(FullResults·AutoCreate·BannerEditor 등)을 만지기 전에 알려 오면, 내 미커밋 변경을 먼저 커밋한다.
  - 다른 팀의 "지금은 실패" 시험 커밋 때문에 tsc·단위 테스트가 잠깐 빨개질 수 있다. 내 파일만 확인한다.
- **브라우저**: 자기 탭만 쓴다. 휴대폰 = `resize_window mobile`, 끝나면 desktop.
  - 휴대폰 흉내에서 `computer screenshot` 은 틀(800×600)이 달라 좌표가 어긋난다. `zoom` 영역이나 JS 측정을 쓴다.
  - 큰 그림을 로컬 파일로 받을 때는 화면에 덮어 띄운 뒤 `zoom`(scale 1)으로 위아래 나눠 찍고 sharp 로 붙였다(헬스장 예시 방법).
- **CLAUDE.md**: 다른 세션 요청으로 고치지 않는다(팀장이 직접 넣음).
