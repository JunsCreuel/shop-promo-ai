# 경쟁사 분석: 캠펭 (CAMPENG, campengai.com)

> 목적: PROMO(자영업자용 홍보물 자동 생성 서비스)를 설계할 때 참고할 경쟁사 레퍼런스.
> 조사일: 2026-11-17 / 방법: 공개 페이지, robots.txt·sitemap, 프론트엔드 JS 번들 정적 분석, 로그인 후 빈 대시보드·결제 페이지 열람 (실제 분석·생성은 실행하지 않음)
>
> **표기 규칙**
> - `[확인]` = 페이지 또는 번들 코드에서 직접 확인한 사실
> - `[추정]` = 확인한 근거로 추론한 내용 (검증 필요)
>
> **에이전트 사용 지침**: 이 문서는 구조와 설계 아이디어 참고용이다. 캠펭의 코드, 문구, 디자인, 이미지를 그대로 복제하지 말 것. PROMO의 타깃(동네 자영업자)에 맞게 재해석해서 적용할 것.

---

## 1. 한 줄 요약

배너를 "그려주는" 도구가 아니라 **"무엇을 광고할지" 분석해주는 도구**로 포지셔닝했다. 검색량과 고객 리뷰를 분석하는 VOC(Voice of Customer) 분석이 핵심이고, 디자인은 마지막 출력 단계일 뿐이다. UI는 GPT·Claude 같은 대화창처럼 보이지만, 실제로는 단계가 고정된 파이프라인을 대화형 UI로 감싼 구조다.

---

## 2. 회사 / 단계

- [확인] 운영사: 플러스제로 주식회사 (Plus Zero Inc.), 서울 강남. 통신판매업 신고 2021년. 기존 회사가 새로 낸 제품.
- [확인] 로그인: 카카오, 구글 (네이버 로그인 없음)
- [확인] sitemap 13개 URL, 블로그 글 4개, OG 이미지 파일명 `campeng-home-20261115.png`
- [추정] 2026년 11월 중순 출시 직후의 초기 단계. 구글 검색광고 집행 중.
- [확인] 타깃: 온라인 커머스 셀러. 예시 배너가 피스타치오 크림, 미스트, 커피 그라인더, 샌들, 캣타워, 기차여행 상품이고, 입력값도 "상품 상세 URL".
- PROMO와의 관계: 캠펭은 온라인 셀러, PROMO는 동네 자영업자라서 타깃이 직접 겹치지 않음.

---

## 3. 제품 기능 / 사용자 흐름

### 3-1. 광고 배너
1. 상품 URL 또는 키워드를 입력하면, 검색량과 실제 리뷰를 분석해 "고객이 원하는 점"과 "구매 전에 걱정하는 점"을 보여준다.
2. 고객 관심사와 상품 특징을 연결해 강조할 강점을 추천한다. 사용자는 그중에서 선택하거나 직접 추가한다.
3. 선택한 내용으로 광고 문구와 배너 이미지를 함께 생성한다.
4. 매체별 규격으로 변환한다. 같은 비율의 크기 변경과 다운로드는 무료이고, 다른 비율로 새로 만들거나 이미지를 수정하면 횟수가 차감된다.

### 3-2. 카드뉴스
1. 키워드나 상품 URL을 넣고 카드뉴스 유형을 고른다.
2. 많이 검색되는 주제를 추천받아 고르면 표지와 본문을 포함한 여러 장짜리 한 세트가 생성된다. 장수와 구성은 AI가 정한다.
3. 참고 이미지를 올리면 그 색감과 구성을 반영한다.
4. 한 장만 다시 만드는 건 횟수를 차감하지 않는다.
- 활용 채널: 인스타그램, 네이버 블로그 등

---

## 4. UI 구조: "대화창처럼 보이는 위저드"

- [확인] 입력 컴포넌트 id: `voc-chat-composer`. 배너 모드일 때 라벨은 "분석할 키워드 또는 상품 URL", 그 밖에는 "대화 입력". 전송 버튼 aria-label은 "메시지 …".
- [확인] 분석 이벤트에 `banner_chip_select`(chip_position 포함)와 `banner_chat_submit`가 따로 있다. 사용자는 자유롭게 입력하기보다 **AI가 내미는 선택지 칩을 고르면서** 진행한다.
- [확인] 화면 단계 enum (배너):
  `landing → topic_select → analyzing → dashboard → setup → generating → result`
