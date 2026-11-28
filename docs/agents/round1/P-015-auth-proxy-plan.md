# P-015 다음 단계 준비 — 구글 로그인을 우리 주소 한 탭 안에서 (C 경로일 때만)

2026-11-28 기능전담팀. **지금은 코드를 바꾸지 않는다.** 대표 실기 답이 C(사파리 안에서 다른 탭·앱을 거쳐 돌아옴)일 때만 이 순서대로 한다. 값(도메인·키)은 이 문서에 적지 않는다(CLAUDE.md).

## 0. 왜 (지금까지 확인한 것)

- 오류 "missing initial state"는 Firebase 처리 화면(`<authDomain>/__/auth/handler`)이 구글에서 돌아왔는데, 떠나기 전 같은 탭 sessionStorage 에 남긴 시작 기록이 없을 때만 나온다.
  - 근거: Firebase 가 내려 주는 handler.js. 시작 기록이 없는 새 탭에서 돌아온 모양의 주소를 열어 같은 문구를 재현했다.
- 283dce3 로 카톡 안에서 시작하는 길(A)은 막았다(첫 화면에서 바깥 브라우저로 = KakaoOut).
- 283dce3 에 같이 넣은 "로그인 화면을 서버가 그릴 때 사용자 에이전트로 카톡 알아보기"는 되돌렸다. 근거 두 가지:
  - 운영(App Hosting)에서는 안 된다. 카톡 사용자 에이전트로 /login 을 받아도 서버가 계산한 값이 inApp:null 이었다(응답은 private·no-store, CDN miss).
  - 막으려던 틈도 재현되지 않았다. 화면 스크립트가 뜨기 전에 누른 것은 사라지고, 다 뜬 뒤에는 화면 감지가 "다른 브라우저로 열기"로 바꾼다(Edge, 카톡 사용자 에이전트, 5가지 시점).
  → 카톡 감지는 화면(브라우저)에서만 한다.
- 그래도 사파리에서 같은 오류가 나면 C다. 팝업 탭이 구글 쪽에서 다른 탭·앱을 거쳐 돌아오는 경우.
  - 이때 팝업 대신 **우리 주소 한 탭 안에서 끝나는 리디렉트**로 바꾼다.
  - Firebase 문서 Option 3(프록시)을 쓴다: https://firebase.google.com/docs/auth/web/redirect-best-practices
- 한계: 구글 단계에서 손님이 아예 다른 앱으로 갔다 오면 웹 코드로는 못 막는다. 그 경우는 이 안으로도 안 고쳐진다. 이 안이 줄이는 것은 "팝업 탭"이 끼는 경우다.

## 0-1. 구현함 (2026-11-28 팀장 결정 — C 경로 확인)

- 근거 하나 더: 대표가 PC Claude 앱 안 브라우저에서도 같은 오류를 봤다.
  - 팝업이 popup-1·2(구글 비밀번호 화면에서 멈춤)와 popup-3(처리 화면 오류)로 갈라졌다.
  - 즉 카톡과 상관없이 팝업 길은 깨질 수 있다 → **모든 기기에서 한 탭 리디렉트**.
- 스위치(`lib/firebase/authMode.ts` googleAuthMode): authDomain 이 지금 사이트 주소일 때만 리디렉트, 아니면 예전 팝업이다. 그래서 코드만 배포해서는 아무것도 바뀌지 않고, 콘솔 3단계 ③을 해야 켜진다.
- 프록시는 늘 켜져 있다(next.config rewrites, 목적지 = 프로젝트 id 환경 변수). 로컬에서 `/__/auth/handler`·`/__/auth/iframe` 200 을 확인했고, 우리 CSP·DENY 가 붙지 않았다.
  - Next 는 외부로 넘기는 응답에 headers() 를 붙이지 않는다. SAMEORIGIN 줄은 그런 경우를 대비한 안전망이다.
- 로그인 버튼(GoogleLogin):
  - 리디렉트로 떠나기 전 "로그인 상태 유지" 선택을 탭 보관함(`promo:login-redirect`)에 적는다.
  - 돌아오면 getRedirectResult → 지금과 같은 서버 세션 → 처음이면 약관 동의.
  - 로그인 전에 적던 주문서(formDraft)는 같은 탭 보관함이라 그대로 남는다. 넣은 사진(같은 탭 메모리)은 페이지가 새로 열려 다시 넣어야 한다.
- 시험: `authMode.test.ts`(스위치·목적지) · `authProxy.test.ts`(proxy.ts 가 /__/auth 를 건너뜀 · SAMEORIGIN · 프록시 규칙) · live.spec `/__/auth/handler` 200 + DENY 아님.

