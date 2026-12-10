# 홍보물 만들기 — 역할별 에이전트 구조 설계안 (1단계: 조사 + 설계)

상태: 설계안. 승인 전에는 구조를 바꾸는 코드를 넣지 않는다. 2단계부터 기능 플래그 뒤에서만 만든다.

## 1. 지금 쓰는 LLM · 그림 API (2026-12-10 코드 기준)

모든 키는 서버에만 있다. Claude는 ID 페더레이션(`lib/ai/claudeClient.ts`, API 키 없음)으로, fal은 `FAL_KEY`(서버 환경 변수)로 부른다. 화면 코드(`"use client"`)는 `/api/*`만 부르고 키를 받지 않는다.

### 홍보물 만들기 (손님 흐름)

| 순서 | API · 호출 위치 | 모델 | 하는 일 | 한 번 비용(실측·어림) |
|---|---|---|---|---|
| 1 | `/api/auto/understand` · `lib/auto/understand.ts` | Haiku 5.5 | 대화 한 줄 → 주문서 칸 채우기, 주문/질문/잡담 나누기, 짧은 답 | 약 1~3원 |
| 2 | `/api/auto/research` · `lib/auto/research.ts` | Sonnet 5.5 + 웹 검색 | 주변 시세 찾기 (가격 상황일 때) | 수십 원 |
| 3 | `/api/auto/analyze` · `lib/auto/analyze.ts` `analyzeShop` | Sonnet 5.5 | 문구(제목 · 특징 줄) + 디자인 고르기 + 그림에 꼭 보일 것(design.focus) | 약 10원 |
| 4 | `/api/auto/photos` · `lib/auto/photoFirst.ts` | fal `nano-banana-pro` | 사진 먼저: 글자 없는 사진 2장 (음식점 · 카페) | 약 436원 |
| 5 | `/api/auto/full` × 칸 수 · `lib/auto/fullRender.ts` `fullRender` | fal `nano-banana-pro/edit` | 화면이 그린 밑그림 + 지시문 → 한 장 통째로 | 장당 218원 (두 번까지) |
| 5-1 | 같은 요청 안 `readTexts` | Sonnet 5.5 (그림 읽기) | 그림 속 글자 읽기 + 조잡한 AI 신호(tells) | 장당 약 5~10원 |
| 5-2 | 같은 요청 안 `checkTexts` 등 | 코드 | 빠진 글 · 새 숫자 · 가격 줄 · 되풀이 대조 | 0원 |
| 6 | 같은 요청 안 `logoStrip` · `freeMark` · `widen` | 코드(sharp) | 로고 줄 · 무료 표시 · 웹배너 넓히기 | 0원 |
| 7 | `/api/auto/result-talk` · `lib/auto/resultTalk.ts` | Haiku 5.5 | 결과 뒤 디테일 수정 대화 (시안 그림도 봄) | 약 1~2원 |
| 8 | `/api/auto/locate` · `/api/auto/ref-look` | Haiku 5.5 | 시안 위 글 자리 찾기 · 참고 디자인 읽기 | 약 0.3~1원 |

2026-11-24 실측: 포스터 4장 한 건 1,189원, 그 중 그림이 92%, Claude가 8%.

### 그 밖의 호출

| 호출 위치 | 모델 | 하는 일 |
|---|---|---|
| `lib/auto/cardNewsAgent.ts` · `blog.ts` · `blogPhotos.ts` | Sonnet 5.5 (+ fal) | 카드뉴스 · 블로그 대화 |
| `lib/app/managerTalk.ts` · `briefAgent.ts` · `planMaker.ts` | Haiku 5.5 | 사장님 앱 대화 · 정리본 · 홍보 달력 제안 |
| `lib/auto/design.ts` · `clarify.ts` · `fill.ts` · `strayLines.ts` · `edit.ts` · `finish.ts` | Sonnet 5.5 | 예전 엔진 · 전단지 마무리 · 편집 |
| `lib/ai/runtime/live.ts` (`runPrompt`) | Opus 5.5 | 예전 프롬프트 실행기 (구조화 출력 json_schema) |
| fal `bria/eraser` · `bria/background/remove` · `sam-3` · `seedvr/upscale` · `qwen-image-layered` · `seedream` · `flux-pro` | — | 지우기 · 누끼 · 나누기 · 업스케일 · 관리자 시험 |

