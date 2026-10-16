# 보안 안내 (SECURITY)

원장님의 가게 정보·결제 정보를 다루는 서비스라서, 무엇을 어떻게 지키는지와 **출시 전에 두 분이 직접 해야 할 설정**을 한곳에 모았습니다.
코드 위치는 괄호 안에 적었습니다.

---

## 1. 무엇을 어떻게 지키나

### 1-1. 비밀번호와 로그인

- **비밀번호는 우리 데이터베이스에 없습니다.** Firebase Authentication 이 보관합니다. 우리 코드는 비밀번호를 저장·로그·응답하지 않습니다.
  가입·비밀번호 바꾸기·탈퇴 때 서버를 한 번 지나가지만 Firebase 로 바로 넘기고 버립니다 (`src/app/api/auth/signup`, `password`, `account`).
- 비밀번호 규칙: **10자 이상, 영문+숫자, 이메일과 다름** (`src/lib/security/password.ts`). 화면과 서버가 같은 함수를 씁니다.
- 로그인 유지: 서버가 만든 **httpOnly 세션 쿠키 `__session`** (자바스크립트로 읽을 수 없음, 운영에서는 Secure, SameSite=Lax, 5일).
  - 방금(5분 안) 로그인한 토큰으로만 세션을 만듭니다 (`createSessionFromIdToken` 의 `auth_time` 확인).
  - 요청마다 `verifySessionCookie(쿠키, checkRevoked=true)` 로 확인 → 로그아웃·계정 정지·비밀번호 변경으로 취소된 세션은 바로 막힙니다.
  - 로그아웃·"모든 기기에서 로그아웃"·비밀번호 변경은 서버에서 `revokeRefreshTokens` 로 그 계정의 모든 세션을 끊습니다.
    (Firebase 의 취소 시각은 초 단위라, 취소와 **같은 1초 안에** 만든 세션은 남을 수 있습니다.)
- 브라우저의 Firebase 로그인 상태는 남기지 않습니다(inMemoryPersistence). 이후로는 쿠키만 씁니다.
- 로그인 뒤 돌아갈 주소(`?next=`)는 우리 사이트 안의 경로만 받습니다 (`safeNextPath`).

### 1-2. 가입과 동의

- 가입은 서버 API(`POST /api/auth/signup`)로만: 입력 검사(zod), 비밀번호 규칙, **필수 동의(이용약관·개인정보 수집·이용)**, 선택 동의(마케팅).
  동의 기록은 `userConsents/{uid}` 에 **버전과 시각**으로 남습니다 (`src/lib/security/consentStore.ts`, 버전: `consents.ts`).
- 역할은 언제나 `owner` 로 시작합니다. 매니저는 `MANAGER_EMAILS` 에 있고 **이메일 인증을 마친** 주소만, 가게가 없을 때 로그인하면서 바뀝니다 (또는 `npm run grant-manager`).
- 우리 가입 화면을 거치지 않고 Firebase 에 직접 만든 계정(동의 기록 없음)은 세션을 받을 수 없습니다 (운영). 에뮬레이터에서는 다른 모듈 테스트 때문에 `REQUIRE_SIGNUP_CONSENT=true` 일 때만 막습니다.
- 가입 뒤 **인증 메일**을 보내고, 인증 전에는 안내 띠가 보입니다. 결제와 가게 페이지 공개는 인증된 이메일이 필요합니다 (`assertEmailVerified`, `src/lib/security/emailVerification.ts`).
- 비밀번호 찾기·중복 가입은 **가입 여부를 드러내지 않는 같은 문장**으로 답합니다.

### 1-3. 무차별 시도 막기 (속도 제한)

Firestore 로 세는 고정 창 방식(`rateLimit(key, limit, windowSec)`, `src/lib/security/rateLimit.ts`). 열쇠는 sha256 으로 바꿔 저장해서 이메일·IP 가 그대로 남지 않습니다.

