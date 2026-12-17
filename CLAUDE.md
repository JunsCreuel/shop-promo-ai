# PROMO 개발 안내

- **이 PC 에 `CLAUDE.local.md` 가 있으면 작업 전에 먼저 읽는다** (작업 방식 · 제품 결정 · 진행 상황. 저장소에는 올리지 않는다).
- 동네 가게 홍보물 제작 서비스. Next.js(App Router) · Firebase(App Hosting · Firestore · Storage · Auth) · 그림 fal · 글 Claude.
- 작업 브랜치 `mvp`. 배포 = 검사 통과 뒤 `git push origin mvp && git push origin mvp:main` → App Hosting 새 빌드 → 실제 사이트 확인.
- 커밋 메시지 · 저장소 문서에는 무엇을 바꿨는지만 적는다. 누가 무엇을 요청했는지 · 대화 인용 · 사업 결정은 적지 않는다.

## 비밀값

- 환경 변수 값(키 · 비밀번호 · 프로젝트 설정값, 공개용 Firebase 웹 설정 포함)은 저장소 · 문서 · 채팅에 적지 않는다. Firebase App Hosting 콘솔의 환경 변수 / Secret Manager 에만. 코드와 `.env.example` 에는 이름만.

## 검사

- 커밋 전: `npx tsc --noEmit -p .` · `npx eslint src --quiet` · `npx vitest run`. 시험 파일까지 쓴 뒤 tsc 를 다시 돌린다. 정규식 `/s` 플래그는 쓰지 않는다(TS1501).
- 서버 파일이 "use client" 파일의 함수를 불러 쓰면 실패한다(client-boundary 테스트).
- src 안 시험 파일에서 `next.config` 를 정적 import 하지 않는다 (App Hosting 빌드의 타입 검사가 깨짐). 배포 뒤 빌드가 안 바뀌면 롤아웃 실패부터 의심한다.
- 에뮬레이터 Firestore 는 배열 안의 배열을 거절하지만 실서버는 받는다 — 에뮬레이터에서만 나는 저장 500 을 실서버 버그로 착각하지 않는다.
- 새 화면을 만들면 `tests/smoke/live.spec.ts` 에 한 줄 더한다.

## 코드 규칙

- 화면은 `DESIGN.md`(토큰 = `src/app/globals.css` `@theme`)를 따른다. 새 화면은 휴대폰 화면 기준으로 먼저.
- 화면·홍보물·랜딩 예시를 만들거나 고치거나 배포 전 검수할 때는 반드시 `.claude/skills/promo-design-review/SKILL.md` 를 읽고 적용한다. 코드 검사와 별개로 실제 화면·결과물의 디자인 품질을 판정한다. 탈락 예시는 재노출하지 않는다.
- 홍보물 그리기 코드는 `.claude/skills/banner-craft` 를 따른다.
- 손님 화면 글(제목 · 표 · 조건 · 질문 · 고지)과 글자 크기는 `.claude/skills/promo-copy` 를 따른다. 표 · 항목 · 조건 · 고지는 문장으로 끝내지 않는다.
- 손님 화면 문구에 "AI" 말을 쓰지 않는다. 예상 시간 문구를 쓰지 않는다.
- 서비스 소개 글(맡는 일 · 무료 체험 조건 · 질문)은 `src/lib/care/service.ts` 한 곳, 신청 버튼 이름은 `src/config/site.ts` `CONSULT_LABEL`. 정식 요금이 정해지기 전에는 공개 화면에 값 · 할인 · 월 건수를 적지 않는다. 매출 · 팔로워 · 노출을 약속하는 말과 "준비 중"은 공개 화면에 쓰지 않는다.
- 요금 숫자는 `src/lib/credits/plans.ts` 한 곳, 브랜드 이름은 `src/config/site.ts` 한 곳.
- Claude 호출(Haiku · Sonnet 5.5)은 기본으로 생각(thinking) 토큰이 max_tokens 에 든다 — JSON 답은 `output_config.effort: "low"` + 넉넉한 max_tokens, `stop_reason === "max_tokens"` 면 로그.
- 지우기 · 새 패키지 추가 · 공용 부품 크게 고치기는 먼저 묻는다.
