# 실제 배포 안내 (Firebase App Hosting)

지금 만들어진 기능을 인터넷 주소로 띄워서 직접 눌러 보는 방법입니다. **Firebase 한 곳에서** 사이트·로그인·데이터베이스·사진을 모두 운영합니다.
위에서부터 차례대로 하면 됩니다. 코드를 고칠 일은 없습니다.

- 필요한 것: 구글 계정, GitHub 계정(JunsCreuel), 컴퓨터 브라우저
- 이 단계에서는 **AI 는 가짜 문구(mock)**, **카드 결제는 꺼짐** 상태로 띄웁니다. 화면과 흐름을 보는 용도입니다.
- 서비스 계정 키·웹 설정값은 **넣을 필요가 없습니다** (App Hosting 이 같은 프로젝트라 자동으로 연결).

---

## 1단계. Firebase 프로젝트 준비

1. https://console.firebase.google.com → 프로젝트 만들기 (이미 만들었으면 그 프로젝트)
2. **요금제를 Blaze(종량제)로 변경** (왼쪽 아래 "업그레이드") — App Hosting 과 사진 저장에 필요. 무료 사용량 안에서는 요금이 나오지 않습니다.
   - Google Cloud 콘솔 → 결제 → **예산 및 알림**에서 예산 알림(예: 월 1만 원)을 걸어 두면 안심됩니다.
3. **Authentication** → 시작하기 → **이메일/비밀번호** 사용 설정
   - 설정 탭 → 사용자 작업 → "이메일 열거 보호" 켜기
4. **Firestore Database** → 데이터베이스 만들기 → 위치 **asia-northeast3 (서울)** → 프로덕션 모드
5. **Storage** → 시작하기 → 위치 **asia-northeast3 (서울)** → 프로덕션 모드
6. **웹 앱 등록**: 프로젝트 설정(톱니바퀴) → 일반 → 내 앱 → `</>` → 이름만 넣고 등록 (값을 메모할 필요 없음)

## 2단계. App Hosting 으로 사이트 올리기

1. 왼쪽 메뉴 **빌드(Build) → App Hosting** → **시작하기 / 백엔드 만들기**
2. 지역(region): 목록에 **asia-northeast3(서울)** 이 있으면 그것, 없으면 가까운 아시아 지역(예: asia-east1)
3. **GitHub 연결** → 저장소 `JunsCreuel/shop-promo-ai` 선택
   - 루트 디렉터리: `/` (그대로)
   - 라이브 브랜치: **`main`** (GitHub 에서 `mvp` → `main` Pull Request 를 합쳐 둔 상태여야 합니다)
   - **자동 출시(자동 배포)** 켜기 → `main` 에 새 코드가 들어오면 알아서 다시 배포
4. 백엔드 이름: `shop-promo-ai` → 웹 앱은 1-6 에서 만든 앱 선택 → **완료 및 배포**
5. 첫 배포는 5~10분 걸립니다. 끝나면 주소가 나옵니다 (예: `https://shop-promo-ai--프로젝트ID.asia-east1.hosted.app`)

## 3단계. 환경 변수 2개 넣기

App Hosting → 백엔드 → **설정 → 환경(Environment)** → 변수 추가

| 이름 | 값 |
| --- | --- |
| `APP_URL` | 2-5 의 사이트 주소 (`https://` 포함, 끝의 `/` 없이) |
| `MANAGER_EMAILS` | 매니저로 쓸 본인 이메일 |

저장 → 백엔드 화면에서 **새 출시 만들기(Create rollout)** → `main` → 출시

## 4단계. 로그인 허용 주소 확인

Authentication → 설정 → **승인된 도메인**에 2-5 주소의 도메인(`https://` 없이, 예: `shop-promo-ai--프로젝트ID.asia-east1.hosted.app`)이 있는지 확인하고, 없으면 추가

## 5단계. 보안 규칙 올리기 (꼭!)

"브라우저에서는 아무도 데이터베이스를 직접 못 읽게" 막는 규칙입니다.

- **Firestore** → 규칙 탭 → 저장소의 [`firestore.rules`](../firestore.rules) 내용 전체를 붙여넣고 **게시**
- **Storage** → 규칙 탭 → 저장소의 [`storage.rules`](../storage.rules) 내용 전체를 붙여넣고 **게시**
- (색인은 화면에서 오류가 나면 오류 메시지의 링크를 눌러 만들면 됩니다. 터미널을 쓸 수 있으면 `npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project 프로젝트ID`)