| 대상 | 제한 (`limits.ts`) |
| --- | --- |
| 회원가입 | IP 당 1시간 5번 |
| 세션 만들기(로그인 마무리) | IP 당 10분 30번 |
| 비밀번호 찾기 메일 | IP 당 1시간 10번 + 같은 이메일 1시간 3번(넘으면 조용히 안 보냄) |
| 인증 메일 다시 보내기 | 사람당 1시간 3번 |
| 비밀번호 바꾸기·탈퇴(비밀번호 재확인) | 사람당 1시간 5번 |
| 내 데이터 내려받기 | 사람당 1시간 10번 |
| AI 생성 | 사람당 10분 30번 (`assertRateLimit("aiPerUser", uid)` — AI API 에서 부름) |
| 사진 올리기 | 사람당 10분 40번 (`assertRateLimit("uploadPerUser", uid)` — 사진 API 에서 부름) |

에뮬레이터에서는 IP 기준 제한을 50배로 늘립니다(화면 테스트가 모두 127.0.0.1 에서 돌기 때문). 로그인 자체(비밀번호 확인)는 Firebase 가 막습니다.

### 1-4. 원장님끼리 섞이지 않게 (가게 격리)

- 모든 API 는 `requireApiUser()` → `assertCanAccessShop(user, shopId)` / `assertCanEditShop(...)` → 요금제 확인 순서로 **서버에서 다시** 확인합니다. 화면에서 버튼을 숨기는 것으로 끝내지 않습니다.
- 원장님은 자기 가게만, 매니저는 모든 가게(편집은 프리미엄만).
- 클라이언트가 보낸 `shopId`·`uid`·`plan`·금액·역할은 믿지 않습니다. `updateShop()` 은 `plan`·`ownerUid` 등을 무시합니다.
- 화면에는 필요한 필드만 보냅니다. 결제 키·매니저 메모는 보내지 않습니다 (`toPublicSubscription`).
- 테스트: `tests/security/tenant-isolation.spec.ts` 가 **모든 `/api` 를 자동으로 찾아** 로그인 없이(401), 다른 원장님으로(401/403/404) 불러 봅니다.

### 1-5. 다른 사이트에서 몰래 보낸 요청 (CSRF)

- `src/proxy.ts`: `/api/*` 에 GET·HEAD·OPTIONS 가 아닌 요청은 `Origin`(없으면 `Referer`)이 우리 주소여야 하고, `Sec-Fetch-Site` 가 `cross-site`·`same-site` 면 거절(403).
  예외: `/api/cron/*`(CRON_SECRET 로 확인), 결제사 서버 알림(`/api/billing/webhook`, 생기면).
- 한 번 더: `readJson()` 이 같은 사이트 + `Content-Type: application/json` 만 받습니다 (`src/lib/http.ts`).
- 쿠키는 SameSite=Lax.

### 1-6. 보안 헤더

- 화면: **Content-Security-Policy** (`src/lib/security/csp.ts`, `src/proxy.ts`)
  - 요청마다 그리는 화면(대시보드·관리자·로그인): **nonce + strict-dynamic** — 서버가 붙인 스크립트만 실행.
  - 미리 그려 두는 화면(`/`, `/privacy`, `/terms`, `/s/...`): nonce 를 넣을 수 없어 `'self' 'unsafe-inline'` (외부 스크립트·eval 은 막힘). 새 공개 화면을 만들면 `isPrerenderedPath()` 에 더하세요.
  - 허용 주소: 토스페이먼츠(`js.tosspayments.com`, `*.tosspayments.com`, `static.toss.im`), Firebase Auth(`identitytoolkit`, `securetoken`), Storage 이미지. `'unsafe-eval'` 은 개발 때만.
  - `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self' + 토스`.