- [확인] 사이드바: 새 작업, 라이브러리(생성 이미지 보관), 설정. 대시보드가 비어 있으면 "분석을 시작해 주세요 / 새 분석 시작" 빈 화면이 나온다.
- [추정] 자율적으로 판단하는 에이전트가 아니다. 정해진 상태 머신 위에 대화형 껍데기를 씌운 구조라서 결과 품질과 원가를 통제할 수 있다.

**PROMO 적용 포인트**: 백엔드 단계는 세분화한 채로 두고, 사용자에게는 입력창 하나와 칩 선택만 보여준다. 단계마다 API와 에러 코드를 따로 두는 것은 유지한다.

---

## 5. 백엔드 파이프라인 (8단계)

[확인] 에러 이벤트의 `error_stage` enum:
`url_intake → keyword_expansion → dashboard → preparation → generation → refinement → ratio_conversion → download`

| 단계 | 역할 | 관련 API [확인] |
|---|---|---|
| url_intake | 상품 URL 크롤링, 상품 정보 추출 | `/api/voc-analysis/url-intake` |
| keyword_expansion | 연관 키워드 확장 | (번들에서 일부 경로 마스킹됨) |
| dashboard | 검색 추이, 키워드 클러스터, 인사이트 보드 | `/api/voc-analysis/keyword-trend`, `/keyword-clusters`, `/board-insight`, `/analysis-snapshot`, `/dashboard-asset`, `/dashboard-edits`, `/recent-label`, `/recent-hide` |
| preparation | 고객 니즈와 상품 페이지 메시지의 차이(gap) 분석 | `/api/gap-analysis/page-prepare`, `/page-prepare-batch` |
| generation | 광고 기획서 생성 후 이미지 생성 | `/api/campaign/brief`, `/api/campaign/image/{id}` |
| refinement | 생성 이미지 수정 | — |
| ratio_conversion | 비율 변환: `scale`(같은 비율, 무료) / `recompose`(다른 비율, 재구성, 차감) | — |
| download | 다운로드 | — |

카드뉴스 전용 API [확인]: `/api/cardnews/theme-insight`(주제 추천), `/api/cardnews/plan`(구성 기획)

기타 API [확인]: `/api/billing/quote`, `/api/billing/promo`, `/api/billing/price-consent`, `/api/billing/notice-shown`, `/api/auth/consent`, `/api/events/visit`, `/api/broadcast`, `/api/debug/e2e-trace-event`

[확인] 에러 타입 enum (14종):
`product_not_found`, `url_analysis_failed`, `keyword_expansion_failed`, `insufficient_keywords`, `dashboard_load_failed`, `dashboard_generation_failed`, `preparation_failed`, `banner_generation_failed`, `cardnews_generation_failed`, `image_refinement_failed`, `ratio_conversion_failed`, `download_failed`, `quota_exceeded`, `product_image_required`

[추정] 데이터 소스:
- 검색량: 네이버 검색광고 키워드 API 계열 (번들에 naver 키워드 존재, 단 사이트 인증 메타일 가능성도 있음)
- 리뷰: 스마트스토어 등 쇼핑몰 리뷰 크롤링
- 이미지 모델: 미확인. 배너 안에 한글 텍스트를 렌더링하므로 텍스트 렌더링에 강한 최신 이미지 모델일 가능성이 높음. 가입 후 실제 생성 결과로 검증 필요.

[확인] 진행 상태 전달: Supabase Realtime(`postgres_changes`, broadcast) 클라이언트가 번들에 포함됨.
[추정] 오래 걸리는 분석·생성 작업을 비동기 잡으로 돌리고, 진행 상황을 실시간으로 화면에 밀어주는 구조.

**핵심 차별 로직**: preparation 단계의 gap 분석. "고객이 원하는 것"과 "상품 페이지가 실제로 말하는 것"의 차이를 찾아 광고 메시지로 만든다.

---

## 6. 매체 규격 프리셋 (11개)

[확인] 번들 내 placement 키:

| 매체 | 규격 |
|---|---|
| Meta 피드 | `meta-feed-1x1`, `meta-feed-4x5` |
| Meta 스토리 | `meta-story-9x16` |
| 네이버 GFA | `naver-gfa-feed-1x1` |
| 카카오모먼트 | `kakao-moment-2x1`, `kakao-moment-1x1`, `kakao-moment-4x5` |
| 구글 PMax | `google-pmax-4x5` |
| TikTok | `tiktok-infeed-9x16`, `tiktok-square-1x1`, `tiktok-landscape-16x9` |

