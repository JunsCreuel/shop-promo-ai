# 실제 배포 안내 (Firebase + Vercel)

지금 만들어진 기능을 인터넷 주소로 띄워서 직접 눌러 보는 방법입니다. 위에서부터 차례대로 하면 됩니다.
코드를 고칠 일은 없고, 사이트 두 곳(Firebase, Vercel)에서 설정만 합니다.

- 예상 시간: 30분~1시간
- 필요한 것: 구글 계정, GitHub 계정(JunsCreuel), 컴퓨터 브라우저
- 이 단계에서는 **AI 는 가짜 문구(mock)**, **카드 결제는 꺼짐** 상태로 띄웁니다. 화면과 흐름을 보는 용도입니다.

---

## 1단계. Firebase 프로젝트 만들기 (데이터베이스·로그인·사진)

1. https://console.firebase.google.com 접속 → **프로젝트 추가**
   - 이름 예: `shop-promo-ai` (화면에 보이는 **프로젝트 ID** 를 메모. 예: `shop-promo-ai-1a2b3`)
   - Google 애널리틱스는 꺼도 됩니다.
2. **요금제를 Blaze(종량제)로 변경** (왼쪽 아래 "업그레이드")
   - 사진 저장(Cloud Storage)을 쓰려면 Blaze 가 필요합니다. 무료 사용량 안에서는 요금이 나오지 않지만, 카드 등록이 필요합니다.
   - 불안하면 Google Cloud 콘솔 → 결제 → **예산 및 알림**에서 예산 알림(예: 월 1만 원)을 걸어 두세요.
3. **Authentication** → 시작하기 → 로그인 방법에서 **이메일/비밀번호** 사용 설정
   - 설정 탭 → **사용자 작업** → "이메일 열거 보호" 켜기 (가입된 이메일인지 알아내는 공격 방지)
4. **Firestore Database** → 데이터베이스 만들기
   - 위치: **asia-northeast3 (서울)**
   - "프로덕션 모드"로 시작 (보안 규칙은 4단계에서 올립니다)
5. **Storage** → 시작하기 → 위치 **asia-northeast3 (서울)**, 프로덕션 모드
   - 버킷 이름을 메모 (예: `shop-promo-ai-1a2b3.firebasestorage.app`)
6. **웹 앱 등록**: 프로젝트 설정(톱니바퀴) → 일반 → 내 앱 → `</>` 아이콘
   - 앱 이름 아무거나, "Firebase Hosting" 체크는 하지 않음
   - 화면에 나오는 `apiKey`, `authDomain`, `projectId`, `appId` 4개를 메모
7. **서비스 계정 키** (서버가 데이터베이스에 접근하는 열쇠, **비밀!**)
   - 프로젝트 설정 → 서비스 계정 → **새 비공개 키 생성** → JSON 파일이 내려받아짐
   - 이 파일을 base64 글자로 바꿉니다:
     - 맥/리눅스 터미널: `base64 -i 내려받은파일.json | tr -d '\n'`
     - 윈도우 PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("내려받은파일.json"))`
   - 나온 긴 글자를 메모 (이 값과 JSON 파일은 절대 공유·업로드하지 마세요. 다 쓰면 JSON 파일은 지우세요)

## 2단계. Vercel 에 올리기

1. https://vercel.com → **GitHub 로 가입/로그인**
2. **Add New → Project** → `JunsCreuel/shop-promo-ai` 선택 (안 보이면 "Adjust GitHub App Permissions"에서 이 저장소 허용)
3. **배포할 브랜치**: 지금 코드는 `mvp` 브랜치에 있습니다.
   - 방법 A(쉬움): GitHub 에서 `mvp` 를 `main` 으로 합치기(Pull request → Merge) 후 진행
   - 방법 B: 프로젝트를 만든 뒤 Settings → Git → Production Branch 를 `mvp` 로 바꾸기
4. Framework 는 자동으로 **Next.js**. 그대로 두고 **Environment Variables** 에 아래 값을 넣습니다.

| 이름 | 값 |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | 1-6 의 apiKey |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | 1-6 의 authDomain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | 1-6 의 projectId |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | 1-6 의 appId |
| `NEXT_PUBLIC_USE_EMULATORS` | `false` |
| `FIREBASE_PROJECT_ID` | 프로젝트 ID |
| `FIREBASE_STORAGE_BUCKET` | 1-5 의 버킷 이름 |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | 1-7 의 긴 글자 (비밀) |
| `AI_MODE` | `mock` |
| `APP_URL` | 일단 `https://shop-promo-ai.vercel.app` (배포 뒤 실제 주소로 고침) |
| `CRON_SECRET` | 아무 긴 무작위 글자 (예: 터미널에서 `openssl rand -hex 32`) (비밀) |
| `MANAGER_EMAILS` | 매니저로 쓸 이메일 (예: 사용자님 이메일) |

   - `ANTHROPIC_API_KEY`, `TOSS_*`, `BILLING_KEY_ENCRYPTION_KEY` 는 **지금은 넣지 않습니다** (AI 는 가짜 문구, 결제는 "준비 중"으로 보임).
   - `FIRESTORE_EMULATOR_HOST` 같은 에뮬레이터 값은 **절대 넣지 마세요.**
