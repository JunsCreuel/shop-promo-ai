# 구조 안내 (ARCHITECTURE)

원장님(에스테틱·피부관리실 사장님)이 월정액을 내고 가게 정보를 한 번 넣으면, AI 가 가게 페이지·배너·SNS·네이버 플레이스 글을 만들어 주는 서비스의 코드 안내서입니다.
기능의 "무엇"은 `docs/design/*.md` 가 기준이고, 이 문서는 코드의 "어디에, 어떻게"를 설명합니다.

- 기능 명세: `docs/design/mvp-spec.md`
- AI 생성 엔진 명세(프롬프트·스키마·검사·횟수): `docs/design/engine-prompts.md`
- 사업 배경: `docs/design/business.md` — **가격은 아직 정하지 않았습니다. 코드에서 가격·매출·원가를 지어내지 않습니다.**

---

## 1. 한눈에 보기

| 영역 | 선택 | 버전(고정) |
| --- | --- | --- |
| 프레임워크 | Next.js App Router (`src/` 폴더, TypeScript strict, Turbopack) | next 16.4.2, react 19.3.0, typescript 5.9.3 |
| 화면 꾸미기 | Tailwind CSS v4 (`@tailwindcss/turbopack`) | tailwindcss 4.3.3 |
| 글꼴 | Pretendard (npm 패키지에서 직접 제공) | pretendard 1.3.9 |
| 로그인 | Firebase Authentication (브라우저는 **로그인에만** Firebase 를 씀) | firebase 13.0.0 |
| 데이터·사진 | Firestore, Cloud Storage — **서버(Admin SDK)만** 읽고 씀 | firebase-admin 14.5.0 |
| AI | Claude API (`claude-opus-5-5`), 서버에서만 호출 | @anthropic-ai/sdk 0.135.0 |
| 입력 검사 | zod v4 | zod 4.6.7 |
| 로컬 실행 | Firebase Emulator Suite (프로젝트 id `demo-shop-promo`) | firebase-tools 15.34.0 |
| 테스트 | vitest(단위), Playwright(화면) | vitest 5.0.5, @playwright/test 1.64.1 |
| 스크립트 실행 | tsx | tsx 4.23.15 |
| 기타 | eslint 9.39.5 + eslint-config-next 16.4.2, server-only 0.0.1, @types/node 22.20.5 | |

핵심 원칙 (mvp-spec)
1. **가게 정보는 한 곳에만**: `shops/{shopId}` 문서 하나가 페이지·배너·글의 원본입니다. 가격을 바꾸면 전부 같이 바뀝니다.
2. **디자인은 템플릿, 글은 AI**: AI 는 템플릿의 글 칸만 채웁니다. 숫자(가격·시간·할인율·날짜)는 템플릿이 데이터에서 직접 표시합니다.
3. **매니저가 대신 만져도 같은 화면**: 매니저는 관리자 화면에서 "대신 수정하기"를 누르면 원장님과 같은 `/dashboard` 화면을 씁니다.

---

## 2. 내 컴퓨터에서 실행하기

처음 한 번: `npm install` (Java 21 필요 — 에뮬레이터용)

```bash
# 터미널 1: 에뮬레이터 켜기 (Auth 9099, Firestore 8080, Storage 9199)
npm run emulators

# 터미널 2: 예시 데이터 넣기 (에뮬레이터 데이터를 지우고 다시 넣음)
npm run seed

# 터미널 2: 개발 서버 → http://localhost:3000
npm run dev
```

`.env.development` 에 에뮬레이터 주소가 들어 있어서 따로 설정할 것이 없습니다. AI 키가 없으므로 AI 는 자동으로 mock(가짜 결과) 모드입니다.

예시 계정 (비밀번호는 모두 `password123`, 이메일 인증 끝난 상태)

| 이메일 | 역할 | 가게 |
| --- | --- | --- |
| manager@example.com (김하늘) | 매니저 | (모든 가게 보기, 대신 수정은 프리미엄 가게만) |
| owner@example.com (박지은) | 원장님 | "예시 피부관리실" — 라이트, 구독 `manual`(수동 활성화), 공개 중, 주소 `/s/example-skin`, 랜딩 문구 예시 있음 |
| owner2@example.com (이수민) | 원장님 | 비어 있는 가게(이름도 없음), 구독 없음(결제 전) — 정보가 없을 때 화면 시험용 |
| owner3@example.com (최유진) | 원장님 | "예시 프리미엄 에스테틱" — 프리미엄, 담당 매니저, 방문 기록 1건, 이벤트 없음, 주소 `/s/premium-skin` |

검사 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen`(경로 타입 생성) + `tsc --noEmit` |
| `npm test` | vitest 단위 테스트 (에뮬레이터 필요 없음) |
| `npm run build` | 배포용 빌드 |
| `npm run test:e2e` | 에뮬레이터 켜기 → seed → Playwright(개발 서버 포트 3100). **실행 전에 `npm run emulators`·`npm run dev` 는 꺼 주세요** (포트·Next 잠금 파일 충돌). |
| `npm run grant-manager -- 이메일` | 가입한 계정을 매니저로 지정 (5장 "매니저 지정"). 기본은 에뮬레이터(`.env.development`) |

Playwright 브라우저: `/opt/pw-browsers` 에 미리 설치된 Chromium 을 씁니다(`playwright.config.ts` 의 `findChromium()`). `playwright install` 은 하지 않습니다.

---

## 3. 폴더 지도

```
docs/
  design/               기획 문서 (기준)
  ARCHITECTURE.md       이 문서
scripts/seed.ts         에뮬레이터 예시 데이터
scripts/grant-manager.ts 가입한 계정을 매니저로 지정 (운영자가 실행)
tests/
  e2e/                  Playwright 화면 테스트 (smoke.spec.ts·auth.spec.ts + 모듈별 <모듈>.spec.ts)
  unit/                 테스트 도우미 (server-only 대체 파일)
