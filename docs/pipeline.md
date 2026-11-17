# 생성 흐름 현황표 (pipeline)

> 작성: BUILDER / 2026-11-17 / 기준 커밋 `e69eafd` (`mvp`)
> 표기: `[확인]` 코드에서 직접 봄 / `[추정]` 추론 / `[미확인]` 모름
> 원가는 CLAUDE.md 와 관리자 통계 화면의 어림값이다. 실제 청구서와 대조한 숫자가 아니다. 환율 1달러 = 1,400원.

**먼저 알 것: `docs/ARCHITECTURE.md` 는 옛 제품(에스테틱 가게 페이지 서비스) 설명이다.** 로그인·세션·권한 도우미(5장)와 `docs/SECURITY.md` 는 지금도 맞지만, 모듈 표·데이터 모델·화면 경로·요금제(4·6·8·10장)는 지금 제품과 다르다. 지금 제품의 구조는 이 문서와 CLAUDE.md 가 기준이다.

---

## 1. 배너·포스터 만들기 흐름 (`/create`)

| # | 단계 | 어디서 | API · 파일 | 크레딧 | 원가(어림) |
|---|---|---|---|---|---|
| 1 | 주문서 양식 | 브라우저 | `auto-banner/BriefForm.tsx`, `brief.ts` (briefText) | 0 | 0 |
| 1-1 | (선택) 사진으로 내용 채우기 | 서버 | `POST /api/auto/fill` → `lib/auto/fill.ts` | 0 (IP 하루 40번) | 약 20원 |
| 2 | 분석 + 배치 설계도 4개 | 서버 | `POST /api/auto/analyze` → `lib/auto/analyze.ts` (Claude, JSON 스키마 고정, max 7,000토큰). 글에 주소가 있으면 `fetchPage.ts` 가 홈페이지 글을 읽음. 업종 평가가 3개 이상이면 취향 안내를 덧붙임 (`lib/admin/ratings.ts`) | **200** + 쿠폰 발급 (`creditTickets`) | 약 70원 |
| 3 | 시안 4장 그리기 | **브라우저** | `scene3d/spec.ts`(장면 설계) · `scene3d/render.ts`(three.js) · `composeFree.ts`(평면 정보 레이어) · `shipCheck.ts`(출고 검수, 코드) | 0 | 0 |
| 4 | 시안 고르기 | 브라우저 | `AutoCreate.tsx` | 0 | 0 |
| 5 | 3D 마무리 렌더 | 서버 | `POST /api/auto/finish` → `lib/auto/finish.ts`: Nano Banana Pro edit → Claude 가 그림 속 글자를 읽어 대조 → 다르면 한 번 더 → 또 다르면 실패·환불 | 쿠폰(처음 1번 무료), 다시 = **100** | 약 218원 (다시 그리면 약 436원) |
| 6 | 디자인 검수 | 서버 | `POST /api/auto/review` → `lib/auto/edit.ts` reviewDesign (완성 그림 + 레퍼런스 2장) | 쿠폰(1번 무료), 다시 = 100 | 약 45원 |
| 7 | 자동 저장 | 서버 | `POST /api/designs` → `lib/designs/designs.ts` | 0 | 0 |
| 8 | 고치기 | 서버·브라우저 | 말로 고치기 `POST /api/auto/edit` (100) · 편집기 `banner-editor/BannerEditor.tsx` (0) | 100 / 0 | 약 30원 / 0 |
| 9 | 다운로드 | 브라우저 | `ui/saveFiles.tsx`, `banner-editor/watermark.ts`. 인쇄용 고화질 `POST /api/designs/[id]/upscale` (100, 스탠다드·프로) | 0 / 100 | 0 / 약 59원 |

- 3D 를 쓰는 조건: 사진 느낌이 추천·3D + 사장님 사진 없음 + 설계도 2개 이상 + WebGL 가능. 아니면 사진 방식(아래).
- **사진 방식** (사진 느낌을 실사 등으로 골랐거나 사장님 사진이 있을 때): 3번에서 `POST /api/auto/image` (Seedream 4.5, 실패 시 FLUX ultra) 로 시안마다 사진, 트렌디 스타일은 `/api/auto/cutout` (Bria 누끼). 새 디자인 원가 약 340원.
- **매장 배너형**: `POST /api/auto/design` → `lib/auto/design.ts` (설계 + 사진 4장, 250크레딧).
- 새 디자인 1건 원가 합계 (3D): 분석 70 + 렌더 218 + 검수 45 ≈ **335원**. 글자가 틀려 다시 그리면 약 550원.
- 시간 [미확인]: 관리자 통계 "평균 시간"에 analyze·image·finish 가 쌓이고 있다. 로컬에는 운영 DB 접근이 없어 숫자는 `/admin/stats` 에서 봐야 한다.

### 실패했을 때
- 서버 API 는 실패하면 크레딧·쿠폰을 돌려주고 (`refundCredits`) `usage/{날짜}.refunds.{작업}` 에 센다.
- 단계 이름이 붙은 에러 코드 체계는 없다. API 마다 `code`(예: `quota_exceeded`, `schema`)를 돌려주고 화면이 문구로 바꾼다.