[확인] 규격마다 메타데이터가 붙어 있음:
- `safeTopPct`, `safeBottomPct`: 플랫폼 UI가 덮는 영역 비율 (예: 9:16 세로형은 상단 14%, 하단 35%)
- `note`: 사용자에게 보여주는 한국어 안내 (예: TikTok 권장 용량 100KB 이하)
- `promptLine`: 이미지 모델에 넘기는 영어 지시문. 요지는 "로고, 헤드라인, 가격, 배지, CTA는 안전 영역 밖(가려지는 띠)에 두지 말고, 배경·사진·여백만 그 영역까지 확장해도 된다."

[추정] 이미지 프롬프트는 영어로 조립하고, 매체 규격별 제약을 문장 단위로 주입하는 방식.

**PROMO 적용 포인트**: 출력 규격을 데이터(프리셋 객체)로 관리하고, 규격별 안전 영역 규칙을 프롬프트에 자동으로 주입한다. 동네 가게용이면 인스타 피드·스토리, 네이버 플레이스, 당근 비즈프로필 규격 등을 검토한다.

---

## 7. 분석(퍼널) 이벤트 설계

[확인] 이벤트를 zod 스키마로 검증한다. 확인된 이벤트 예:
- `banner_chip_select` (chip_position)
- `banner_chat_submit`
- `banner_create_click`
- `banner_step_view` (step enum)
- `banner_ratio_request` (from_ratio, to_ratio)
- `banner_ratio_complete` (from_ratio, to_ratio, conversion_type: scale | recompose)
- `app_error` (error_type, error_message, error_page, error_stage, product: banner | cardnews, page_location)
- 그 밖에 GA, GTM, 자체 방문 로그 `/api/events/visit`

**PROMO 적용 포인트**: 단계 진입, 선택, 에러를 처음부터 이벤트로 남긴다. VC 발표 때 "어느 단계에서 이탈하는지"를 숫자로 보여줄 수 있다.

---

## 8. 요금제 / 결제

### 8-1. 요금제 [확인] (VAT 포함, 월 구독)

| | 배너 | 카드뉴스 |
|---|---|---|
| FREE | 분석 1회 + 생성/수정 1회 | 분석 1회 + 1세트 |
| LITE | 월 60,000원 / 분석 10 + 생성·수정 10 | 월 120,000원 / 분석 20 + 20세트 |
| PRO (추천) | 월 300,000원 / 분석 50 + 생성·수정 50 | 월 300,000원 / 분석 50 + 50세트 |
| ENTERPRISE | 별도 문의 | 별도 문의 |

- 단가는 어느 요금제든 **1회당 6,000원**으로 같다. 상위 요금제를 써도 할인이 없고, 사용량 구간만 나눈 구조.
- 분석과 생성 횟수를 따로 센다. 분석이 실패하면 횟수가 자동으로 복구된다.
- 횟수는 매월 새로 부여되고 이월되지 않는다. 정기결제는 최대 12개월.
- 환불: 결제일로부터 7일 이내 미사용 횟수만큼 비례 환불. 그 이후 단순 변심 환불은 제한.

### 8-2. 결제 페이지 (`/pay?plan=lite`) [확인]
- Lite **50% 할인 쿠폰** 자동 적용: 월 30,000원 (정가 60,000원 표시)
- 쿠폰 사용 가능 기간 카운트다운 표시 (열람 시점 "2일 23:58:59")
  - [추정] 가입 시점부터 3일을 세는 계정별 타이머 (`/api/billing/promo`)
- 고지 항목:
  - 첫 3개월은 할인가, 4개월째부터 정상가
  - 4개월째 정상가 결제 전에 별도 동의를 받고, 동의하지 않으면 결제하지 않음 (`/api/billing/price-consent`)
  - 카드 등록 시 첫 달 즉시 결제, 이후 매월 같은 날 자동 결제
  - 7일 이내 미사용분 환불, 사용분은 청약철회 제한
  - 해지는 마이페이지에서
- [필수] 체크박스: "월 정기결제 및 해지, 환불 조건을 확인했습니다"
- 버튼: "카드 등록하고 결제하기" (빌링키 방식 정기결제)

**PROMO 적용 포인트**: 할인가에서 정상가로 넘어갈 때 별도 동의를 받는 흐름, 정기결제 고지, 필수 동의 체크는 국내 구독 서비스의 법적 요건이므로 처음부터 설계에 넣는다. 가격대(월 6만~30만 원)는 동네 자영업자에게는 높은 편이라 PROMO는 더 낮은 가격대를 검토할 여지가 있다. 단, 지불 의사는 별도로 검증해야 한다.

---

## 9. 기술 스택 [확인]