### 지금 구조의 모양

```
손님 대화 ─▶ understand(Haiku) ─▶ [research(Sonnet+검색)] ─▶ analyze(Sonnet: 문구+디자인 한 번에)
          ─▶ 화면이 밑그림 그림 ─▶ full × 칸(fal 그림 → Sonnet 글자 읽기 → 코드 대조, 두 번까지) ─▶ 로고 · 표시 ─▶ 손님
```

- 한 번의 Sonnet 호출(analyze)이 기획 · 문구 · 디자인 고르기를 같이 한다. 그래서 다양성은 디자인 표(`fullEngine.ts` INDUSTRY_LOOKS)를 고르는 데서만 나온다.
- 순서를 쥔 것은 화면 코드(`CreateChat` · `FullResults` · `makeSteps`)다. 서버에는 "주문 한 건"이라는 단위가 없다. 요청마다 계량기(`costMeter.ts`, AsyncLocalStorage)가 따로 있고, 관리자 통계(`recordCost`)에는 종류별 합계만 쌓인다.
- 에이전트끼리 주고받는 값 중 analyze는 JSON을 받는다. 그 밖의 지시문 조립은 문자열 이어 붙이기다.

## 2. 바꿀 구조

총괄은 LLM이 아니라 **서버 코드**로 둔다. 순서 · 상한 · 기록 · 실패 처리는 매번 같아야 하므로 정해진 순서표(DAG)로 돌린다. 판단이 필요한 칸에만 LLM을 쓴다.

```
                     ┌──────────── 총괄 (서버 코드 · 주문 ID · 비용/시간 상한 · 기록) ────────────┐
주문/대화 ─▶ ① 가게 이해 ─▶ ② 기획 ─▶ ③ 카피 ─▶ ④ 아트 디렉터 ─▶ ⑤ 그리기(도구) ─▶ ⑥ 검수 ─▶ ⑦ 포맷 ─▶ 고르기 ─▶ 손님
             BrandKit     PlanSpec   CopySpec    ArtSpec[N]       이미지 N장        QAReport    채널별 파일
                                                      ▲                               │
                                                      └──── 떨어진 칸만 다시 (한 번) ─────┘
```

| 역할 | 하는 일 | 모델 | 재사용하는 코드 |
|---|---|---|---|
| 총괄 | 작업 쪼개기 · 순서 · 상한 확인 · 기록 · 최종 고르기 | 코드 | `credits.ts` 쿠폰/환불, `costMeter.ts` |
| ① 가게 이해 | 가게 정보 · 사진 · 취향 · 지난 홍보물 → 브랜드 키트. 가게마다 캐시하고 바뀔 때만 새로 | 코드 + Haiku(지난 홍보물 요약만) | `clients/{id}`, `shopTastes`, `taste/tastes.ts`, 가게 자료 |
| ② 기획 | 목적 · 메시지 · 채널 조합 · 꼭 보여야 할 것. 주간 제안도 여기서 | Sonnet 5.5 | `firstOffer.ts` SEASONS · `upcomingDays`, `situations.ts`, `planMaker.ts` |
| ③ 카피 | 채널별 문구 (포스터 · 인스타 · 블로그). 이름꼴 · 숫자 그대로 | Sonnet 5.5 | `analyze.ts` 문구 부분, `posterLine.ts`, `medicalAd.ts` |
| ④ 아트 디렉터 | 칸마다 서로 다른 디자인 · 짜임 · 사진 방향. 실사진이면 보정 · 합성 먼저 | 코드 우선 + Haiku(고르기 이유) | `fullEngine.ts` INDUSTRY_LOOKS, `industryDesign.ts`, `referenceLooks.ts`, `fullPrompt` |
| ⑤ 그리기 | 지시문 → 그림 (도구, 에이전트 아님) | fal nano-banana-pro/edit | `fullRender.ts` `render` |
| ⑥ 검수 | 글자 빠짐 · 숫자 · 가격 · 상호 · 브랜드 색 · 의료광고 말 · AI 티 신호 | Sonnet 5.5(글자 읽기) + 코드 | `readTexts` · `checkTexts` · `priceProblems` · `tells.ts` · `medicalAd.ts` · `palette.ts` |
| ⑦ 포맷 | 채널 크기 · 비율 · 로고 줄 · 매장판 | 코드 | `widen.ts`, `webPlaces.ts`, `logoStrip.ts`, `storeStrip.tsx`, `freeMark.tsx` |

