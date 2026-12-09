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
3. Expo 계정을 만들고 `npx eas-cli login` → `npx eas-cli init`(app.json 에 EAS 프로젝트 번호가 들어가야 알림이 켜짐). 빌드 설정은 `eas.json` 에 있다 (preview = 내부 시험, production = 스토어, 빌드 번호는 EAS 가 올림). iOS 알림은 첫 빌드 때 EAS 가 푸시 인증서를 같이 만든다. 안드로이드 알림은 Firebase 프로젝트의 FCM 키를 `npx eas-cli credentials` 에 올린다.
4. 서버 주소: `npx eas-cli env:create --name EXPO_PUBLIC_API_URL --environment production`(preview 도 같이). 값은 EAS 에만 둔다.
5. 빌드: `npx eas-cli build --platform ios --profile production` · `--platform android` (빌드는 Expo 서버에서, 맥 없이 됨). 먼저 `--profile preview` 로 내 휴대폰에서 확인.
6. 제출: `npx eas-cli submit --platform ios` (App Store Connect) · `--platform android` (Play Console 내부 테스트 → 프로덕션).
7. 스토어 정보: 설명 · 키워드 · 앱 개인정보 항목 · 심사 메모는 `store/listing.md`, 스크린샷은 `store/screenshots/`.
8. 심사용 연결 코드: 심사용 가게 화면의 "스토어 심사용 코드"(여러 번 써도 남음)를 심사 메모에 적는다. 심사가 끝나면 "연결 코드 새로 만들기"로 없앤다.

## 심사에서 걸리기 쉬운 것

- 웹사이트를 감싼 앱은 거절된다 (4.2): 이 앱은 화면을 직접 그린다.
- 앱 안에서 계정을 만들지 않으므로 애플 로그인 · 계정 삭제 화면은 필요하지 않다. 연결 끊기는 가게 정보 탭에 있다.
- 사진첩은 저장만 한다: iOS 는 "사진 추가" 권한만(문구는 `app.json` 의 `expo-media-library` 설정), Android 는 `android.blockedPermissions` 로 사진 읽기(READ_MEDIA_*) · 다른 앱 위에 그리기 권한을 뺐다 (Play 사진 권한 정책). Face ID 문구도 뺐다(`expo-secure-store` faceIDPermission false). 확인: `npx expo config --type introspect`.
- 알림 주소는 개인정보처리방침에 있다(2026-12-16 시행, 서버는 그 전에는 알림 주소를 받지 않음). 스토어 개인정보 항목에도 "기기 ID(알림용)"를 적는다.
