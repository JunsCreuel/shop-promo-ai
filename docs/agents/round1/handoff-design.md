# 인계 — 디자인·UX팀 (2026-11-26 저녁, 두 번째 대화 끝)

다음 디자인·UX팀 대화가 이 문서 하나로 이어서 일할 수 있게 쓴다. 규칙은 CLAUDE.md(프로젝트)가 먼저다. 업무 지시와 보고 창구는 팀장 세션이다.
예전 판(첫 대화 끝, 31d6705 기준)은 git 기록에 있다.

## 1. 지금 상태 (한 줄씩)

- 미커밋 변경 없음. 마지막 디자인·UX팀 커밋은 f07903d(P-013 묶음 D)다.
- 이번 대화에서 올린 커밋(모두 mvp, 배포는 팀장이 `mvp:main`):
  - 555fd16 P-012 묶음 1 — 빈 화면 · 주 버튼 하나 · 묶음 제목 20 · 아래 띠 바닥 고정 · 휴대폰 로그인 배경
  - ed92e26 P-012 묶음 2 — DESIGN.md 6-2 · ui 공용 부품 한 벌 · 머리줄 하나(`layout/SiteHeader`) · 굵기 500→600 · `--radius-print`
  - f17c43a 아임웹 참고 문구 — 버튼 말 "무료로 만들어 보기" 하나 · 상황 구역 제목. 근거 `docs/design/ux-review-2026-11-26/imweb.md`
  - 7f4d704 P-012 묶음 3 — 만들기 첫 장 큰 질문 32 · 업종 칩 · 상품 4:5 타일
  - 72c681a P-012 묶음 4 — 홈 6구역(아임웹식 가운데 첫 화면 · 전후 시연 · 업종 예시 · 정확성 · 요금제 · 질문 3)
  - 0a8bb11 P-013 만들기 흐름 점검 문서 `create-flow-audit.md`
  - 4edb220 P-013 묶음 A — 작은 고치기 여섯(인스타 비율 · 띠 "포스터" · 업종 전 다음 잠금 · 실패 시 다시 시도 · 사진 칸 위로 · 자리 글)
  - d4c90f5 P-013 ③ — 상품 칸 표지 "쓰이는 모습" 코드 틀(벽 · 휴대폰 · 브라우저), 그림 0장
  - 27c16b4 · bed30b2 P-013 ⑤ — 결과 화면 6-3 짜임(큰 그림 · 작은 시안 줄 · 다운로드 바닥 고정) + 퍼널 "고름" 고침
  - f07903d P-013 묶음 D — 상황 먼저 + 상품 추천(`situations.ts` SITUATION_GOODS) + 빈칸 채우기
- 운영 배포: 팀장이 묶음마다 검사 뒤 올린다. 2026-11-26 저녁 기준 72c681a(홈)까지는 main 에 올렸다고 들었다. 4edb220 이후는 팀장이 차례로 올리는 중 — 확인은 `git log origin/main`.
- 그림 AI: 이번 대화에서 0장. 대표 승인 한도(10장)는 첫 대화에서 다 썼다. 더 그리려면 팀장에게 장수·금액을 먼저 말한다.

## 2. 열린 일

| 일 | 상태 | 근거 |
|---|---|---|
| **운영 확인 (대표 계정 · 휴대폰)** | 팀장이 한다. 디자인·UX팀은 결과를 받아 고친다:<br>• 결과 화면 6-3(27c16b4·bed30b2) — 로컬은 그림이 안 나와 **아직 아무도 못 봄**<br>• 묶음 D 상황 먼저 · 빈칸 칩 · 한 번 짚기<br>• 홈 6구역 시연·탭·요금제 넘기기(로컬 127.0.0.1 은 스크립트가 막혀 못 눌러 봄)<br>• 실패 시 "다시 시도"는 로컬에서만 확인 | 각 커밋 메시지 · 배포 요청 메시지 |
| 묶음 5 로그인 늦추기 | **미룸.** 팀장이 P-013 보고 뒤 기능전담팀을 연결 | CLAUDE.md P-012 ③ |
| 다운로드 "휴대폰·인스타 / 인쇄" 고르기 | 인쇄용 고화질 무료 3번 · 유료 잠금과 얽혀 **요금제팀(P-003) 연결 뒤** | create-flow-audit 4장 ㅅ · 5장 순서 5 |
| 이어서 만들기 입구 | 점검 5장 순서 6. 초안을 탭 밖에 두려면 기능전담팀 | create-flow-audit |
| 기다림 한 번으로 모으기 | 점검 4-5. 분석·사진 동시 돌리기는 기능전담팀 확인 | create-flow-audit |
| 표지 B1 합성 4장 | 대표 확인 뒤(그림 4장) | create-flow-audit 4-3 |
| 안 쓰는 파일 셋 | `RevealWords.tsx` · `help/HelpHeader.tsx` · `landing/HeroPrompt.tsx` — **지우지 않는다**(대표에게 여쭙는 중, 팀장 옛 코드 정리 목록) | 팀장 메시지 |
| 넓은 화면 오른쪽 미리보기 "다음" | 업종 없이도 눌림(누르면 업종 칸 빨갛게). 휴대폰 띠만 잠금 | 4edb220 |
| 헬스 "미니멀" 예시 그림 · 체험 대기 계정 문구 · 빈 편집기 템플릿 패널 · 엔진 품질 | 첫 대화에서 넘어온 그대로 | 예전 판 2장 |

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
- 두 번째 대화(P-012 · P-013) 근거 — 다음 일은 여기부터 읽는다:
  - `docs/design/ux-review-2026-11-26/create-flow-audit.md` — 만들기 흐름 점검, 4장 추천 · 5장 고칠 순서(남은 것: 다운로드 고르기 · 이어서 입구 · 기다림 한 번)
  - `create-flow-references.md`(팀장) — 다른 서비스 만들기 흐름, 원리 12
  - `imweb.md` — 아임웹 구성·스타일·문구 원리, 대표 결정 넷
  - `DESIGN.md` — 6-2 값으로 고침(주황 = 누를 곳 하나 + 고른 표시, 회색 = 결과물 무대, 굵기 400·600·700·800, `rounded-print`, 머리줄·버튼·입력칸·알림·칩·배지·움직임)