다양성은 ④에서 코드로 보장한다. 칸마다 다른 디자인 계열을 고르고, 같은 가게 최근 10건에 쓴 디자인 · 색을 피한다. 문구 변형은 ③이 칸 수만큼 따로 내고, 같은 제목이 두 번 나오지 않게 한다.

## 3. 주고받는 값 (JSON 스키마, zod로 검사)

```ts
// ① 가게 이해 → BrandKit
type BrandKit = {
  shopId: string; name: string; industry: IndustryId; area: string;
  colors: string[];            // 대표 색 (#hex, 최대 3)
  tone: "친근" | "단정" | "고급" | "활기";
  avoid: string[];             // 취향 표의 정해진 항목만 (예: "빨간색 빼기")
  photos: { id: string; kind: "food" | "space" | "person" | "logo" }[];
  recent: { look: string; situation: string; at: string }[]; // 최근 10건
};

// ② 기획 → PlanSpec
type PlanSpec = {
  orderId: string; goal: "할인" | "신메뉴" | "시즌" | "정보" | "예약" | "기타";
  situationId: string | null;  // situations.ts 표와 정확히 같을 때만
  message: string;             // 한 줄 핵심 (이름꼴)
  mustShow: string;            // 그림에 꼭 보일 것 (design.focus)
  channels: ("poster" | "insta" | "blog" | "web")[];
  facts: { menu?: string; price?: string; was?: string; period?: string; phone?: string; address?: string }; // 손님이 말한 것만
};

// ③ 카피 → CopySpec (칸 수만큼)
type CopySpec = { variant: number; channel: string; headline: string; lines: string[]; price?: string; was?: string };

// ④ 아트 디렉터 → ArtSpec (칸 수만큼)
type ArtSpec = { variant: number; look: FullLook; aspect: FullAspect; photoMode: "edit-real" | "generate"; photoId?: string; palette: string[]; layout: DraftLayout };

// ⑥ 검수 → QAReport (칸마다)
type QAReport = {
  variant: number; pass: boolean;
  missing: string[]; extraNumbers: string[]; priceIssues: string[];
  brandIssues: string[];       // 상호 다름 · 키트 색과 거리
  medicalWords: string[];      // 에스테틱 · 병원만
  tells: string[];             // tells.ts 신호
};
```

LLM 답은 `output_config.format: json_schema`로 받고, zod로 한 번 더 검사한다. 어긋나면 그 칸만 한 번 다시 부르고, 그래도 어긋나면 지금 흐름의 값(analyze 결과)으로 내려간다. JSON을 받는 호출은 `effort: "low"`와 넉넉한 `max_tokens`를 쓰고, `stop_reason === "max_tokens"`면 로그를 남긴다.

## 4. 모델 배정과 주문 한 건 예상 비용 (포스터 2칸)

| 단계 | 모델 | 호출 | 예상 |
|---|---|---|---|
| 대화 칸 채우기 | Haiku 5.5 | 2~4번 | 약 5원 |
| ① 가게 이해 | 코드 (+ Haiku, 캐시 없을 때만) | 0~1 | 0~1원 |
| ② 기획 | Sonnet 5.5 | 1 | 약 6원 |
| ③ 카피 | Sonnet 5.5 | 1 | 약 6원 |
| ④ 아트 디렉터 | 코드 (+ Haiku) | 0~1 | 0~1원 |
| ⑤ 그리기 | fal | 2칸 × 평균 1.4번 | 약 611원 |
| ⑥ 검수 | Sonnet 5.5 그림 읽기 + 코드 | 장마다 | 약 28원 |
| **합** | | | **약 660원** (지금 흐름 같은 조건: 2026-11-24 실측 4장 1,189원에서 어림하면 약 600~650원) |

그림이 원가의 90%가 넘는다. 역할을 나눠 늘어나는 Claude 비용은 한 건에 10~20원 안팎이다. 비용을 줄이려면 ⑥ 검수가 앞 단계에서 걸러 다시 그리는 횟수(지금 평균 1.4번)를 낮춰야 한다.

**상한 (주문 1건)**: 비용 1,500원(포스터 2칸 기준, 칸이 늘면 칸당 700원), 시간 180초. 단계마다 들어가기 전에 남은 몫을 보고, 넘으면 그 자리에서 멈추고 `stopped: "cost" | "time"`을 기록한다. 쓴 횟수는 지금처럼 돌려준다.