## 6단계. 둘러보기

1. 사이트 주소 → **가입하기** (매니저 이메일이 아닌 다른 이메일) → 원장님 계정
   - 가게 만들기 → 가게 정보 → 디자인(AI 문구는 가짜) → 공개
   - 공개하려면 **구독이 있어야** 합니다 → 아래 매니저 계정으로 "수동 활성화"
2. **매니저 계정**: `MANAGER_EMAILS` 의 이메일로 가입 → 받은 메일의 **인증 링크 클릭** → 로그아웃 후 다시 로그인 → 매니저 화면(`/admin`)
3. 손님용 페이지: `사이트주소/s/가게주소`

## 막힐 때

| 증상 | 할 일 |
| --- | --- |
| 빌드 실패 | App Hosting → 출시 → 실패한 항목 → **로그 보기** 끝부분을 캡처해서 공유 |
| 로그인하면 오류, 서버 로그에 `PERMISSION_DENIED` / `insufficient permission` | Google Cloud 콘솔 → IAM → `firebase-app-hosting-compute@프로젝트ID.iam.gserviceaccount.com` 에 **Firebase 관리자(Firebase Admin)** 역할 추가 후 새 출시 |
| 로그인 창에서 `auth/unauthorized-domain` | 4단계 승인된 도메인 추가 |
| 화면은 뜨는데 저장할 때 오류 | 1-4·1-5 데이터베이스·Storage 를 만들었는지, 5단계 규칙을 올렸는지 확인 |

## 배너 자동 제작 AI 담당자 켜기 (ANTHROPIC_API_KEY)

`/create` 의 AI 담당자(문장·가게 홈페이지·메뉴판 사진 읽기, 문구 작성)는 Claude API 키가 있어야 켜진다. 키가 없으면 규칙으로만 읽는 "간단 읽기"로 동작한다.

1. https://console.anthropic.com → 결제(크레딧) 등록 → **Limits 에서 월 사용 한도**를 낮게 걸어 둔다 (비용 안전장치)
2. API Keys → 새 키 만들기 → 값을 복사 (채팅·저장소·문서에 붙여 넣지 않는다)
3. Firebase 콘솔 → App Hosting → 백엔드 → 설정 → 환경 → 변수 추가 → 이름 `ANTHROPIC_API_KEY`, 종류 **보안 비밀(Secret)** 로 값 붙여넣기 → 저장
4. 새 출시 만들기(Create rollout) → `main`
- 사용 제한: 같은 IP 하루 20번, 사이트 전체 하루 300번 (`src/app/api/auto/analyze/route.ts`)

## 배너 자동 제작 AI 배경 그림 켜기 (FAL_KEY)

`/create` 의 "AI 스타일 시안"은 fal.ai 그림 모델(현재 FLUX1.1 [pro] ultra)로 배경을 그린다. 키가 없으면 색 바탕 미리보기만 나온다.

1. https://fal.ai 가입 → 결제 수단 등록 → **사용 한도(예산) 설정** → API 키 만들기 (값은 채팅·저장소·문서에 붙여 넣지 않는다)
2. Firebase 콘솔 → App Hosting → 백엔드 → 설정 → 환경 → 변수 추가 → 이름 `FAL_KEY`, 종류 **보안 비밀(Secret)** → 저장
3. 새 출시 만들기(Create rollout) → `main`
- 사용 제한: 같은 IP 하루 12장, 사이트 전체 하루 120장 (`src/app/api/auto/image/route.ts`)
- 원장님 사진은 fal 로 보내지 않는다 (글로 된 지시문만 보냄)

## 나중에 (구체화 단계에서)

비밀값은 터미널에서 `npx firebase-tools apphosting:secrets:set 이름 --project 프로젝트ID` 로 등록하고 `apphosting.yaml` 에 연결합니다.

- 실제 AI 문구: `ANTHROPIC_API_KEY` (비밀) + `AI_MODE=live`
- 카드 결제: 토스페이먼츠 가입·심사 후 `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY`(비밀), `BILLING_KEY_ENCRYPTION_KEY`(비밀, `openssl rand -base64 32`), `src/config/plans.ts` 의 가격
- 매일 정기결제: `CRON_SECRET`(비밀) 등록 후 Google Cloud Scheduler 로 매일 `GET 사이트주소/api/cron/billing` 에 `Authorization: Bearer CRON_SECRET값` 을 붙여 호출
- 보안 점검표: [`docs/SECURITY.md`](SECURITY.md)