## 1. 바꿀 파일 (구현 전 정리, 위 0-1 로 구현됨)

| 파일 | 바꿀 것 |
|---|---|
| `next.config.ts` `rewrites()` | `/__/auth/:path*` → `https://${NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseapp.com/__/auth/:path*` (문서 Option 3: 302 가 아니라 투명한 프록시. 목적지는 환경 변수로 만들어 값이 저장소에 안 남게) |
| `next.config.ts` `headers()` | `/:path*` 의 `X-Frame-Options: DENY` 가 `/__/auth/*` 에도 붙는다 → SDK 가 우리 화면 안에 넣는 `/__/auth/iframe` 이 막힘. `/__/auth/*` 는 빼거나 SAMEORIGIN |
| `src/proxy.ts` `config.matcher` | `/__/` 를 빼기. 지금은 `/__/auth/handler` 에도 우리 CSP(요청마다 다른 nonce)를 덮어써서, Firebase 처리 화면의 `nonce="firebase-auth-helper"` 스크립트가 막힌다 |
| `src/lib/security/csp.ts` | `frame-src` 에 `'self'` 는 이미 있음. 바꿀 것 없을 가능성 큼(확인만) |
| `src/components/auth/GoogleLogin.tsx` | **모든 기기** `signInWithRedirect` + 로그인 화면이 다시 뜰 때 `getRedirectResult` 로 토큰 → 지금과 같은 `startServerSession`(약관 동의 단계 그대로). 2026-11-28 팀장 결정으로 PC 도 리디렉트 |
| `src/lib/firebase/client.ts` | 바꿀 것 없음 (`authDomain` 은 환경 변수) |
| 시험 | 휴대폰/PC 어느 방식인지 고르는 함수 단위 시험 · `tests/smoke/live.spec.ts` 에 `GET /__/auth/handler` 가 200(프록시 살아 있음) 한 줄 |

## 2. 콘솔 3단계 (대표 작업, 값은 콘솔에서 보고 넣기)

순서가 중요하다. **코드(프록시)가 운영에 먼저 나간 뒤** 아래를 한다.

1. **Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → OAuth 2.0 클라이언트 ID**
   - 대상: "Web client (auto created by Google Service)"
   - "승인된 리디렉션 URI"에 `https://<사이트 주소>/__/auth/handler` 를 더한다.
   - 있던 firebaseapp.com 줄은 지우지 않는다(되돌릴 때 필요).
2. **Firebase 콘솔 → Authentication → 설정 → 승인된 도메인**
   - 사이트 주소가 목록에 있는지 확인한다. 지금 로그인이 되는 주소라 이미 있을 것.
3. **Firebase 콘솔 → App Hosting → 백엔드 → 설정 → 환경 변수**
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` 을 사이트 주소(`https://` 없이 호스트만)로 바꾼다.
   - 새로 빌드(롤아웃)한다. `NEXT_PUBLIC_` 값은 빌드할 때 들어가므로 다시 빌드해야 적용된다.

"사이트 주소"는 손님이 실제로 여는 주소(App Hosting 의 `APP_URL` 과 같은 것)다. 커스텀 도메인이 생기면 그 주소로 1·3을 다시 한다.

## 3. 확인 (운영)

- PC 크롬에서 로그인 → 그대로 팝업으로 된다.
- 아이폰 사파리 주소창 직접 접속 → 구글 로그인이 한 탭 안에서 오가고 /create 까지 간다. "다른 계정 사용"도 해 본다.
- 카톡 링크 → 사파리로 넘어감(283dce3) → 같은 로그인.
- 안드로이드 크롬도 같게.
- `https://<사이트 주소>/__/auth/handler` 를 열면 Firebase 처리 화면이 뜬다(빈 요청이라 오류 문구가 정상).

## 4. 되돌리는 법

1. App Hosting 환경 변수 `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` 을 원래 값(firebaseapp.com 주소)으로 되돌리고 다시 빌드한다. 이것만 해도 예전 팝업 길로 돌아간다(GoogleLogin 의 휴대폰 리디렉트는 authDomain 이 원래 값이면 끄는 스위치로 같이 둔다).
2. 코드를 되돌릴 필요가 있으면 해당 커밋을 되돌린다(`git revert`). 프록시·헤더 예외는 남아 있어도 해가 없다.
3. Google Cloud 의 리디렉션 URI 줄은 남겨 둬도 된다.
