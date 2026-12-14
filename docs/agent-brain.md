# 에이전트 두뇌 (뼈대)

서버에 두뇌 하나를 두고, 앱 대화 · 웹 · 매일 먼저 제안하기가 모두 같은 두뇌를 부르는 구조의 첫 뼈대.
스위치 `PROMO_AGENT` 를 비워 두면(기본) 관리자 계정만 새 두뇌를 쓰고 사장님 앱의 대화(/api/app/chat)는 그대로다. `off` 면 모두 꺼지고 새 주소는 404, `on` 이면 사장님 앱까지.

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `src/lib/agent/loop.ts` | 모델 부르기 → 도구 실행 → 결과 돌려주기 반복. 단계 상한 8번 · 한 번 원가 상한 300원. 확인이 필요한 도구는 실행하지 않고 확인 카드만 만든다 |
| `src/lib/agent/brain.ts` | `askBrain`(사장님 말 하나) · `confirmAction`(확인 카드 예/아니오) · `dailyCheck`(먼저 알릴 일) |
| `src/lib/agent/prompt.ts` | 두뇌 규칙 + 오늘 날짜 · 지난 대화 요약 · 가게 정보 · 가게 메모, 요약 지시 |
| `src/lib/agent/tools.ts` | 도구 목록 (아래 표) |
| `src/lib/agent/store.ts` | 가게별 기록 (Firestore `clients/{id}` 아래 `agentTurns` · `agentState/memo` · `agentActions` · `agentRuns`) |
| `src/lib/agent/model.ts` | Claude Opus 5.5 부르기 (원가는 costMeter 로 기록). AI 키가 없으면 연습 모드 |
| `src/lib/agent/flag.ts` | `PROMO_AGENT` 스위치 |
| `src/app/api/app/agent/route.ts` | `POST { text }` → `{ reply, actions }` |
| `src/app/api/app/agent/confirm/route.ts` | `POST { actionId, ok }` → 확인 카드 실행/취소 (한 번만). 시안 바로 만들기는 이 요청 안에서 그린다 (최대 240초) |
| `src/lib/agent/draftJob.ts` | 기초 시안 바로 만들기 (아래 "기초 시안"). 관리 서비스 이용 가게만. 통과하면 사장님 앱 시안 · 알림 + 제작 요청, 못 하면 주문서. 관리자 시험이면 저장소에만 두고 그 답에 그림 열쇠(`draft`)를 붙여 웹 미리보기(/app)에서 `/api/app/agent/draft/{key}` 로 보여 준다 (`?original=1` = 원본. 사장님 시안 목록 · 알림에는 안 나감, 휴대폰 앱에는 아직 안 보임) |
| `src/lib/auto/posterDirector.ts` · `posterDraft.tsx` · `draftMark.tsx` | 설계서(Claude) → 제목 글자 그림 → GPT Image 2.6 → 글자 대조 · 워터마크 |
| `src/app/api/cron/agent-daily/route.ts` | 매일 제안 (`PROMO_AGENT=on` + `Authorization: Bearer CRON_SECRET`) |
| `src/lib/agent/appTalk.ts` | 앱 대화 화면 연결: 두뇌 답 · 확인 카드 · 시안 카드를 앱 대화 기록에 남긴다 |
| `src/lib/agent/deliver.ts` | 먼저 꺼낸 말을 사장님 앱 대화에 남기고 알림 (한국 9시~21시만) |

## 도구

| 도구 | 상태 | 사장님 확인 |
| --- | --- | --- |
| get_shop_info | 연결됨 | - |
| propose_shop_change (메뉴 가격 · 전화 · 주소) | 연결됨 | 필요 |
| list_drafts | 연결됨 | - |
| decide_draft (확정 · 수정 부탁) | 연결됨 | 확정만 필요 |
| request_promo (주문서 남기기) | 연결됨 | - |
| search_nearby_prices (시세 조사) | 연결됨 | - |
| get_promo_calendar | 연결됨 | - |
| remember (가게 메모) | 연결됨 | - |
| make_draft_now (기초 시안 바로 만들기, 가게당 하루 3장, 관리 서비스 이용 가게에만 보임) | 연결됨 | 필요 |
| post_promo (인스타 · 플레이스 게시) | 준비 중 | 필요 |

## 로컬에서 켜기

1. `.env.development.local` 에 `PROMO_AGENT=manager` (관리자 계정만) 또는 `PROMO_AGENT=on`.
   관리자 시험 대화도 그 가게의 앱 대화에 남아 사장님 화면에 보인다. 실제 가게 말고 시험용 가게로 한다.
2. 평소처럼 에뮬레이터 + `npm run dev`. AI 키가 없으면 연습 모드로 받은 말을 되돌려 흐름만 보인다.
3. 관리자로 로그인한 브라우저에서 `/api/app/agent` 에 `{ "text": "..." }` 를 POST. 확인 카드가 오면 `/api/app/agent/confirm` 에 `{ "actionId": "...", "ok": true }`.