src/
  proxy.ts              로그인 쿠키가 없으면 /login 으로 (Next 16 의 middleware 새 이름)
  app/
    page.tsx            서비스 소개 (/)
    layout.tsx          최상위 틀 (Pretendard, ToastProvider)
    (auth)/             /login, /signup
    (dashboard)/        /dashboard/** — layout.tsx 가 로그인·가게를 확인하고 DashboardShell 로 감쌈
    (admin)/            /admin/**     — layout.tsx 가 매니저인지 확인하고 AdminShell 로 감쌈
    s/[slug]/           손님용 가게 페이지
    api/                서버 API (Route Handler)
  components/
    ui/                 공용 부품 (Button, Card, FormField ...)
    layout/             DashboardShell, AdminShell, 메뉴, ComingSoon, ActingShop
    auth/               로그인·가입 폼, 로그아웃
  config/
    plans.ts            요금제·기능 표·생성 횟수(임시값)
    nav.ts              메뉴와 경로
    site.ts             서비스 이름(가칭)
  lib/
    env.ts              서버 환경 변수 읽기 (AI_MODE 등)
    http.ts             API 오류·응답 도우미 (HttpError, handleRouteError, readJson)
    revalidate.ts       저장 뒤 가게 페이지 새로 그리기
    firebase/           client.ts(브라우저 Auth) · admin.ts(서버 Admin) · storage.ts(사진 올리기)
    auth/               세션 쿠키, 권한 확인, 대시보드 컨텍스트
    types/              모든 문서 모양(zod 스키마 + 타입), api.ts(AI API 계약)
    db/                 Firestore 저장소 함수 (컬렉션마다 한 파일)
    ai/types.ts         AI 엔진 계약 (모듈 A)
    templates/slots.ts  랜딩 글 칸 계약 (모듈 C)
    banner/spec.ts      배너 크기·글 칸 계약 (모듈 D)
    quota/summary.ts    남은 횟수 계약 (모듈 A)
    dashboard/          대시보드 홈 "다음 할 일"
    utils/              cn, 날짜(한국 시간), 가격 표시, 짧은 id, 원장님 호칭(name.ts)
```

---

## 4. 모듈 소유 표

7개 기능 모듈이 동시에 작업합니다. **각 모듈은 아래 "가진 경로" 안의 파일만 만들고 고칩니다.** 공용(Foundation) 파일과 `package.json` 은 고치지 않습니다. 공용 파일에 바꿀 것이 필요하면 고치지 말고 보고서에 적어 주세요.

| 모듈 | 가진 경로 (이 안에서만 만들고 고침) |
| --- | --- |
| A AI 엔진 | `src/lib/ai/**`, `src/lib/checks/**`, `src/lib/quota/**`, `src/app/api/ai/**`, 그 테스트 |
| B 가게 정보 | `src/app/(dashboard)/dashboard/shop/**`, `src/app/api/shop/**`, `src/lib/shop/**`, `src/components/shop/**` |
| C 랜딩 | `src/lib/templates/**` (slots.ts 는 추가만), `src/components/templates/**`, `src/app/s/**`, `src/app/(dashboard)/dashboard/design/**`, `src/app/(dashboard)/dashboard/publish/**`, `src/app/api/landing/**` |
| D 배너 | `src/lib/banner/**` (spec.ts 는 추가만), `src/components/banner/**`, `src/app/api/banner/**`, `src/app/(dashboard)/dashboard/banners/**` |
| E SNS 글 | `src/app/(dashboard)/dashboard/content/**`, `src/components/content/**`, `src/app/api/posts/**` |
| F 결제 | `src/lib/billing/**`, `src/app/(dashboard)/dashboard/billing/**`, `src/app/api/billing/**`, `src/app/api/cron/**` |
| G 매니저 화면 | `src/app/(admin)/admin/**`, `src/components/admin/**`, `src/app/api/admin/**` |
| Foundation (공용, 모듈은 읽기만) | 그 밖의 모든 것: `package.json`, `src/lib/firebase`, `src/lib/auth`, `src/lib/db`, `src/lib/types`, `src/lib/env.ts`, `src/lib/http.ts`, `src/lib/utils`, `src/config`, `src/components/ui`, `src/components/layout`, `src/components/auth`, 레이아웃(`src/app/layout.tsx`, `src/app/(dashboard)/layout.tsx`, `src/app/(admin)/layout.tsx`, `src/app/(auth)/**`), `src/app/page.tsx`, `src/app/(dashboard)/dashboard/page.tsx`, `src/app/api/auth/**`, `src/proxy.ts`, `scripts/`, 설정 파일들 |

- 매니저 화면은 라우트 그룹 `(admin)` 안에 있습니다. 정확한 경로: `src/app/(admin)/admin/page.tsx`, `src/app/(admin)/admin/shops/[id]/page.tsx`, `.../[id]/visits/page.tsx`, `.../[id]/monthly/page.tsx`. 틀(`src/app/(admin)/layout.tsx`)은 공용입니다.
- 대시보드 화면도 `(dashboard)` 그룹입니다. 틀(`src/app/(dashboard)/layout.tsx`)과 홈(`dashboard/page.tsx`)은 공용입니다.
- 테스트: 단위 테스트는 **자기 경로 안에** `이름.test.ts` 로 둡니다 (vitest 가 `src/**/*.test.ts` 를 찾음). 화면 테스트는 `tests/e2e/<모듈>.spec.ts` 한 파일을 각 모듈이 만듭니다 (예: `tests/e2e/shop.spec.ts`, `tests/e2e/banners.spec.ts`). `smoke.spec.ts` 는 공용입니다.
- 지금 각 모듈 자리에는 "준비 중" 화면(`ComingSoon`)과 501 을 돌려주는 API 가 있습니다. 모듈이 그 파일을 바꿔 끼웁니다.

---

## 5. 로그인과 권한

### 세션 쿠키 흐름

```
[브라우저] Firebase Auth 로 이메일·비밀번호 로그인 (가입은 createUserWithEmailAndPassword)
     │  ID 토큰
     ▼
