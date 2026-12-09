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
};
export type ProofStatus = "sent" | "approved" | "revise";
export type AppProof = { id: string; title: string; status: ProofStatus; note: string; at: string; decidedAt: string };
export type PlanStatus = "suggested" | "approved" | "skipped";
export type PlanItem = { id: string; when: string; kind: string; title: string; why: string; status: PlanStatus };
export type Plan = { month: string; items: PlanItem[]; at: string };
export type Shop = { name: string; lines: Array<[string, string]> };
export type Home = { shop: Shop; messages: AppMessage[]; plan: Plan | null; proofs: AppProof[] };

export const won = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}원`;
export const changeLines = (c: ShopChange) => [
  ...(c.menu ?? []).map((m) => `${m.name} ${won(m.price)}`),
  ...(c.phone ? [`전화 ${c.phone}`] : []),
  ...(c.address ? [`주소 ${c.address}`] : []),
];