- 모든 응답 (`next.config.ts` 의 `headers()`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`(카메라·마이크·위치 끔), 운영에서 `Strict-Transport-Security`(2년). API 응답은 `CSP: default-src 'none'`. `X-Powered-By` 끔.

### 1-7. 데이터베이스·파일

- Firestore·Storage 는 **서버(Admin SDK)만** 읽고 씁니다. 브라우저 Firebase 는 로그인에만.
- `firestore.rules`: 브라우저의 모든 읽기·쓰기 거부.
- `storage.rules`: 가게 사진(`shops/{id}/photos/*`)과 `public/**` 만 **파일 하나 읽기(get)** 허용. 목록(list)·쓰기 거부.
- 테스트: `tests/security/rules.spec.ts` (에뮬레이터 REST 로 확인).
- ⚠ 에뮬레이터가 켜진 상태에서 `storage.rules` 를 고치면 이 컴퓨터에서는 규칙 다시 읽기가 실패해 에뮬레이터가 꺼질 수 있습니다. 규칙을 고친 뒤에는 에뮬레이터를 다시 켜세요.

### 1-8. 화면에 글 보여 주기

- 원장님·AI 가 쓴 글은 언제나 글자로만 그립니다 (`dangerouslySetInnerHTML` 금지 — `tests/security/secret-leak.spec.ts` 가 확인).
- 입력은 zod 로 길이·형식·종류를 검사하고 제어 문자를 지웁니다 (`src/lib/security/text.ts`). 링크는 https 만.

### 1-9. 비밀값

- AI 키, 토스 시크릿 키, 서비스 계정, CRON_SECRET 은 **서버 전용**. `NEXT_PUBLIC_` 을 붙이지 않습니다.
- 서버 전용 파일은 `import "server-only"`. 테스트(`secret-leak.spec.ts`)가 브라우저 코드의 `process.env` 사용과 서버 전용 모듈 import 를 검사합니다.
- 로그에 남기지 않는 것: 비밀번호, ID 토큰, 세션 쿠키, API 키, 결제 키, 카드 정보, 요청 본문 전체. 속도 제한 열쇠도 해시로만.

### 1-10. 원장님의 권리 (개인정보)

`/dashboard/account`:
- 비밀번호 바꾸기 (지금 비밀번호로 다시 확인, 다른 기기 로그아웃)
- 모든 기기에서 로그아웃
- **내 데이터 내려받기**: 본인 계정·가게·문구·글·월간 계획·방문(매니저 자유 메모 제외)·구독(결제 키 제외)·결제 기록(PG 번호 제외)·동의 기록 JSON (`src/lib/security/accountExport.ts`)
- **회원 탈퇴**: 비밀번호 + "탈퇴합니다" 입력 → 가게 문서와 하위 전부, 주소(slug), 사진, 방문 기록, 구독, AI 사용 기록, 동의, users 문서, 로그인 계정 삭제. 결제 기록(payments)은 전자상거래법 보관 의무로 남김 (`accountDeletion.ts`).

약관·개인정보처리방침 초안: `/terms`, `/privacy` — **노란 표시(사업자 정보 확인 필요)** 를 채우고 법률 검토를 받으세요. 내용을 바꾸면 `src/lib/security/consents.ts` 의 버전을 올리세요.

---

## 2. 출시 전 체크리스트 (두 분이 콘솔에서 할 일)

### Firebase / Google Cloud 콘솔

- [ ] **Authentication → 설정 → 비밀번호 정책**: 최소 10자, 영문·숫자 필수, "정책 적용(Require)" 으로. (우리 서버 검사와 같게)
- [ ] **이메일 열거 보호(Email enumeration protection)** 켜기 — 로그인 실패 문구로 가입 여부를 알 수 없게.
- [ ] **사용자 직접 가입 막기**: Identity Platform 으로 업그레이드 후 "사용자 작업 → 만들기(가입) 허용" 끄기. 가입은 서버(Admin SDK)로만 하므로 공개 API 키로 계정을 만들 수 없게 됩니다. (삭제도 끄기)
- [ ] **승인된 도메인(Authorized domains)**: 실제 서비스 도메인만 남기고 `localhost` 등 불필요한 것 지우기.
- [ ] **매니저 계정 2단계 인증(MFA)**: Identity Platform 의 SMS/TOTP 다단계 인증을 켜고 매니저 계정에 등록. (매니저는 모든 가게를 볼 수 있음)
- [ ] **App Check** (reCAPTCHA Enterprise) 켜고 Authentication 에 적용 — 봇의 로그인 시도를 줄입니다.
- [ ] **API 키 제한**: 브라우저용 API 키에 "HTTP 리퍼러" 를 서비스 도메인으로, API 를 Identity Toolkit·Token Service 로 제한. (서버도 같은 키로 메일 보내기를 부르며 Referer 를 붙입니다)
- [ ] **이메일 템플릿**: 인증·비밀번호 재설정 메일의 보내는 이름·문구를 한국어로, 동작 URL 을 서비스 도메인으로.
- [ ] **Firestore TTL 정책**: `rateLimits` 컬렉션의 `expiresAt` 필드에 TTL 켜기 (오래된 속도 제한 기록 자동 삭제).
- [ ] 규칙 배포: `firebase deploy --only firestore:rules,storage` 후 콘솔에서 "모두 거부" 인지 확인.
- [ ] **서비스 계정 권한 최소화**: 서버용 서비스 계정에 Firestore·Storage·Firebase Auth 관리 권한만. 사용자 정의 토큰(인증 메일 다시 보내기)에 `Service Account Token Creator` 권한이 필요할 수 있음.
- [ ] **백업**: Firestore 예약 백업(일일, 보관 30일 이상)과 Storage 버킷 버전 관리 또는 복제. 복원 연습 한 번.
- [ ] **감사 로그**: Cloud Audit Logs (관리자 활동) 켜 두기, 결제 실패·429 급증 알림.

### 호스팅 (Vercel 또는 Firebase App Hosting)

- [ ] 환경 변수: `FIREBASE_SERVICE_ACCOUNT_BASE64`, `ANTHROPIC_API_KEY`, `TOSS_SECRET_KEY`, `CRON_SECRET` 은 **비밀(Encrypted/Sensitive)** 로, Production 에만. `NEXT_PUBLIC_` 이 붙은 비밀값이 없는지 확인.
- [ ] `APP_URL` 을 실제 https 주소로 (CSRF 확인·메일 링크에 씀). `*_EMULATOR_HOST` 는 비워 두기.
- [ ] `MANAGER_EMAILS` 는 실제 매니저 주소만.
- [ ] 미리보기(Preview) 배포는 운영 데이터·키를 쓰지 않게 (별도 Firebase 프로젝트).
- [ ] HTTPS 강제, 도메인 연결 뒤 HSTS 가 붙는지 확인 (`curl -I`). 필요하면 HSTS preload 등록.
- [ ] 배포 뒤 브라우저 개발자 도구에서 CSP 위반 경고가 없는지 확인 (특히 결제창).

### 열쇠 바꾸기 (Key rotation)

- [ ] **서비스 계정 키**: 90일마다 새 키 발급 → 환경 변수 교체 → 예전 키 삭제. 키가 새었다고 의심되면 즉시.
- [ ] **Anthropic API 키**: 콘솔에서 새 키 → 교체 → 예전 키 폐기. 월 사용 한도 설정.
- [ ] **토스 시크릿 키**: 토스 개발자센터에서 재발급 → 교체.
- [ ] **CRON_SECRET**: 긴 무작위 값(32바이트 이상)으로, 바꿀 때 예약 작업 설정도 같이.
- [ ] 키를 바꾼 뒤 "모든 세션 끊기"가 필요하면 Firebase 콘솔에서 사용자 토큰 취소.

### 운영 중

- [ ] 개인정보 보호책임자 지정, 개인정보처리방침·약관의 노란 표시 채우기, 법률 검토.
- [ ] 결제 기록 보관 기간(5년)이 지난 `payments` 지우는 작업.
- [ ] 탈퇴한 원장님의 토스 빌링키 삭제(토스 API) — 결제 모듈에서 처리 필요.
- [ ] 의존성 보안 업데이트(`npm audit`) 월 1회.

---

## 3. 보안 테스트 실행

```bash
# 단위 테스트
npx vitest run src/lib/security src/lib/auth

# 서버·에뮬레이터가 켜진 상태에서 (가게 격리, 헤더·CSRF, 가입·계정, 규칙, 비밀값 새는지)
E2E_PORT=3000 npx playwright test -c tests/security/playwright.config.ts
```