- 묶음 D 구조 (`BriefForm.tsx`):
  - 가게 탭 1단계 = 업종 칩(`industryChip`) → 상황(`pickSituation`) → "이렇게 만들어요"(`folded.goods` 접힘 = 추천 상품, 펴면 격자). 손님이 상품을 직접 고르면 `goodsTouched`
  - 추천 표 = `situations.ts` `SITUATION_GOODS` · `situationGoods` (손님 화면 전용, 서버가 읽는 상황 줄은 안 건드림)
  - 빈칸 = `SITUATION_EXAMPLE` 의 `[바꿀 낱말]` → `fillOf(id)` (text · words). 칩 → `selectWord` · 한 번 짚기 → `nudged`
- 공용: 머리줄 `layout/SiteHeader.tsx`(쿠키 유무로 로그인 이름표) · 홈 `landing/BeforeAfter.tsx` · `TextCheck.tsx` · `story/HeroScene.tsx`(가운데 첫 화면) · 결과 `FullResults.tsx`(`view` = 크게 보는 칸, `countPickOnUse`)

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
- 두 번째 대화에서 새로 알게 된 것:
  - **로컬 만들기 뒤 화면은 못 본다**: `AI_MODE=mock` 이라 `/api/auto/analyze` 가 503. 생성 대기·결과·다운로드·사진 먼저는 코드로만 보고 [운영 확인 필요]로 적는다. 결과 화면을 고칠 땐 `renderToStaticMarkup` 임시 시험으로 첫 상태(그리는 중)가 깨지지 않는지만 본다(파일은 지운다).
  - **로그인 전 화면(홈·로그인)은 `127.0.0.1:3000`** 으로 연다(쿠키가 달라 로그인 전처럼 보임). 다만 개발 서버가 이 주소의 스크립트를 막아 **눌러지지 않는다** — 모양만 보고, 동작은 localhost(로그인 상태) 화면이나 운영에서 본다.
  - 휴대폰 스크린샷은 `resize_window mobile` 바로 뒤 `screenshot scale 0.6` 이 375×812 틀로 맞게 나온다. scale 1 은 800×600 으로 잘린다. 틀이 어긋나면 mobile 을 다시 건다.
  - 같은 브라우저 탭의 시험 계정(trial-p001)은 로그아웃하지 않는다(다른 세션이 쓸 수 있음). 탭 안 초안은 `sessionStorage.clear()` 로 비우고 시작한다(`promo:create-draft`, 홈 글은 `promo:hero-text`).
  - **셸로 긴 고치기를 하지 않는다**: bash 안 python heredoc 에 `[ ]`·`\n`·정규식이 섞이면 줄바꿈이 실제 줄바꿈으로 바뀌거나 따옴표가 깨졌다. 스크래치 폴더에 스크립트·끼울 코드 파일을 Write 로 쓰고 `python 스크립트 파일 대상` 으로 돌린다. `cat > 파일` 처럼 표준 입력을 기다리는 명령은 멈춘다.
  - React 입력칸에 값을 넣을 땐 `computer type` 이나, JS 로 `HTMLInputElement.prototype` 의 value setter + `input` 이벤트를 쓴다.
  - 함수 이름을 `use…` 로 지으면 훅 규칙에 걸린다(이번에도 `useView` → `countView`).
