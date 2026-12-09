# PROMO 매니저 (사장님 앱)

관리 서비스 가게 사장님이 쓰는 휴대폰 앱. Expo(React Native)로 iOS · Android 를 같이 만든다.
서버는 웹과 같은 `/api/app/*` 를 쓴다 (기기 열쇠 = `Authorization: Bearer`).

## 화면

- 연결: 담당자에게 받은 연결 코드(관리자 가게 화면 "앱 연결 코드")를 넣으면 이 휴대폰이 그 가게에 이어진다. 회원 가입 · 비밀번호 없음.
- 대화: PROMO 매니저와 대화. 시안 카드(좋아요 · 고쳐 주세요), 가게 정보 바꾸기 카드.
- 홍보 달력: 이번 달 홍보 제안 · 좋아요 · 다음에.
- 받은 홍보물: 시안 확인 · 확정한 시안 사진첩에 저장.
- 가게 정보: 가게 정보 · 개인정보처리방침 · 이 휴대폰 연결 끊기.
- 알림: 담당자 답 · 새 시안이 오면 휴대폰 알림 (Expo 푸시). 누르면 대화 탭이 새로 열린다.

## 개발

```
cd mobile
npm install
cp .env.example .env      # EXPO_PUBLIC_API_URL 에 서버 주소
npx expo start            # 휴대폰의 Expo Go 로 QR 을 찍어 확인
npm run demo              # 서버 없이 화면만 웹으로 미리 보기
npx tsc --noEmit          # 타입 검사
```

## 스토어 출시 순서

1. 계정: Apple Developer Program(연 99달러) · Google Play Console(한 번 25달러). 회사 이름으로 올리려면 사업자 등록 뒤 D-U-N-S 번호가 필요하다.
2. `app.json` 의 `ios.bundleIdentifier` · `android.package`(지금 `app.promo.manager`)를 확정한다. 스토어에 올린 뒤에는 바꿀 수 없다.
3. Expo 계정을 만들고 `npx eas-cli login` → `npx eas-cli init`(app.json 에 EAS 프로젝트 번호가 들어가야 알림이 켜짐) → `npx eas-cli build:configure`. iOS 알림은 첫 빌드 때 EAS 가 푸시 인증서를 같이 만든다. 안드로이드 알림은 Firebase 프로젝트의 FCM 키를 `npx eas-cli credentials` 에 올린다.
4. 빌드: `npx eas-cli build --platform ios` · `--platform android` (빌드는 Expo 서버에서, 맥 없이 됨). 서버 주소는 EAS 환경 변수 `EXPO_PUBLIC_API_URL` 에 넣는다.
5. 제출: `npx eas-cli submit --platform ios` (App Store Connect) · `--platform android` (Play Console 내부 테스트 → 프로덕션).
6. 스토어 정보: 앱 설명 · 스크린샷(6.7인치 · 6.5인치 · 안드로이드 휴대폰) · 개인정보처리방침 주소(사이트 /privacy) · 고객 문의 주소 · 앱 개인정보 항목(가게 정보 · 대화 내용 · 사진 저장 권한).
7. 심사용 연결 코드: 심사 담당자가 들어올 수 있게 심사용 가게를 만들고 그 연결 코드를 "심사 메모"에 적는다 (코드는 한 번 쓰면 없어지므로 제출할 때마다 새로).

## 심사에서 걸리기 쉬운 것

- 웹사이트를 감싼 앱은 거절된다 (4.2): 이 앱은 화면을 직접 그린다.
- 앱 안에서 계정을 만들지 않으므로 애플 로그인 · 계정 삭제 화면은 필요하지 않다. 연결 끊기는 가게 정보 탭에 있다.
- 사진첩 저장 권한 문구는 `app.json` 의 `expo-media-library` 설정에 있다.
- 알림 주소는 개인정보처리방침에 있다(2026-12-16 시행, 서버는 그 전에는 알림 주소를 받지 않음). 스토어 개인정보 항목에도 "기기 ID(알림용)"를 적는다.