POST /api/auth/session  { idToken, profile?: {name, phone}, next? }
     │  서버: verifyIdToken (5분 안에 로그인한 토큰만) → users/{uid} 없으면 만듦
     │        역할 = MANAGER_EMAILS 에 있고 이메일 인증이 끝난(email_verified) 주소면 manager, 아니면 owner
     │               (한 번 정한 역할은 로그인 때 다시 바꾸지 않음)
     │        createSessionCookie → httpOnly 쿠키 "__session" (5일)
     ▼
응답 { ok, role, redirectTo }  → 매니저 /admin, 가게 없는 원장님 /dashboard/shop, 나머지 /dashboard
[브라우저] Firebase 로그인 상태는 남기지 않음(inMemoryPersistence + signOut). 이후로는 쿠키만 씀.

DELETE /api/auth/session → 로그아웃: 서버에서 세션 취소(revokeRefreshTokens) + 쿠키 삭제
```

- 로그아웃은 쿠키만 지우지 않고 서버에서도 세션을 끊습니다(`revokeSession()`). 복사해 둔 쿠키도 바로 못 씁니다. Firebase 는 세션 하나만 끊을 수 없어서 **그 계정의 다른 기기 로그인도 같이 끝납니다.**

- `src/proxy.ts`: `/dashboard/**`, `/admin/**` 에서 쿠키가 **있는지만** 보고 없으면 `/login?next=...` 로 보냅니다. 진짜 확인은 서버에서 합니다.
- 로그인 뒤 돌아갈 곳(`?next=`)은 **`safeNextPath()` 를 통과한 값만** 씁니다 (`/login` 화면의 서버 redirect, `POST /api/auth/session` 의 `redirectTo`, 브라우저의 `router.replace` 직전 세 곳 모두). 탭·줄바꿈 같은 제어 문자·공백·역슬래시가 있으면 거절하고(브라우저는 이 글자를 지우거나 `/` 로 읽어서 `/\t/evil.com` 이 `//evil.com` 이 됨), `new URL()` 로 풀어 본 뒤 우리 사이트 안이고 `//` 로 시작하지 않는 경로만 받습니다. `/login`·`/signup`·`/api` 는 풀어 본 경로로 막습니다.
- **다른 사이트에서 몰래 보낸 요청 막기(CSRF)**: `readJson()` 이 먼저 `assertSameOrigin()` 으로 `Sec-Fetch-Site`(cross-site·same-site 거절)와 `Origin`(APP_URL 이나 요청을 받은 Host 여야 함)을 보고, `Content-Type: application/json` 이 아니면 415 로 거절합니다(다른 사이트의 form 은 JSON 으로 보낼 수 없음). 그래서 JSON 본문을 받는 API 는 따로 할 일이 없고, **본문이 없거나(DELETE) JSON 이 아닌(사진 올리기 등) 상태 변경 API 는 맨 앞에서 `assertSameOrigin(request)` 를 직접 부릅니다.** 두 헤더가 없는 요청(서버끼리 부르는 예약 작업, 테스트 도구)은 통과하므로 예약 작업은 `CRON_SECRET` 으로 따로 확인합니다.
- 쿠키 이름이 `__session` 인 이유: Firebase Hosting/App Hosting 은 이 이름의 쿠키만 서버로 넘겨 줍니다.

### 매니저 지정

- 이메일·비밀번호 가입은 주소의 주인인지 확인하지 않습니다(인증 메일 없음 → `email_verified=false`). 그래서 `MANAGER_EMAILS` 만 보고 역할을 주면, 진짜 매니저보다 먼저 그 주소로 가입한 사람이 모든 가게 권한을 갖게 됩니다. → **인증이 끝난 주소만** 자동으로 매니저가 됩니다 (`roleForEmail(email, list, emailVerified)`). 에뮬레이터도 예외 없음.
- 실제 매니저 계정 만들기: `/signup` 으로 가입(이때는 원장님으로 만들어짐, 가게는 만들지 않음) → 서버 열쇠가 있는 컴퓨터에서 `npm run grant-manager -- 이메일 --env .env.production.local --yes` → 다시 로그인하면 `/admin`. 가게가 있는 계정은 바꾸지 않습니다.
- 예시 데이터(seed)는 `users.role` 을 직접 넣습니다.

### 권한 도우미 (`src/lib/auth/`)

| 함수 | 어디서 | 하는 일 |
| --- | --- | --- |
| `getSessionUser()` | 서버 어디서나 | 쿠키 확인(취소된 세션도 거름) + `users` 문서. 없으면 `null`. 요청당 한 번만 실행(React cache) |
| `requireUser()` / `requireOwner()` / `requireManager()` | 화면(page, layout) | 실패하면 다른 화면으로 redirect |
| `requireApiUser(role?)` | API | 실패하면 `HttpError(401/403)` |
| `assertCanAccessShop(user, shopId)` | API (보기, 관리자 화면 API, AI API) | 가게 주인 또는 매니저면 가게 문서를 돌려줌, 아니면 `HttpError(403/404)` |
| `assertCanEditShop(user, shopId)` | API (대시보드 편집: 가게 정보·문구·배너·글 저장) | 가게 주인, 또는 **프리미엄 가게의** 매니저. 매니저가 다른 요금제 가게를 고치려 하면 `HttpError(403, "plan_not_allowed")` |
| `getOwnerShop(user)` | 서버 | 원장님의 가게 (한 명에 하나) |
| `getDashboardContext()` / `requireDashboardContext()` / `requireDashboardShop()` | 대시보드 화면 | `{ user, shop, subscription(결제 키 제외), actingAs }`. 가게가 꼭 필요한 화면은 `requireDashboardShop()` (없으면 `/dashboard/shop` 으로) |
| `canAccessShop`, `canEditShop`, `roleForEmail(email, list, emailVerified)`, `homePathFor`, `safeNextPath`, `triggeredByOf` | 어디서나 (순수, 브라우저에서도 import 가능) | 규칙 함수. `safeNextPath` 는 위 "세션 쿠키 흐름" 참고 |

### 매니저의 "대신 수정하기"

- 관리자 화면에서 `<ActAsShopButton shopId={...} />` (`src/components/layout/ActingShop.tsx`) 를 누르면 `POST /api/auth/acting-shop` 이 `acting_shop` 쿠키를 만들고 `/dashboard` 로 갑니다.
- 대시보드는 매니저일 때 이 쿠키의 가게를 "지금 다루는 가게"로 씁니다. 위쪽에 "매니저 모드" 띠가 보이고, "관리자 화면으로" 버튼으로 끝냅니다.
- **프리미엄 가게만** 됩니다 (mvp-spec 요금제 표 "매니저가 대신 수정": 라이트 —, 스탠다드 —, 프리미엄 ○ → `PLANS[plan].managerCanEdit`). 라이트·스탠다드 가게는 `POST /api/auth/acting-shop` 이 `403 plan_not_allowed` 를 돌려주고, 쿠키를 직접 넣어도 대시보드가 무시하고 `/admin` 으로 보냅니다. 이런 가게는 관리자 화면에서 **보기만** 합니다(구독 수동 활성화 같은 관리자 기능은 G 의 `/api/admin/*` 에서 `assertCanAccessShop` 으로).
- 그래서 **대시보드 화면·API 는 가게를 "원장님 본인 것"으로 가정하지 말고** 항상 `shop.id` 를 받아 확인합니다 (저장은 `assertCanEditShop`).

### 화면 ↔ API 약속 (모든 모듈 공통)

1. 화면(서버 컴포넌트)에서 `const { shop, user, actingAs } = await requireDashboardShop()`.
2. 클라이언트 컴포넌트에 `shop.id` 와 필요한 값만 props 로 넘깁니다. (결제 키·메모 같은 비밀은 넘기지 않음)
3. 클라이언트가 `fetch("/api/...", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shopId, ... }) })`. (**`Content-Type` 을 빼면 415** — `readJson` 의 CSRF 방지)
4. API 는 `requireApiUser()` → 가게 확인 → (기능이면) 요금제 확인 `canUseFeature(shop.plan, "P4", user.role)` → 일 → 오류 응답.
   - 가게 확인: 대시보드에서 **저장하는** API(B·C·D·E)는 `assertCanEditShop(user, shopId)`, 관리자 API(G)·AI API(A)는 `assertCanAccessShop(user, shopId)` (AI 는 `canUseFeature(..., "manager")` 가 요금제를 막음).
5. 오류 응답 모양
   - 일반 API: `{ ok: false, code, message }` — catch 에서 `handleRouteError(err)` (`src/lib/http.ts`).
   - **AI API(`/api/ai/*`)**: `AiResult` 실패 모양 `{ ok: false, reason, message, remaining }` — catch 에서 `handleAiRouteError(err)`, 직접 만들 때 `aiErrorResponse(status, reason, message, { remaining, missingInfo })`, 준비 중은 `aiNotImplemented()`. `requireApiUser`·`assertCanAccessShop` 이 던진 `HttpError` 도 `code` → `reason` 으로 바뀝니다(`aiReasonFor`, `conflict` → `invalid_request`). 화면은 `reason` 으로 분기합니다.
6. 저장 뒤 손님 페이지에 영향이 있으면 `revalidateShopPages(shop)` (`src/lib/revalidate.ts`).

---

## 6. 데이터 모델 (Firestore)

모든 문서 모양은 `src/lib/types/*.ts` 의 **zod 스키마**가 기준이고, 읽고 쓰는 것은 `src/lib/db/*.ts` 의 **저장소 함수**로만 합니다 (`import { getShop, updateShop } from "@/lib/db"`).

| 컬렉션 | 문서 하나 = | 타입 | 저장소 |
| --- | --- | --- | --- |
| `users/{uid}` | 로그인한 사람 `{role, name, email, phone, createdAt}` | `AppUser` | `db/users.ts` |
| `shops/{shopId}` | 가게 하나 (아래 필드) | `Shop` | `db/shops.ts` |
| `slugs/{slug}` | 가게 주소 → `{shopId, createdAt}` (중복 막기, 트랜잭션) | - | `setShopSlug()` |
| `shops/{shopId}/content/landing` | 채택된 랜딩 문구: `slots[slotId] = {text, source:'ai'|'owner', generationId, updatedAt}`, `templateId`, `p9`(공개 전 검사 상태) | `LandingContent` | `db/content.ts` |
| `shops/{shopId}/content/banners` | 채택된 배너 문구: `banners[bannerKey] = {bannerType, targetId, photoId, notice, sizes[size][slotId] = AdoptedText, p9}` | `BannersContent` | `db/content.ts` |
| `shops/{shopId}/generations/{id}` | AI 생성 원본 `{promptId, promptVersion, schemaVersion, params, output, sourceHash, triggeredBy, triggeredByUid, p9Status?, warnings, aiUsageIds, createdAt}` | `Generation` | `db/generations.ts` |
| `shops/{shopId}/posts/{id}` | 인스타·플레이스 글, 리뷰 답글, 이벤트 제안 초안 (`kind` 별 `content`) | `Post` | `db/posts.ts` |
| `shops/{shopId}/monthly/{yyyy-mm}` | 프리미엄 월간 계획(P7)·리포트(P8) | `Monthly` | `db/monthly.ts` |
| `visits/{id}` | 매니저 방문 `{shopId, managerUid, date, notes, visitNotes, todo[], nextVisitAt}` | `Visit` | `db/visits.ts` |
| `subscriptions/{shopId}` | 구독 `{plan, status: active|past_due|canceled|trialing|manual, provider, nextBillingAt, currentPeriodEnd, cancelAtPeriodEnd, billingKeyRef(서버 전용), customerKey(서버 전용), ...}` | `Subscription` | `db/subscriptions.ts` |
| `payments/{id}` | 결제 한 건 `{shopId, plan, amount, status, provider, method, orderId, pgPaymentId, paidAt, ...}` | `Payment` | `db/payments.ts` |
| `aiUsage/{id}` | AI 호출 한 번 — engine-prompts.md "aiUsage 기록" 필드 그대로 | `AiUsage` | `db/aiUsage.ts` |

### `shops` 문서 필드 (`src/lib/types/shop.ts`)

- 연결: `ownerUid`, `managerUid`, `slug`(null 가능), `templateId`, `status`(draft/published), `publishedAt`, `plan`(lite/standard/premium)
- 기본: `name`, `tagline`, `category`, `region{city, district, neighborhood, station, stationExit, landmark, searchNames[]}`, `address`, `phone`, `intro`, `strengths[]`, `firstVisitFacts{membershipPolicy, careBy, afterCare, amenities, menWelcome}`
- 배열: `menus[{id, name, description, isSignature, price(원|null), durationMin(분|null), order}]`, `events[{id, title, benefitText, conditions, conditionsShort{square?,portrait?,story?}, target, startDate, endDate, active, benefitType, linkedMenuIds}]`, `photos[{id, kind(interior|care|product|exterior|detail), role(hero|space|menu|other), note, storagePath, url, order}]`
- 운영: `hours{text(숫자 포함 표시용), summary(숫자 없는 AI용)}`, `parking`, `booking{channel(naverBooking|kakaoChannel|phone|instagramDm|website|none), url, phone}`, `instagram{handle, url}`
- 문구 방향: `mood`, `avoidWords[]`, `brandColors{primary, accent}|null`
- 메모: `ownerMemo`, `managerMemo` — **AI 프롬프트에 절대 넣지 않음**
- 시각: `createdAt`, `updatedAt`

### 저장 규칙

- 시각은 ISO 문자열(UTC), 날짜는 `"YYYY-MM-DD"`, 연월은 `"YYYY-MM"`. "이번 달·오늘"은 **한국 시간** 기준 (`src/lib/utils/time.ts` 의 `kstMonthRange`, `kstDate`).
- 읽을 때 zod 로 검사하며 빠진 필드는 기본값으로 채웁니다 → 필드를 추가해도 예전 문서가 깨지지 않습니다.
- **수정은 "지금 문서 + 바꿀 값"을 합친 뒤 전체 스키마로 검사**합니다 (`updateShop`, `updatePost`, `upsertMonthly`...). zod v4 에서는 `schema.partial()` 로 검사하면 빠진 필드에 기본값이 채워져 다른 값을 덮어쓰므로 쓰지 않습니다.
- `updateShop()` 은 이벤트 조건(`conditions`)이 바뀌면 그 이벤트의 `conditionsShort` 를 자동으로 지웁니다 (P3-1 규칙).
- `updateShop()` 은 `plan`, `ownerUid`, `slug`, `id`, `createdAt`, `updatedAt` 을 넘겨도 **무시**합니다(`SHOP_PROTECTED_KEYS`, 경고 로그). 타입(`ShopUpdate`)에 없는 값을 `as` 로 넘겨도 원장님이 요금제·주인을 바꿀 수 없게 실행 때 한 번 더 막습니다. 그래도 요청 본문은 꼭 zod 스키마로 필요한 필드만 골라 넘기세요.
- 요금제는 `upsertSubscription()` 으로만 바꿉니다 (구독과 `shops.plan` 을 한 트랜잭션으로 같이 바꿈). 권한 판단은 `shops.plan`, 이용 가능 여부는 `isSubscriptionUsable(subscription)`.
- 결제 키(`billingKeyRef`, `customerKey`)는 화면에 보내지 않습니다. 화면에는 `toPublicSubscription()` 결과만.
- `slotId` 에 점(`.`)이 있습니다(`hero.headline`). Firestore `update("slots.hero.headline")` 처럼 점 경로로 쓰면 깨지므로 `setLandingSlot()` 등 저장소 함수만 씁니다.
- Admin SDK 는 `ignoreUndefinedProperties: true` 로 설정되어 있습니다.
- 색인: `firestore.indexes.json` (aiUsage 월별 세기, visits·payments 목록, generations·posts 종류별 목록, 정기결제 대상).

### 보안 규칙

- `firestore.rules`: 브라우저의 모든 읽기·쓰기 거부 (서버 Admin SDK 는 규칙을 거치지 않음).
- `storage.rules`: 브라우저 쓰기 전부 거부. 읽기는 `shops/{shopId}/photos/*` 와 `public/**` 만 누구나.
- 사진 올리기: 서버에서 `uploadFile(shopPhotoPath(shopId, 파일이름), buffer, contentType)` → `{ path, url }` (`src/lib/firebase/storage.ts`). `url` 은 에뮬레이터·배포 모두에서 열리는 공개 주소입니다.

---

## 7. 계약 파일 (모듈 사이의 약속)

각 파일 맨 위에 설명이 있습니다. 계약 파일은 **필드·함수 이름과 뜻을 바꾸지 않고 추가만** 합니다.

| 파일 | 주인 | 내용 |
| --- | --- | --- |
| `src/lib/types/*.ts` | Foundation | 모든 문서의 zod 스키마·타입 |
| `src/lib/types/api.ts` | Foundation (A 가 구현) | AI API 요청 zod 스키마·응답 타입 (`LandingRequest`, `SlotRequest`, `BannerAiRequest`, ... , `QuotaSummary`) |
| `src/lib/ai/types.ts` | A | `PromptId`, 문구용 가게 데이터 `PromptShopData`(+`PromptShopDataFull`), 작업별 params·출력 타입(P1~P10, 문서 스키마와 동일), `AiResult<T>`(ok/reason/remaining), `AiFailureReason`(… `not_implemented`, `internal_error`), `QuotaRemaining`, `ServerCheckFinding`, `AI_MODEL` |
| `src/lib/http.ts` | Foundation | `HttpError`, `handleRouteError`, `readJson`(같은 사이트 + JSON 만, 아니면 403/415), `assertSameOrigin`, `notImplemented` (일반 API) / `handleAiRouteError`, `aiErrorResponse`, `aiNotImplemented`, `aiReasonFor`, `AiErrorBody` (AI API) |
| `src/lib/templates/slots.ts` | C | 랜딩 글 칸(문서 표 그대로: id·이름·글자 수·후보 수·group·offerAllowed), `menuIntroSlot`, `eventIntroSlot`, `LANDING_TEMPLATES`(기본형 `basic`), `buildLandingSlots(template, shop, today)` |
| `src/lib/banner/spec.ts` | D | 배너 종류·크기(1080×1080/1350/1920)·글 칸과 크기별 글자 수, `CONDITION_LINE_MAX_CHARS`, `bannerSlotsFor(type, size)`, `bannerImagePath()` |
| `src/lib/quota/summary.ts` | A | `getQuotaSummary(shop)` — 대시보드 위쪽 "남은 횟수" 자리가 이 함수를 부름. 지금은 `null`(준비 중) |
| `src/config/plans.ts` | Foundation | 요금제 이름, 가격 `null`, `managerCanEdit`(대신 수정, 프리미엄만)·`canManagerEditPlan()`, 기능 표 `FEATURE_MATRIX`(문서 표 그대로, "(제안)"은 `proposal: true`), 횟수 임시값, `DAILY_UNCOUNTED_RETRY_CAP = 20` |
| `src/config/nav.ts` | Foundation | 메뉴·경로 (`ROUTES`) |
| `src/components/layout/ActingShop.tsx` | Foundation | 매니저 "대신 수정하기" 버튼 (G 가 씀) |

### AI API (모듈 A, 지금은 501)

모든 요청에 `shopId` 가 들어가고, 원장님은 자기 가게만, 매니저는 어느 가게든 부를 수 있습니다(`triggeredBy` 는 서버가 사용자 역할로 정함. 매니저가 쓸 수 있는지는 `canUseFeature(plan, feature, "manager")` — 프리미엄만). 응답은 성공·실패 모두 `AiResult<T>` 입니다. 실패는 `{ ok: false, reason, message, remaining }` 이고 401·403·501 도 같은 모양입니다(위 5장 "화면 ↔ API 약속" 5번).

| 경로 | 작업 | 요청 타입 | 응답 데이터 |
| --- | --- | --- | --- |
| `POST /api/ai/landing` | P1 랜딩 전체 | `LandingRequest` | `P1Output` |
| `POST /api/ai/slot` | P2 칸 하나 | `SlotRequest` | `P2Output` |
| `POST /api/ai/banner` | P3 (+P3-1) | `BannerAiRequest` | `BannerAiData` |
| `POST /api/ai/instagram` | P4 | `InstagramRequest` | `InstagramData` |
| `POST /api/ai/place` | P5 intro/news | `PlaceRequest` | `PlaceData` |
| `POST /api/ai/events` | P6 | `EventIdeasRequest` | `EventIdeasData` |
| `POST /api/ai/review-reply` | P10 | `ReviewReplyRequest` | `ReviewReplyData` |
| `POST /api/ai/monthly-plan` | P7 | `MonthlyPlanRequest` | `P7Output` |
| `POST /api/ai/monthly-report` | P8 | `MonthlyReportRequest` | `P8Output` |
| `POST /api/ai/check` | P9 공개 전 검사 | `CheckRequest` | `CheckData` |
| `GET /api/ai/quota?shopId=` | 남은 횟수 | - | `QuotaSummary` (응답 타입 `QuotaResponse` — 실패 쪽도 `AiResult` 실패 모양) |

HTTP 상태: 200 성공, 400 입력 오류, 401 로그인, 403 권한·요금제(·다른 사이트에서 온 요청), 404 없음, 415 JSON 이 아닌 요청, 429 횟수 초과, 502 AI 호출 실패, 501 준비 중.

AI 모드: `getAiMode()` (`src/lib/env.ts`) — `ANTHROPIC_API_KEY` 가 없으면 언제나 `mock`. mock 모드는 스키마에 맞는 고정된 가짜 결과를 돌려주고, 횟수 세기가 되도록 aiUsage 도 남깁니다(model `"mock"`, 비용 0). 구현은 모듈 A.

---

## 8. 요금제·생성 횟수 (`src/config/plans.ts`)

- 가격: 세 요금제 모두 `monthlyPrice: null`, `setupFee: null` → 화면에는 "요금 준비 중". **숫자를 넣지 마세요(두 분이 정할 값).**
- 기능 표: engine-prompts.md "프롬프트 목록" 그대로. 라이트·스탠다드는 원장님만(`manager: false`), 프리미엄은 매니저가 P1~P6·P10 대행, P7(월간 계획)·P8 은 매니저가 씁니다. 스탠다드 P7 은 `modes: ["suggest"]`. 방식은 `modesFor(plan, feature, actor)` 로 확인합니다(원장님 몫이 좁으면 `ownerModes`).
- **프리미엄 원장님의 P7 주제 추천(정하기)**: 문서 표의 프리미엄 칸은 "사용(매니저)" 뿐이지만 같은 문서에 "프리미엄 = 스탠다드 + …" 라고 되어 있어서, 프리미엄 원장님도 스탠다드처럼 `suggest` 만 쓰게 해 두었습니다(`ownerModes: ["suggest"]`, `proposal: true`, 원장님 임시 한도 1). 매니저는 `plan`·`suggest`. 두 분이 "프리미엄 원장님은 P7 을 못 쓴다"로 정하면 `premium.P7.owner` 를 `false`, `OWNER_MONTHLY_QUOTAS.premium.P7` 을 0 으로 바꾸세요.
- 매니저 "대신 수정하기": `PLANS[plan].managerCanEdit` — 프리미엄만 `true` (mvp-spec 요금제 표). 기능 표의 `manager` 와 어긋나지 않게 테스트로 확인합니다.
- 셈 단위(`FEATURES[id].unit`): 문서 표 그대로 (P1 버튼 1번, P2 요청 1번, P3 배너 1세트, P4 게시물 1편, P5 글 1편, P6 제안 1번(3안), P7·P8 월, P10 리뷰 1건).
- 생성 횟수: `OWNER_MONTHLY_QUOTAS`, `MANAGER_MONTHLY_QUOTAS` 는 **임시값 — 두 분이 정해서 바꾸세요.** `QUOTAS_ARE_PLACEHOLDERS = true` 인 동안 화면은 "임시 한도"로 표시합니다. 쓸 수 없는 기능은 0 (테스트로 확인).
- 셈 규칙(문서): P3-1·P9·자동 재생성·실패는 횟수에 넣지 않습니다. 이 중 **실패와 자동 재생성만** 가게당 하루 20회까지입니다 (P9 공개 전 검사와 P3-1 은 이 20회에 들어가지 않음). 매니저 호출은 원장님 횟수와 따로. 횟수는 `aiUsage` 의 `countedToQuota=true` 를 한국 시간 월 단위로 셉니다 (`countAiUsage` + `kstMonthRange`).

---

## 9. 환경 변수

설명은 `.env.example`. 내 컴퓨터는 `.env.development`(커밋됨, 비밀 없음)가 자동으로 읽힙니다. 비밀값 시험은 `.env.local`(커밋 안 됨).

| 이름 | 어디서 | 설명 |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._APP_ID` | 브라우저 | Firebase 웹 설정 (로그인용, 공개돼도 됨) |
| `NEXT_PUBLIC_USE_EMULATORS`, `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL` | 브라우저 | 에뮬레이터 연결 |
| `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET` | 서버 | 프로젝트·버킷 |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | 서버 (비밀) | 배포용 서비스 계정 JSON 의 base64 |
| `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST` | 서버 | 값이 있으면 Admin SDK 가 에뮬레이터로 붙음 (배포에서는 비움) |
| `ANTHROPIC_API_KEY` | 서버 (비밀) | Claude API 키. 없으면 AI 는 mock |
| `AI_MODE` | 서버 | `mock` / `live` |
| `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY` | 서버 (시크릿 키는 비밀) | 토스페이먼츠. 클라이언트 키는 결제창용으로 서버가 화면에 넘겨 줌 |
| `APP_URL` | 서버 | 서비스 주소 (가게 주소 복사, 결제 성공/실패 주소) |
| `CRON_SECRET` | 서버 (비밀) | `/api/cron/billing` 호출 확인 |
| `MANAGER_EMAILS` | 서버 | 쉼표로 구분한 매니저 이메일. **이메일 인증이 끝난** 주소로 처음 로그인하면 manager (인증 전이면 owner → `npm run grant-manager`) |
| `METADATA_SERVER_DETECTION=none` | 서버 (에뮬레이터만) | 구글 클라우드 메타데이터 서버 찾기 끄기 (경고 방지) |

**`NEXT_PUBLIC_` 이 붙은 값은 브라우저로 그대로 나갑니다. 비밀값에는 절대 붙이지 않습니다.** 서버 전용 파일은 맨 위에 `import "server-only"` 가 있어서 클라이언트 컴포넌트가 import 하면 빌드가 실패합니다.

---

## 10. 화면·경로

| 경로 | 화면 | 맡은 모듈 | 지금 상태 |
| --- | --- | --- | --- |
| `/` | 서비스 소개 (플랜은 가격 없이) | Foundation | 완성 |
| `/login`, `/signup` | 로그인·가입 | Foundation | 완성 |
| `/dashboard` | 홈: 가게 상태·요금제·남은 횟수·다음 할 일 | Foundation | 완성 (남은 횟수는 A 연결 후) |
| `/dashboard/shop` | 가게 정보 입력 (가게가 없으면 여기서 만들기) | B | 준비 중 |
| `/dashboard/design`, `/dashboard/publish` | 템플릿·문구, 미리보기·공개 | C | 준비 중 |
| `/dashboard/banners` | 배너 | D | 준비 중 |
| `/dashboard/content` (+ `/instagram`, `/place`, `/events`, `/reviews`) | SNS·플레이스 글 | E | 준비 중 |
| `/dashboard/billing` | 요금제·결제 | F | 준비 중 |
| `/s/[slug]` | 손님용 가게 페이지 | C | 준비 중 |
| `/admin`, `/admin/shops/[id]`, `/admin/shops/[id]/visits`, `/admin/shops/[id]/monthly` | 매니저 화면 | G | 준비 중 |
| `/api/auth/session`, `/api/auth/acting-shop` | 로그인·대신 수정하기 | Foundation | 완성 |
| `/api/ai/*` | AI | A | 501 |
| `/api/shop/*` (사진 올리기 포함) | 가게 정보 저장 | B | 없음 (B 가 만듦) |
| `/api/landing/*` | 문구 채택·공개 | C | 없음 |
| `/api/banner/[shopId]/[kind]/[size]` | 배너 PNG | D | 501 |
| `/api/posts/*` | 글 초안 저장 | E | 없음 |
| `/api/billing/*`, `/api/cron/billing` | 결제, 매일 정기결제 | F | cron 501 |
| `/api/admin/*` | 매니저 기능 | G | 없음 |

---

## 11. 화면 만들기 안내

- 화면 글은 모두 한국어, 원장님은 "원장님"으로 부릅니다. 휴대폰 화면을 먼저 생각합니다 (입력 칸 글자 16px, 버튼 높이 44px 이상).
- 공용 부품: `import { Button, ButtonLink, Card, FormField, Input, Textarea, Select, Checkbox, Badge, Tabs, LinkTabs, Modal, Notice, Spinner, EmptyState, PageHeader, CopyButton, Icon, useToast } from "@/components/ui"`.
- 색은 Tailwind 토큰: `bg-brand-700`(주 버튼), `text-ink`, `text-muted`, `border-line`, `bg-canvas`(배경), `bg-surface`(카드), `bg-subtle`.
- 알림: 클라이언트 컴포넌트에서 `const toast = useToast(); toast.show("저장했어요", "success")`. 고정 안내는 `<Notice>`.
- AI 문구는 언제나 글자로 그립니다 (`dangerouslySetInnerHTML` 금지).
- 날짜·가격 표시: `formatKoreanDate`, `formatWon`, `formatDuration` (`src/lib/utils`).
- 원장님 부르기: `ownerTitle(user.name)` (`src/lib/utils/name.ts`) — "박지은" → "박지은 원장님", 이름이 이미 "원장"으로 끝나면 겹치지 않게, 이름이 없으면 "원장님".

### 배너 글꼴 (next/og ImageResponse)

ImageResponse 는 `ttf`·`otf`·`woff` 만 됩니다(`woff2` 안 됨). `pretendard` 패키지에 들어 있는 파일:

- **권장(OTF, 전체 글자)**: `node_modules/pretendard/dist/public/static/Pretendard-Bold.otf`, `.../Pretendard-Regular.otf` (각 약 1.6MB). `next.config.ts` 의 `outputFileTracingIncludes` 로 **이 두 파일만** `/api/banner/**` 배포물에 포함되게 해 두었습니다. 다른 굵기를 쓰려면 거기에 파일을 더해 주세요(Foundation 에 요청).
- `pretendard` 는 실행할 때 글꼴 파일을 읽으므로 `dependencies` 에 있습니다 (`npm ci --omit=dev` 로 설치해도 남음).
- 더 작은 대안(WOFF, 자주 쓰는 한글 2,350자만): `node_modules/pretendard/dist/web/static/woff-subset/Pretendard-Bold.subset.woff` (약 350KB)
- TTF 도 있음: `node_modules/pretendard/dist/public/static/alternative/Pretendard-*.ttf`
- 글꼴은 요청마다 읽지 말고 모듈 맨 위에서 한 번 읽습니다: `fs.readFile(path.join(process.cwd(), "node_modules/pretendard/dist/public/static/Pretendard-Bold.otf"))`.

화면(UI) 글꼴은 `src/app/layout.tsx` 에서 `pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css` 를 불러옵니다 (필요한 글자 묶음만 내려받는 방식).

---

## 12. 테스트

- 단위(vitest): 순수 함수는 그대로, 서버 전용 함수는 `vi.mock` 으로 저장소를 가짜로 바꿔 테스트합니다 → 본보기: `src/lib/auth/guards.test.ts`. 다른 본보기: `src/lib/db/slugs.test.ts`, `src/config/plans.test.ts`, `src/lib/templates/slots.test.ts`.
- `server-only` 는 테스트에서 빈 파일로 바뀝니다 (`vitest.config.mts`).
- 화면(Playwright): `tests/e2e/smoke.spec.ts` 가 본보기입니다. 휴대폰 화면(Pixel 7)으로 돌고, seed 계정으로 로그인합니다. 대시보드 위쪽 가게 이름은 `data-testid="shell-shop-name"`.
- `tests/e2e/auth.spec.ts`: 이메일 인증 전/후 매니저 역할, 로그아웃 뒤 쿠키 재사용 막힘, 대신 수정하기(프리미엄만), AI API 실패 모양, 로그인 뒤 다른 사이트로 보내는 `?next=` 막힘, 로그인 CSRF(415/403). API 만 부를 때는 `page.request`(브라우저 쿠키 같이 씀)나 `request` 를 씁니다.
- 테스트는 한 번에 하나씩(workers 1) 돕니다. **로그아웃은 그 계정의 모든 세션을 끊으므로**, 로그아웃을 시험할 때는 그 뒤에 같은 계정으로 다시 로그인해서 쓰세요(쿠키를 테스트끼리 나눠 쓰지 않기).
- 시험용 매니저 이메일은 `playwright.config.ts` 의 `webServer.env.MANAGER_EMAILS` 에 있습니다 (`.env.development` 보다 우선).
- 스크립트(seed 등)는 `tsx --conditions=react-server` 로 실행합니다. 그래야 `server-only` 가 붙은 저장소 함수를 Next.js 밖에서도 쓸 수 있습니다.

---

## 13. 정해 둔 것과 이유

- **Cache Components 끔** (`next.config.ts` 의 `cacheComponents: false`): Next 16 새 프로젝트 기본값은 켜짐이지만, 켜면 쿠키를 읽는 모든 부분을 `<Suspense>` 로 감싸야 하고 어기면 빌드가 실패합니다. 로그인 화면이 대부분인 이 서비스에서는 "요청마다 서버에서 그리는" 기존 방식이 이해하기 쉽습니다. 손님 페이지 캐시가 필요하면 기존 방식(`revalidate`, `revalidatePath`)을 씁니다 (`node_modules/next/dist/docs/01-app/02-guides/caching-without-cache-components.md`).
- **Next 16 메모**: `middleware.ts` → `src/proxy.ts`. `params`·`searchParams` 는 Promise(`await` 필요). 페이지 props 타입은 전역 `PageProps<"/admin/shops/[id]">`, 레이아웃은 `LayoutProps<"/">` (`npm run typecheck` 가 `next typegen` 으로 만들어 줌). 버전별 설명은 `node_modules/next/dist/docs/`.
- **로그인은 이메일·비밀번호만** 먼저 (mvp-spec 은 구글도 언급 — 출시 후 추가 가능, 카카오는 별도 연동 필요).
- **가게 주소(slug)는 영어 소문자·숫자·하이픈 3~40자**: 한글 주소는 카톡 공유 때 길게 깨져 보여서.
- **원장님 한 명에 가게 하나** (mvp-spec "가게 페이지 1개").
- **예시 데이터에 프리미엄 가게(owner3) 추가**: 라이트 가게만으로는 스탠다드·프리미엄 기능(P4·P6·P7·P8·P10)과 매니저 화면을 시험할 수 없어서.

## 14. 아직 정하지 않은 것 (두 분이 정할 것)

- 서비스 이름(지금은 `src/config/site.ts` 의 가칭), 도메인
- 요금제 가격·초기 세팅비, 생성 횟수, 프리미엄 월 방문 횟수 (`src/config/plans.ts`)
- 프리미엄 원장님도 P7 주제 추천을 쓰는지 (지금은 "쓴다"로 해 둠 — 8장)
- PG(토스페이먼츠/포트원), 호스팅(Vercel/Firebase App Hosting)
- 이용약관·개인정보처리방침·사업자 정보 (소개 화면 아래에 넣을 자리만 있음)