## 2. 그 밖의 흐름

| 흐름 | 주소 | API · 파일 | 크레딧 | 상태 |
|---|---|---|---|---|
| 카드뉴스 | `/create/cards` | `/api/auto/cards`, `/cards/rewrite` → `lib/auto/cards.ts`, 그리기 `card-news/` | 글+표지 200 + 내용 장마다 100 (6장 600) | 됨 (스탠다드·프로) |
| 템플릿으로 직접 | `/banner`, `/create/templates` | `banner-editor/templates.ts` | 0 | 됨 |
| 블로그 글 | `/create/blog` | `/api/auto/blog` → `lib/auto/blog.ts` | 200 | 됨 — **범위에서 빠짐** (P-011) |
| 시장 조사 | 만들기 글에 "평균 가격" 등이 있으면 자동 | `/api/auto/research` → `lib/auto/research.ts` | 200 | 됨 (스탠다드·프로) |
| 행사 홍보 세트 | `/create/event` (메뉴 없음) | `/api/event`, `/api/event/plan`, `/api/event/image` → `lib/event/*` | 0 (하루 횟수 제한) | **2026-11-17 멈춤**, 코드는 그대로 |
| 옛 제품 (가게 페이지) | `/dashboard/**`, `/s/[slug]` | `/api/ai/*`, `/api/shop/*`, `/api/landing/*`, `/api/posts/*`, `/api/banner/*`, `/api/billing/*` | — | 메뉴에서 안 보이지만 주소로 열림 |

## 3. 5개 홍보물 지원 현황

| 홍보물 | 상태 | 근거 |
|---|---|---|
| 배너 | 됨 | X배너 600×1800, 현수막 3000×900·5000×900, SNS 1:1 (`BANNER_SIZES`) |
| 포스터 | 됨 | A2·A3. 3D 마무리 렌더는 3:4 로 보냄 |
| 전단지 | 규격만 | A4 "안내문", A5 "테이블 POP" 크기는 있다. 전단 전용 구성(양면, 약도, 쿠폰 절취선 등)은 없다. 만들기 화면의 "만들 것"에 전단지 항목이 없다 |
| 카드뉴스 | 됨 | 4:5·1:1, 테마 4종, 용도 7종 |
| 상세페이지 | 없음 | 관련 코드 없음 |

가로 현수막은 3D 마무리 렌더가 아직 안 된다 (밑그림 그대로).

## 4. 모델

| 용도 | 모델 | 단가(어림) |
|---|---|---|
| 글·분석·검수·글자 읽기 | `claude-sonnet-5-5` (`lib/auto/analyze.ts` AUTO_MODEL) | 호출마다 10~110원 |
| 3D 마무리 렌더 | `fal-ai/nano-banana-pro/edit` (2K) | 장당 $0.15 ≈ 210원 |
| 사진 | `fal-ai/bytedance/seedream/v4.5/text-to-image`, 실패 시 `fal-ai/flux-pro/v1.1-ultra` | 장당 $0.04 ≈ 56원 |
| 누끼 | `fal-ai/bria/background/remove` | 장당 $0.018 ≈ 25원 |
| 인쇄용 2배 | fal SeedVR2 | 사진 1장 약 59원 |
| 시장 조사 | Claude 웹 검색 (최대 5회) | 1회 100~200원 |

관리자 통계의 원가표 (`admin/stats/page.tsx` COST_WON, 원): clarify 10 · fill 20 · analyze 35 · design 30 · image 100 · imageSet 250 · edit 30 · upscale 59 · research 150 · cards 70 · rewrite 15 · blog 110 · finish 220. **analyze 35 는 배치 설계도가 붙기 전 값이라 낡았다** (CLAUDE.md 기준 약 70).

## 5. 사실 검증 가드 — 흐름마다 강도가 다르다

| 흐름 | 방식 | 강도 |
|---|---|---|
| 기본 경로 (분석 → 3D·맞춤 배치) | ① 지시문 "자료에 있는 값만, 없으면 빈 문자열" ② JSON 스키마 ③ 화면이 합칠 때 **사장님이 적은 값이 먼저**, AI 값은 빈 칸만 채움 (`AutoCreate.tsx` mergeAi) | **코드로 숫자를 대조하지 않는다.** 사장님이 비워 둔 칸에 AI 가 넣은 가격·혜택은 그대로 들어간다 |
| 매장 배너형 | 위 + 서버가 자료에 없는 가격·할인율을 지움 (`lib/auto/design.ts` guardNumbers) | 서버 검증 있음 |
| 3D 마무리 렌더 | 그림 속 글자를 Claude 가 읽어 넣은 글과 대조 (`lib/auto/finish.ts` sameText) | 입체 글자만 |
| 시장 조사 | 조사한 가격은 사장님이 고른 것만 글에 붙음, 출처는 실제 검색 결과 주소만 | — |
| 카드뉴스 다시 쓰기 | 원래 글·가게 정보에 없는 숫자가 들어간 칸은 원래 글로 되돌림 | 서버 검증 있음 |
| 행사 세트 (멈춤) | 코드가 가격·기간·전화·할인율을 전부 대조, 틀리면 1번 재시도 (`lib/event/verify.ts`) | 가장 강함 |

