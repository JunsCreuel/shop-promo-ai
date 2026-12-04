/**
 * 카드뉴스 에이전트의 분야 · 질문 · 짜임 값 — 화면 · 서버가 같이 쓴다 ("use client" 없음, 서버가 불러도 됨).
 * 2026-12-01 대표: "카드뉴스는 홍보물이랑 다른 접근방식" · "전체적인 에이전트화는 모든 부분에" · "분야가 여러 개 — 제품 홍보 · 여행 공유 · 맛집 공유 · 정보 공유 등등".
 * 근거 docs/design/cardnews-refs/README.md (짜임 지침 · 분야별 짜임). 그림 지시는 서버 lib/auto/cardLooks.ts.
 */

export const CATEGORIES = ["info", "travel", "food", "product", "review", "compare"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = {
  info: "정보 공유",
  travel: "여행 공유",
  food: "맛집 공유",
  product: "제품 소개",
  review: "후기 · 리뷰",
  compare: "비교 · 추천",
};

/** 한 벌의 색: deep = 사진 없는 표지 · 마무리 바탕과 번호, accent = 칩 · 사진 위 이름표 (흰 글 · 어두운 사진 위 둘 다 읽히는 밝기) */
export type CardPalette = { deep: string; accent: string };
export const PALETTE: Record<Category, CardPalette> = {
  info: { deep: "#1f4d46", accent: "#3f9180" },
  travel: { deep: "#2f4a33", accent: "#7f9a45" },
  food: { deep: "#6e2a1b", accent: "#c9662f" },
  product: { deep: "#4a3a30", accent: "#a67c52" },
  review: { deep: "#22405c", accent: "#3f86b8" },
  compare: { deep: "#4b2b3f", accent: "#b0628a" },
};

/** 분야마다 에이전트가 묻는 것 (빠진 것만 묻는다). chips = 고르는 답 (없으면 직접 쓰기), optional = "따로 없어요"로 넘길 수 있음 */
export type Question = { id: string; q: string; placeholder?: string; chips?: string[]; optional?: boolean; /** 사진 올리기 질문 (여러 장) */ photos?: boolean };
/** 장소 · 가게 · 제품 정보 장은 실제 사진만 (2026-12-01 대표 "실제 장소 사진이어야 신뢰도가 높잖아" — 공공 관광 사진은 상업용 금지라 사용자 사진이 기본) */
const PHOTOS = (q: string): Question => ({ id: "photos", q, photos: true, optional: true });
const TONE: Question = { id: "tone", q: "말투는 어떻게 할까요?", chips: ["친근하게", "정보 위주로", "전문가처럼"] };
const ACCOUNT: Question = { id: "account", q: "마지막 장에 넣을 계정 이름이 있나요?", placeholder: "예) @my_account", optional: true };
export const QUESTIONS: Record<Category, Question[]> = {
  info: [
    { id: "audience", q: "누가 읽을 글인가요?", chips: ["처음 해 보는 사람", "이미 조금 아는 사람", "누구나"] },
    { id: "must", q: "꼭 넣고 싶은 내용이나 내 경험이 있나요?", placeholder: "예) 저는 아침마다 이렇게 해요", optional: true },
    TONE,
    ACCOUNT,
  ],
  travel: [
    { id: "where", q: "어디 여행인가요?", placeholder: "예) 강릉 1박 2일" },
    { id: "spots", q: "들른 곳을 알려 주세요. 한 줄에 한 곳씩, 이름과 한 줄 느낌이면 돼요.", placeholder: "예) 안목해변 — 노을이 예뻐요" },
    PHOTOS("그곳에서 찍은 사진도 올려 주세요. 여러 장 한 번에 올려도 돼요."),
    { id: "tips", q: "위치 · 시간 · 팁처럼 꼭 넣을 정보가 있나요?", placeholder: "예) 안목해변은 오후 5시쯤 가세요", optional: true },
    { id: "event", q: "참여 이벤트 장도 넣을까요?", chips: ["넣지 않음"], placeholder: "넣는다면 참여 방법과 경품을 적어 주세요", optional: true },
    ACCOUNT,
  ],
  food: [
    { id: "place", q: "어느 가게, 어느 동네인가요?", placeholder: "예) 성수동 ○○파스타" },
    { id: "menu", q: "먹은 메뉴와 가격을 알려 주세요.", placeholder: "예) 트러플 크림 파스타 18,000원" },
    { id: "good", q: "좋았던 점을 알려 주세요", placeholder: "예) 면이 쫄깃하고 창가 자리가 좋아요" },
    PHOTOS("가게 · 메뉴 사진을 올려 주세요. 여러 장 한 번에 올려도 돼요."),
    { id: "info", q: "웨이팅 · 주차 · 영업시간처럼 알려 줄 정보가 있나요?", placeholder: "예) 주말 점심 30분 웨이팅", optional: true },
    ACCOUNT,
  ],
  product: [
    { id: "product", q: "어떤 제품인가요?", placeholder: "예) 저자극 수분 크림" },
    { id: "points", q: "특징을 알려 주세요. 한 줄에 하나씩요.", placeholder: "예) 끈적임 없이 흡수돼요" },
    { id: "howto", q: "쓰는 법이 있나요?", placeholder: "예) 세안 후 콩알만큼", optional: true },
    PHOTOS("제품 사진을 올려 주세요. 여러 장 한 번에 올려도 돼요."),
    { id: "price", q: "가격과 살 수 있는 곳을 알려 주세요.", placeholder: "예) 32,000원 · 스마트스토어", optional: true },
    ACCOUNT,
  ],
  review: [
    { id: "what", q: "무엇의 후기인가요?", placeholder: "예) 무선 청소기" },
    { id: "period", q: "얼마나 써 봤어요?", placeholder: "예) 3개월", optional: true },
    { id: "good", q: "좋았던 점을 알려 주세요" },
    { id: "bad", q: "아쉬운 점을 알려 주세요", optional: true },
    PHOTOS("직접 찍은 사진이 있으면 올려 주세요."),
    { id: "score", q: "별점은 몇 점인가요?", chips: ["5점", "4점", "3점"], optional: true },
    ACCOUNT,
  ],
  compare: [
    { id: "ab", q: "무엇과 무엇을 비교할까요?", placeholder: "예) 아이스 아메리카노 vs 콜드브루" },
    { id: "criteria", q: "어떤 기준으로 볼까요?", placeholder: "예) 맛 · 카페인 · 가격", optional: true },
    TONE,
    ACCOUNT,
  ],
};

/** 장 짜임 (그림 엔진 look) */
export type CardLookId = "cncover" | "cnbigcover" | "cninner" | "cnlist" | "cntext" | "cnspot" | "cnduo" | "cnevent" | "cnsummary" | "cnshop" | "cnclose";
export type InnerLook = "cninner" | "cnlist" | "cntext";
export const INNER_LOOKS: readonly InnerLook[] = ["cninner", "cnlist", "cntext"];
/** 대화 · 편집에서 바꿔 끼울 수 있는 안쪽 장 짜임 */
export const SWAP_LOOKS: readonly CardLookId[] = ["cninner", "cnlist", "cntext", "cnspot", "cnduo"];
export const LOOK_LABEL: Record<CardLookId, string> = {
  cncover: "표지",
  cnbigcover: "표지",
  cninner: "사진형",
  cnlist: "체크리스트형",
  cntext: "텍스트형",
  cnspot: "정보형",
  cnduo: "2곳 비교형",
  cnevent: "참여 이벤트",
  cnsummary: "요약",
  cnshop: "마무리",
  cnclose: "마무리",
};
export const INNER_LABEL = LOOK_LABEL;
/** 짜임마다 넣을 글 줄 수 상한 — 그림 한 장에 들어가는 만큼 */
export const LINE_MAX: Record<CardLookId, number> = { cncover: 3, cnbigcover: 4, cninner: 5, cnlist: 5, cntext: 7, cnspot: 6, cnduo: 8, cnevent: 7, cnsummary: 8, cnshop: 3, cnclose: 4 };
/** 안쪽 장 수 상한 */
export const INNER_MAX = 6;

/** 이름표 줄의 이름표 (줄 맨 앞 낱말, 그림에서 강조색) — 이름표 줄 · 두 곳 장이 이 낱말로 줄과 이름을 가른다 */
export const ROW_LABELS = ["Point", "Tip", "위치", "메뉴", "가격", "시간", "영업", "주차", "웨이팅", "구매", "특징", "별점", "기간", "경품"] as const;
export const isRow = (line: string) => (ROW_LABELS as readonly string[]).includes(line.trim().split(/\s+/)[0] ?? "");

/** 답에 적힌 항목 수 (줄 · 쉼표로 나눈 것) */
const countItems = (t = "") => t.split(/\n|,|，|·/).map((x) => x.trim()).filter((x) => x.length > 1).length;

/**
 * 말해 준 내용으로 알맞은 장 수 (표지 · 마무리 포함, 3~8).
 * 2026-12-01 대표 "중간에 여행 전 체크 이건 뭐야" — 6장을 맞추려고 앞 장을 되풀이하는 채우기 장이 생김 → 내용만큼만 만들고, 장 수를 고를 때 추천을 먼저 보인다.
 */
export function recommendPages(category: Category, a: Record<string, string>): number {
  const closing = 1;
  const has = (k: string) => Boolean(a[k]?.trim());
  let n: number;
  switch (category) {
    case "travel":
      n = 1 + Math.max(1, countItems(a.spots)) + (has("event") && a.event !== "넣지 않음" ? 1 : 0) + closing;
      break;
    case "food":
      n = 1 + 1 + Math.max(1, countItems(a.menu)) + (has("good") ? 1 : 0) + closing;
      break;
    case "product":
      n = 1 + 1 + (has("howto") ? 1 : 0) + (has("price") ? 1 : 0) + closing;
      break;
    case "review":
      n = 1 + 1 + 1 + (has("bad") ? 1 : 0) + 1 + (has("account") ? 1 : 0);
      break;
    default:
      n = 6;
  }
  return Math.min(8, Math.max(3, n));
}