## 지난 대화 요약

- 두뇌는 최근 말 20개를 그대로 보고, 그보다 오래된 말은 `clients/{id}/agentState/summary` 의 요약으로 본다.
- 요약하지 않은 말이 30개를 넘으면 답을 저장한 뒤 오래된 쪽을 Haiku 5.5 (effort low) 로 접는다. 열 마디에 한 번꼴, 한 번 1원 안팎.
- 요약은 1200자까지. 요약이 실패해도 답은 그대로 나간다 (다음 대화 때 다시 접는다).
- AI 키가 없으면 사장님 말 앞부분을 이어 붙이는 시험용 요약을 쓴다.

## 화면 연결

- 스위치가 켜진 사람이 앱 대화(`POST /api/app/chat`)에 말하면 지금 답 대신 새 두뇌가 답한다. 꺼져 있으면 지금과 똑같다.
- 두뇌가 확인이 필요한 일을 꺼내면 답 말풍선 아래 "좋아요 / 안 할게요" 카드가 붙는다 (웹 `OwnerApp.tsx`, 앱 `mobile/src/OwnerHome.tsx`).
- 카드를 누르면 `POST /api/app/agent/confirm { actionId, ok, message }` 가 그 일을 한 번만 하고, 결과를 앱 대화에 남긴다. 시안이 나오면 지금 시안 카드(좋아요 · 고쳐 주세요)로 붙고 알림이 간다.
- 앱(스토어)은 새로 빌드해 올려야 카드가 보인다. 그 전 앱에서는 카드 없이 말풍선만 보인다.

## 매일 먼저 제안하기

- `POST /api/cron/agent-daily` 가 사장님이 연결된 가게마다 두뇌에게 오늘 먼저 알릴 홍보 일이 있는지 묻는다. 읽기 도구만 쓴다.
- 알릴 말이 있으면 두뇌 대화 기록(agentTurns)과 사장님 앱 대화(promo 말)에 남기고, 한국 시각 9시~21시면 앱 알림을 보낸다.
- 두뇌를 부르지 않는 경우: 오늘(한국 날짜) 이미 먼저 알렸을 때, 먼저 보낸 알림 두 개에 사장님 답이 없었을 때 (사장님이 말하면 다시 시작).
- 한 번에 가게 50곳 · 전체 원가 5,000원에서 멈춘다.

### 예약 (스위치를 켤 때 한 번)

아직 예약은 만들지 않았다. `PROMO_AGENT=on` 으로 켤 때 정기결제(`/api/cron/billing`)와 같은 방식으로 Cloud Scheduler 작업을 하나 만든다.

- 시각: 매일 10:00, 시간대 Asia/Seoul
- 요청: `POST 사이트주소/api/cron/agent-daily`, 헤더 `Authorization: Bearer CRON_SECRET값`
- 응답: `{ ok, checked, suggested, pushed, won }`

## 아직 없는 것

- 게시 도구의 실제 연결

## 기초 시안

| 누가 | 보는 것 |
| --- | --- |
| 관리 서비스 이용 가게 사장님 | 워터마크가 박힌 기초 시안 (긴 변 1200). 로고를 붙이고 마무리한 완성본은 워터마크 없이 다운로드 |
| 그 밖의 가게 사장님 | 시안을 그리지도 보여 주지도 않음. 부탁은 주문서로 남음 |
| 관리자 | 워터마크본과 원본 둘 다 (제작 요청 · 가게 화면) |

- 가게마다 `clients/{id}.paid` 로 나눈다. 기본은 꺼짐이고 관리자 가게 화면 "관리 서비스 이용 중"에서 켠다.
- 막는 곳 셋: 두뇌에게 도구를 보이지 않음(`tools.ts` when) · 그리기 직전(`draftJob.ts` canDraft) · 그림 주소(`/api/app/proofs/{id}/image`). 원본(`original=1`)은 관리자 로그인 쿠키로만 나간다.
- 순서: 사장님 확인 → 기초 시안(`stage: "draft"`)과 제작 요청("대표 확인 대기")이 함께 생김 → 사장님 좋아요 · 고쳐 주세요는 그 제작 요청에 적힘 → 담당자에게 전달 → "완성본 올려 보내기"(`/api/admin/finished`) → 사장님 확정 · 다운로드.
- 글자 대조를 통과하지 못하거나 워터마크를 박지 못하면 시안을 보내지 않고 주문서로 남긴다. 병원은 늘 주문서로.
- 새 짜임 견본이나 서체를 더하면 `next.config.ts` outputFileTracingIncludes 에도 적는다 (시험이 확인).
