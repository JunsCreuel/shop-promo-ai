<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 이 프로젝트의 규칙 (모든 에이전트·개발자)

- 먼저 `docs/ARCHITECTURE.md` 를 읽는다. 모듈 소유 표의 "가진 경로" 밖의 파일과 `package.json` 은 고치지 않는다.
- 가격·매출·원가 숫자를 지어내지 않는다 (`src/config/plans.ts` 의 가격은 null, 생성 횟수는 임시값).
- 화면 글은 한국어, 사장님은 "원장님". 휴대폰 화면 먼저.
- Firestore·Storage 는 서버에서 `src/lib/db`, `src/lib/firebase/storage.ts` 로만 읽고 쓴다. 브라우저 Firebase 는 로그인에만.
- 비밀값(AI 키, 결제 시크릿 키, 서비스 계정)은 서버 전용. `NEXT_PUBLIC_` 을 붙이지 않는다.
- API 는 `requireApiUser()` + `assertCanAccessShop()` 으로 다시 확인한다 (화면에서 버튼을 숨기는 것만으로는 부족).