## 5. 기록 (주문 ID로 묶음)

- 주문 ID = 지금 쿠폰 번호(ticket)를 쓴다. 쿠폰이 없는 관리자 시험은 새로 만든다.
- `agentRuns/{orderId}` 문서 하나에 단계 목록 `steps[]`를 둔다. 단계마다 `{ agent, model, startedAt, ms, usd, ok, inputDigest, output, error? }`.
- 입력은 그대로 남기지 않는다. 전화 · 주소 · 가게 이름은 가리고 길이와 해시만 남긴다. 출력 JSON에서도 같은 칸을 가린다.
- 보관 30일(Firestore TTL `expiresAt`). 관리자 화면에서만 본다.
- 손님 데이터를 새로 남기는 일이라 개인정보처리방침 문구와 맞는지 먼저 확인한다. 가린 값만 남기면 새 항목이 아니게 하는 것이 목표다.

## 6. 기능 플래그 (2단계)

- 환경 변수 `ORCHESTRATOR_ON`(기본 꺼짐) + 관리자만. 손님 요청은 플래그와 상관없이 지금 흐름을 탄다.
- 새 길은 `/api/auto/orchestrate` 하나다. 안에서 ①~⑦을 돌리고, 그리기 · 검수는 `fullRender`를 그대로 부른다. `/api/auto/full` · `/api/auto/analyze`는 고치지 않는다.
- 화면은 관리자 시험 화면(`/admin/lab`)에 "새 흐름" 칸을 더한다. 손님 만들기 화면은 건드리지 않는다.

## 7. 비교 평가 (3단계)

- 시험 주문 10건: 음식점 3 · 카페 3 · 헬스 2 · 에스테틱 1 · 병원 1. 가게 이름에는 모두 "시험"을 넣는다.
- 같은 주문을 지금 흐름과 새 흐름으로 한 번씩, 칸 2개씩 돌린다.
- 잴 것:
  - 첫 시도 글자 검사 통과율;
  - 건당 비용(계량기);
  - 걸린 시간;
  - 다양성(같은 주문 두 칸의 색 히스토그램 거리 + 디자인 계열이 다른 비율 + 같은 가게 연속 주문 사이 거리);
  - AI 티 신호 수.
- 그림 장수는 10건 × 2흐름 × 2칸 × 평균 1.4번 ≈ 56장, 약 12,000원이다. 10장을 넘으므로 돌리기 전에 승인을 받는다.
- 끝나면 시험 가게 · 디자인 · 기록을 지운다. 지우기 전에 목록을 보여 준다.

## 8. 재사용 · 새로 만드는 것

| 재사용 (고치지 않음) | 새로 |
|---|---|
| 주문서 · 상황 표(`situations.ts`) · 업종 규칙(`industryDesign.ts`) · 디자인 표(`fullEngine.ts`) | 총괄 실행기(`lib/orchestra/run.ts`) |
| 그리기 · 글자 검사(`fullRender.ts` `render` · `readTexts` · `checkTexts`) | 역할별 스키마(`lib/orchestra/schemas.ts`) |
| 의료광고 말(`medicalAd.ts`) · AI 티 신호(`tells.ts`) | ② 기획 · ③ 카피 지시문 (analyze 지시문을 둘로 나눔) |
| 로고 줄 · 매장판(`logoStrip.ts` · `storeStrip.tsx`) · 웹배너 넓히기 | 브랜드 키트 만들기 · 캐시 |
| 계량기(`costMeter.ts`) | 주문 단위 상한 · `agentRuns` 기록 |
| 홍보 달력 제안(`planMaker.ts` · `upcomingDays`) | 관리자 시험 화면 "새 흐름" 칸 |

## 9. 승인이 필요한 것

1. 이 구조로 2단계(플래그 뒤 구현)를 시작할지.
2. ⑥ 검수의 글자 읽기를 Sonnet 그대로 둘지, Haiku로 바꿔 시험할지. Haiku가 더 싸지만, 한글 글자 읽기 정확도는 평가 때 따로 재야 한다.
3. 비교 평가 그림 비용 약 12,000원(약 56장).
4. `agentRuns` 기록 30일 보관과 가리는 범위.
