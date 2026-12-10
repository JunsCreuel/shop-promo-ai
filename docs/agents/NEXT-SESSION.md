# 다음 세션 시작 안내 (2026-12-10 기준)

새 컴퓨터(맥북 등)에서 새 Claude Code 세션을 열 때 이 파일부터 읽는다.

## 1. 맥북에서 처음 준비

```bash
git clone https://github.com/JunsCreuel/shop-promo-ai.git
cd shop-promo-ai
git checkout mvp
npm ci
cd mobile && npm ci && cd ..
```

- Node 24 대 (Windows PC 는 v24.18.0).
- **비공개 기록 옮기기**: 저장소에 올리지 않는 `CLAUDE.local.md` · 작업 기억 · 큰 참고 자료는 대표 OneDrive 의 `promo-handoff` 폴더(zip)에 있다. 받아서 풀고:
  - `CLAUDE.local.md` → 저장소 루트에 그대로 (이미 .gitignore 에 있음). **세션은 이 파일을 먼저 읽는다.**
  - `memory/` → 저장소 루트의 `.handoff/memory/` 에 둔다 (.gitignore 에 있음). 세션은 여기 파일을 한 번 읽고, 맥의 Claude 기억 폴더로 옮겨 적는다.
  - `docs-untracked/` 안 폴더들 → 같은 이름의 `docs/` 아래 자리로 (올리지 않는 참고 자료: 밤샘 산출물 · 모델 비교 · 발표 흐름 기록 등).
- 환경 변수 값은 저장소 · 문서 · 채팅에 적지 않는다. 로컬에서 웹 서버를 띄울 일이 없으면 `.env` 는 필요 없다 (배포는 push → App Hosting 이 콘솔 값으로 빌드).
- 사장님 앱을 Expo Go 로 볼 때만 `mobile/.env` 가 필요하다: `mobile/.env.example` 을 복사해 `EXPO_PUBLIC_API_URL` 에 실제 사이트 주소(App Hosting 주소)를 넣는다. 그다음 `cd mobile && npx expo login && npx expo start` → 휴대폰 Expo Go 로 QR (휴대폰 Expo Go 와 같은 Expo 계정으로 로그인해야 열림, 같은 와이파이).

## 2. 지금 상태

- 브랜치 `mvp` = `main` (push 안 한 커밋 없음). 배포 = 검사 통과 뒤 `git push origin mvp && git push origin mvp:main`.
- 그림 엔진: 포스터 · 웹배너 · 메뉴판 · 사진 먼저 사진 · 사진 다듬기 = GPT Image 2.5 Flare (`src/lib/auto/fullRender.ts` IMAGE_ENGINE, 되돌리기 "nanoPro"). 요금 계산 원가 RENDER_WON 93.
- 안 쓰는 코드 정리 끝 (커밋 c338005 ~ 5f474ee): 3D 마무리 · 행사 홍보 세트 · 나누기 편집기(/banner) · 예전 카드뉴스 질문지 · 예전 주문서 · 이메일 로그인 · 시험 로그인 API · 예전 가게 대시보드 등. `/admin` 은 `/admin/clients` 로 감. `/signup` 은 `/login` 으로 보냄.
  - 남은 정리 후보: `tests/e2e/auth.spec.ts` · `tests/e2e/smoke.spec.ts` 는 지운 화면을 전제로 함 (CI 에서 안 돎). `src/lib/security/origin.ts` 예외 목록의 `/api/cron/` · 결제 webhook 주소는 지금 없는 주소.
- 사장님 앱(`mobile/`): 여는 화면 = 주황 가득 위 눈만 → 말풍선 모양으로 줄어들어 캐릭터 → 튕김 (`src/Mascots.tsx` OpeningSplash). 시작 화면 = 왼쪽 정렬 치는 제목 + 맡은 일 한 줄 + 주황 말풍선 캐릭터 하나 + 가게 등록하기 · 연결 코드로 시작하기 (`src/StartScreen.tsx`). 로고 = `src/ui.tsx` Logo (G마켓 산스 `assets/fonts/GmarketSansBold.otf`).
  - **고칠 것**: 아이폰(Expo Go)에서 이 글꼴 등록이 실패함 (`CTFontManagerError code: 104` = 글꼴 자료를 못 읽음). 웹 woff 를 otf 로 바꿔 넣은 파일이라 그런 듯. 지금은 굵은 기본 글꼴로 대신 보임. G마켓 공식 배포 TTF/OTF 를 받아 바꾸면 됨 (파일 받기는 대표에게 먼저 묻기).

## 3. 다음 할 일 후보 (대표가 고름)

1. 사장님 앱: 시작 화면 다음 화면(가게 등록 · 연결 코드)을 시작 화면 분위기에 맞추기.
2. 사장님 앱 로그인(뒤로 미룸): 구글 · 카카오 + 아이폰 애플. 앱이 브라우저로 우리 서버 로그인 창을 열고 서버가 받아 앱으로 돌려보내는 방식(Expo Go 에서도 됨). 패키지(expo-web-browser · expo-apple-authentication)는 붙일 때 대표에게 묻는다. 개인정보처리방침 항목 · 공고 필요.
3. 웹 만들기를 요청서 방식으로: 손님은 대화 → 요청서, 시안은 담당자가 관리자 만들기로 제작해 보냄(사장님 앱의 정리본 → `/admin/briefs` → 시안 보내기 흐름을 웹에도). 시작 전 정할 것: 웹 손님이 시안 도착을 아는 방법, 방침 항목.

## 4. 대표가 코드 밖에서 할 일 (남은 것)

- GitHub Secrets · App Hosting 콘솔의 `SMOKE_TEST_KEY` 지우기, Firebase 인증 시험 계정(`smoke-test-user`) 지우기.
- 콘솔에 `CRON_SECRET` · 토스 결제 키가 있으면 지워도 됨 (쓰는 코드 없음), 예약 작업이 `/api/cron/billing` 을 부르면 끄기.
- fal 대시보드에서 새 엔진 실제 청구액 확인.