5. **Deploy** 클릭 → 2~3분 뒤 주소가 나옵니다 (예: `https://shop-promo-ai-xxxx.vercel.app`)
6. 그 주소를 Settings → Environment Variables 의 `APP_URL` 에 넣고, Deployments → 맨 위 배포 → **Redeploy**

## 3단계. Firebase 에 사이트 주소 허용하기

Authentication → 설정 → **승인된 도메인** → 도메인 추가 → 5단계의 Vercel 주소(`shop-promo-ai-xxxx.vercel.app`, `https://` 없이)

## 4단계. 보안 규칙·색인 올리기 (한 번만)

데이터베이스를 "브라우저에서는 아무도 직접 못 읽게" 막는 규칙입니다. **꼭 해야 합니다.**

- 방법 A (터미널, 권장): 컴퓨터에 Node.js 가 있으면
  ```bash
  git clone https://github.com/JunsCreuel/shop-promo-ai && cd shop-promo-ai && git checkout mvp
  npx firebase-tools login
  npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project 내프로젝트ID
  ```
- 방법 B (콘솔에서 붙여넣기): Firestore → 규칙 탭에 저장소의 `firestore.rules` 내용을, Storage → 규칙 탭에 `storage.rules` 내용을 붙여넣고 게시.
  (색인은 화면에서 오류가 나면 오류 메시지의 링크를 눌러 만들면 됩니다.)

## 5단계. 둘러보기

1. 사이트 주소 → **가입하기** (`MANAGER_EMAILS` 에 넣지 않은 이메일로) → 원장님 계정
   - 가게 만들기 → 가게 정보 입력 → 디자인(AI 문구는 가짜) → 공개
   - 공개하려면 **구독이 있어야** 합니다 → 아래 매니저 계정으로 "수동 활성화"를 해 주세요.
2. **매니저 계정**: `MANAGER_EMAILS` 의 이메일로 가입 → 받은 메일의 **인증 링크 클릭** → 로그아웃 후 다시 로그인하면 매니저 화면(`/admin`)이 열립니다.
   - 가게 목록 → 원장님 가게 → 요금제 **수동 활성화**, "대신 수정하기", 방문 기록 등을 볼 수 있습니다.
3. 손님용 페이지: `사이트주소/s/가게주소`

## 나중에 (구체화 단계에서)

- 실제 AI 문구: `ANTHROPIC_API_KEY` 와 `AI_MODE=live` 넣고 Redeploy (사용량만큼 Anthropic 요금 발생)
- 카드 결제: 토스페이먼츠 가입·심사 후 `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY`, `BILLING_KEY_ENCRYPTION_KEY`(`openssl rand -base64 32`), 그리고 `src/config/plans.ts` 의 가격
- 정기결제 예약(매일 03시 KST, `vercel.json`)은 `CRON_SECRET` 이 있으면 Vercel 이 자동으로 부릅니다.
- 보안 점검표: `docs/SECURITY.md`
