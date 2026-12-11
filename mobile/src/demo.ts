import type { AppMessage, AppProof, Brief, Home, Plan } from "./types";

/** 화면 미리 보기용 (EXPO_PUBLIC_DEMO=1). 서버 없이 화면 짜임만 본다 — 실제 앱에서는 쓰지 않음 */
const at = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
export const demoProofs: AppProof[] = [
  {
    id: "demoProof1",
    title: "밤 라떼 12월 한정 포스터",
    status: "sent",
    note: "",
    at: at(1),
    decidedAt: "",
  },
];
export const demoPlan: Plan = {
  month: "2026-12",
  at: at(5),
  items: [
    {
      id: "p0",
      when: "12월 10일",
      kind: "포스터",
      title: "밤 라떼 12월 한정 포스터",
      why: "한정 기간 시작 전에 매장 앞에 걸어 미리 알려요.",
      status: "approved",
    },
    {
      id: "p1",
      when: "12월 15일",
      kind: "인스타 게시물",
      title: "밤 라떼 한정 소식",
      why: "시작일에 올리면 손님이 메뉴를 바로 확인할 수 있어요.",
      status: "suggested",
    },
    {
      id: "p2",
      when: "12월 24일",
      kind: "네이버 플레이스 소식",
      title: "연말 영업시간 안내",
      why: "연말에 영업시간을 찾는 손님이 많아요.",
      status: "suggested",
    },
  ],
};
export const demoMessages: AppMessage[] = [
  {
    id: "m1",
    who: "promo",
    text: "느린 오후 사장님, 반가워요. 홍보물 부탁 · 시안 확인 · 가게 정보 변경을 이 대화에서 편하게 말씀해 주세요.",
    at: at(6),
    ask: false,
  },
  {
    id: "m2",
    who: "owner",
    text: "이번주에 밤라떼 한정 포스터 하나 해주이소",
    at: at(5),
    ask: false,
  },
  {
    id: "m3",
    who: "promo",
    text: "밤 라떼 한정 포스터를 따뜻한 갈색 배색으로 준비할게요. 시안이 준비되면 이 대화에서 확인을 요청드릴게요.",
    at: at(5),
    ask: true,
  },
  {
    id: "m4",
    who: "promo",
    text: "밤 라떼 12월 한정 포스터 시안이 준비됐어요. 확인해 주세요.",
    at: at(1),
    ask: false,
    proof: "demoProof1",
  },
];
export const demoHome: Home = {
  shop: {
    name: "느린 오후",
    lines: [
      ["가게 이름", "느린 오후"],
      ["업종", "카페·디저트·베이커리"],
      ["지역", "부산 해운대"],
      ["메뉴 · 가격", "아메리카노 4,000원\n밤 라떼 5,800원"],
    ],
  },
  messages: demoMessages,
  plan: demoPlan,
  proofs: demoProofs,
  orders: [
    { id: "b1", status: "assigned", title: "밤 라떼 한정 소식", kind: "인스타 게시물", at: at(2) },
  ],
};
export const demoBrief: Brief = {
  id: "demoBrief",
  status: "talking",
  from: "12월 15일 · 인스타 게시물 · 밤 라떼 한정 소식",
  talk: [
    {
      who: "promo",
      text: '12월 15일 인스타 게시물 "밤 라떼 한정 소식"을 준비할게요. 어떤 느낌으로 제작을 원하시나요? 따뜻한 느낌, 깔끔한 느낌, 눈에 띄는 느낌 중에서 골라 주셔도 돼요.',
      at: at(1),
    },
    { who: "owner", text: "따뜻하게요 겨울느낌 나게 갈색이랑 크림색", at: at(1) },
    {
      who: "promo",
      text: "이렇게 정리했어요. 이대로 맡기시면 담당자가 시안을 만들어 보내 드려요.",
      at: at(1),
    },
  ],
  summary: {
    kind: "인스타 게시물",
    title: "밤 라떼 12월 한정 소식",
    content: "밤 라떼 5,800원, 12월 한정",
    feel: "따뜻한 겨울 느낌, 갈색 · 크림색",
    use: "인스타그램 피드",
    words: [],
    notes: "",
  },
};