- 프레임워크: **Next.js App Router** (RSC, `window.__next_f`)
- 배포: **Vercel** (정적 리소스 URL의 `dpl_` 파라미터)
- DB / 인증 / 실시간: **Supabase** (프로젝트 도메인 `*.supabase.co`)
- 상태 관리: **Zustand**
- 스키마 검증: zod 계열 (`n.Ik`, `n.k5` 패턴)
- 결제: 토스 계열 (번들에 toss 키워드) [추정: 토스페이먼츠 빌링]
- 로그인: 카카오, 구글 OAuth
- 분석: Google Analytics, GTM, 자체 이벤트 API
- 폰트: Pretendard를 한글 자주 쓰는 글자만 서브셋으로 만들어 사용 (`/fonts/subset/Pretendard-*.ko-hot.woff2`)
- SEO: 메타 태그 정리, JSON-LD(Organization, WebSite, WebPage, FAQ), 네이버 사이트 인증, robots에서 `/api/`, `/dashboard`, `/library`, `/mypage`, `/pay`, `/result/` 차단

**PROMO 시사점**: 1인 창업자가 그대로 쓸 수 있는 구성이다 (Next.js + Vercel + Supabase + 토스 + 카카오 로그인).

---

## 10. 품질 평가

### 바이브코딩 느낌이 나는 부분 (겉)
- AI 생성 랜딩의 전형적인 레이아웃: 가운데 정렬 큰 제목, 초록에서 노랑으로 넘어가는 그라데이션 글씨, 둥근 버튼 두 개, 예시 카드 캐러셀
- 예시 배너 이미지가 AI 이미지 특유의 매끈한 광택
- 운영 번들에 디버그 엔드포인트(`/api/debug/e2e-trace-event`)가 남아 있음
- 블로그 4개, 출시 직후 상태

### 탄탄한 부분 (속)
- 이벤트 스키마 검증, 에러 14종, 단계 8개로 체계적으로 관리
- 매체 11개별 안전 영역 규칙을 프롬프트에 주입하는 설계 (광고 집행 경험이 있는 사람이 설계한 흔적)
- 결제 법적 요건(정상가 전환 동의, 환불 고지, 필수 동의) 완비
- 폰트 서브셋, JSON-LD 등 성능과 SEO 디테일

### 해석
AI 도구로 빠르게 만들었지만 기획은 광고와 결제를 아는 사람이 잡았다. 디자인 다듬기에 들일 시간을 아끼고 파이프라인과 결제 구조에 공을 들였다.

---

## 11. PROMO에 대한 시사점 (요약)

1. **차별점은 화면 형태가 아니라 분석 로직이다.** 대화형 UI는 누구나 금방 따라 한다. 캠펭이 쌓고 있는 건 gap 분석이다.
2. **동네 가게 버전의 빈자리**: 캠펭은 상품 URL과 쇼핑 리뷰 기반이다. 동네 자영업자에게는 그 자리에 **네이버 플레이스 리뷰와 지역 검색량**이 있다. "플레이스 리뷰를 분석해 우리 가게가 강조할 점을 찾고 홍보물까지 만든다"는 방향은 캠펭이 하지 않는 영역이다. **가설이므로 사장님들의 지불 의사부터 검증할 것.**
3. **구조는 세분화, 겉은 단순하게**: 단계별 API, 에러 코드, 진행 상태 실시간 전달은 유지하고, 사용자에게는 입력창과 칩만 보여준다. 자유 대화형 에이전트보다 품질과 원가 통제가 쉬워서 위험이 적다.
4. **퍼널 측정은 처음부터**: 단계 진입, 선택, 에러 이벤트를 심어 두면 VC 발표 자료에 이탈 데이터를 넣을 수 있다.
5. **출력 규격은 데이터로 관리**: 규격 프리셋 객체 + 안전 영역 프롬프트 자동 주입.
6. **결제 법적 요건 선반영**: 정기결제 고지, 할인 후 정상가 전환 동의, 7일 환불 규정.

---

## 12. 미확인 항목 (추가 조사 필요)

- 실제 대화 흐름과 대시보드 화면 (무료 분석 1회를 써야 확인 가능)
- 사용하는 LLM과 이미지 생성 모델
- 리뷰 수집 대상 플랫폼과 방법
- 생성 결과물 품질, 생성 소요 시간
- 실제 사용자 수와 유료 전환 여부

## 출처
- https://www.campengai.com/
- https://www.campengai.com/plan (배너 / `?product=cardnews`)
- https://www.campengai.com/banner
- https://www.campengai.com/pay?plan=lite (로그인 상태에서 열람)
- https://www.campengai.com/robots.txt, https://www.campengai.com/sitemap.xml
- 프론트엔드 JS 번들 (`/_next/static/chunks/*`) 정적 분석
