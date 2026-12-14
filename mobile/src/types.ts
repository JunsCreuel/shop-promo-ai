/** 서버 /api/app/* 가 주는 모양 (웹 src/lib/clients 의 타입과 같게 유지) */
export type AppWho = "owner" | "promo" | "staff";
export type ShopChange = { menu?: Array<{ name: string; price: number }>; phone?: string; address?: string };
export type AppMessage = {
  id: string;
  who: AppWho;
  text: string;
  at: string;
  ask: boolean;
  work?: string[];
  proof?: string;
  change?: ShopChange;
  changeState?: "pending" | "done" | "no";
  offer?: "brief";
  plan?: string;
  /** 사장님이 보낸 사진 */
  photo?: string;
  /** 새 두뇌가 하기 전에 확인받는 일 (예 · 아니오 카드) */
  actions?: Array<{ id: string; title: string; state: "pending" | "done" | "no" }>;
};
export type ProofStatus = "sent" | "approved" | "revise";
export type AppProof = { id: string; title: string; /** draft = 기초 시안(워터마크본) · final = 디자이너가 마무리한 완성본 */ stage: "draft" | "final"; status: ProofStatus; note: string; at: string; decidedAt: string };
export type PlanStatus = "suggested" | "approved" | "skipped";
export type PlanItem = { id: string; when: string; kind: string; title: string; why: string; status: PlanStatus };
export type Plan = { month: string; items: PlanItem[]; at: string };
export type Shop = { name: string; lines: Array<[string, string]>; self?: boolean };
export type BriefStatus = "talking" | "review" | "assigned" | "sent" | "closed";
export type BriefSummary = { kind: string; title: string; content: string; feel: string; use: string; words: string[]; notes: string };
export type BriefLine = { who: "owner" | "promo"; text: string; at: string };
export type Brief = { id: string; status: BriefStatus; talk: BriefLine[]; summary: BriefSummary | null; from: string; photos?: string[] };
export type Order = { id: string; status: BriefStatus; title: string; kind: string; at: string };
export type Home = { shop: Shop; messages: AppMessage[]; plan: Plan | null; proofs: AppProof[]; orders?: Order[] };

/** 정리본 → 화면 줄 (웹 src/lib/clients/briefs.ts summaryLines 와 같게) */
export const summaryLines = (s: BriefSummary): Array<[string, string]> =>
  (
    [
      ["만들 것", s.kind],
      ["제목", s.title],
      ["알릴 내용", s.content],
      ["원하는 느낌", s.feel],
      ["쓸 곳", s.use],
      ["꼭 들어갈 글", s.words.join(" / ")],
      ["남길 말", s.notes],
    ] as Array<[string, string]>
  ).filter(([, v]) => v);
export const ORDER_STATE: Record<BriefStatus, string> = { talking: "정리 중", review: "접수", assigned: "제작 중", sent: "시안 도착", closed: "닫음" };

export const won = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}원`;
export const changeLines = (c: ShopChange) => [
  ...(c.menu ?? []).map((m) => `${m.name} ${won(m.price)}`),
  ...(c.phone ? [`전화 ${c.phone}`] : []),
  ...(c.address ? [`주소 ${c.address}`] : []),
];
