# 가게홍보 도우미 (가칭)

에스테틱·피부관리실 원장님을 위한 월정액 홍보 서비스. 가게 정보를 한 번 넣으면 가게 페이지·배너·SNS·네이버 플레이스 글을 AI 가 만들어 줍니다.

- 코드 구조·실행 방법·데이터 모델: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- 기획 문서: [docs/design/](docs/design/)

## 빠른 시작

```bash
npm install
npm run emulators   # 터미널 1 (Java 21 필요)
npm run seed        # 터미널 2: 예시 데이터 (비밀번호 password123)
npm run dev         # http://localhost:3000
```

검사: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`