랜딩 FAQ 는 "자료에 없는 숫자는 서버가 한 번 더 확인해서 지우고"라고 적는데, **기본 경로에서는 사실이 아니다.** 문구를 고치거나 기본 경로에 서버 대조를 넣어야 한다 (보드 로그에 올림).

## 6. 저장 구조

인증·세션·보안 규칙은 `docs/SECURITY.md` 1장, `docs/ARCHITECTURE.md` 5장 그대로다. 로그인은 화면상 구글만 (`components/auth/GoogleLogin.tsx`), 옛 이메일 가입 API 는 코드에 남아 있다.

Firestore (서버 Admin SDK 만 읽고 씀, 브라우저 접근은 규칙으로 전부 막힘):

| 컬렉션 | 내용 |
|---|---|
| `users/{uid}` | 역할(owner·manager), 이름, 이메일 |
| `credits/{uid}` | 요금제, 잔액, unit:100 |
| `creditTickets/{id}` | 새 디자인 쿠폰 (설계·사진·마무리·검수 무료분) |
| `designs/{id}` | 내 디자인 (배너·카드뉴스·블로그, 레이어·meta) |
| `usage/{YYYY-MM-DD}` | 날짜별 기능 횟수·환불·크레딧·이용 손님(uid)·업종·시간·검수 판정 |
| `onboarding/{uid}` | 가입 후 질문 답 |
| `siteContent/main` | 첫 화면 글자·AI 참고 데이터 |
| `bannerRefs`, `designRatings` | 관리자 레퍼런스·디자인 평가 |
| `planLogs` | 등급 변경 기록 |
| `rateLimits`, `aiRateLimits`, `aiLocks`, `userConsents`, `adminAudit` | 속도 제한·동의·감사 |
| `stores`, `events`, `showcase` 등 | 행사 세트 (멈춤) |
| `shops`, `subscriptions`, `payments`, `billingAccounts`, `aiUsage`, `visits`, `slugs` | 옛 제품 |

Storage: 디자인 사진은 서버가 저장하고 `/api/designs/{id}/asset/{이름}` 으로 본인 확인 뒤 내려 준다. 레퍼런스 `bannerRefs/{id}.jpg` (비공개), 쇼케이스 `public/showcase/{id}.jpg` (공개).

호스팅: Firebase App Hosting, 서버 asia-east1(대만), Firestore 서울, minInstances 1 / maxInstances 2. 배포 = `main` 을 `mvp` 로 당김.

## 7. `promo-vs-campeng.md` 5장 열린 질문 9개

1. **`/create` 흐름은 몇 단계인가** → 위 1장. 사용자 눈에는 주문서 → 시안 4장 → 고르기(마무리 렌더·검수 자동) → 고치기·다운로드. 서버 호출은 분석·마무리·검수·저장 4번.
2. **생성 1회 원가와 모델** → 약 335원 (3D), 약 340원 (사진). 모델은 4장.
3. **사실 검증 가드는 어디에** → 5장. 기본 경로에는 서버 숫자 대조가 없다.
4. **시장 조사의 데이터 소스** → Claude 웹 검색뿐이다. 네이버 API·리뷰 수집은 없다.
5. **`/api/admin/content` 권한 검사** → 한다. `/api/admin/**` route 17개 전부에 `requireApiUser("manager")` 계열 검사가 있다 [확인: 전체 검색]. `tests/security/tenant-isolation.spec.ts` 가 모든 `/api` 를 자동으로 찾아 비로그인·다른 사용자로 불러 본다.
6. **서울 리전 이전** → App Hosting 은 서울을 지원하지 않아 Cloud Run 으로 옮겨야 하고, 서울은 도메인 연결에 로드밸런서(월 약 2.5만 원)가 든다 (CLAUDE.md 2026-11-10). 만들기 시간에는 영향이 없다. 지금은 가치가 낮다.
7. **결제 PG** → 옛 코드가 토스페이먼츠 빌링키 방식이다 (`lib/billing/*`). 지금 요금제에는 연결돼 있지 않다.
8. **블로그를 걷어내면 영향받는 곳** → `lib/credits/plans.ts` (bundle·bundleLines·CREDIT_USES·blogAllowed), `config/nav.ts` 메뉴, `/create/blog`, `components/blog`, `/api/auto/blog`, 내 디자인의 mode "blog", 관리자 통계 원가표, CLAUDE.md. 숨기기만 하면 앞의 셋만 고친다.
9. **상세페이지·전단지를 지금 흐름에 얹을 수 있나** → 전단지는 얹을 수 있다 (크기는 이미 있고, 만들 것 항목과 전단용 정보 구성만 추가). 상세페이지는 별도 흐름이 필요하다: 장 단위 그리기는 카드뉴스 도구를 다시 쓸 수 있지만, 상품 사진 처리·섹션 틀·셀러용 입력이 새로 든다. 브라우저 캔버스 한계(약 1,600만 화소)로 860×18,000px 한 장은 경계선이라 섹션별로 나눠 저장해야 한다.
