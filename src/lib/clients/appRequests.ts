import { BRIEF_STATE, type Brief, type BriefStatus } from "./briefs";
import type { ProofStatus } from "./proofs";

/** 앱 요청 한 건 (관리자 "앱 요청"): 사장님이 앱에서 부탁한 것. 순수 값 — 화면 · 서버가 같이 씀 */
export type AppRequest = {
  id: string;
  clientId: string;
  clientName: string;
  /** 관리 서비스 이용 가게인지 */
  paid: boolean;
  /** 사장님이 마지막으로 부탁하거나 고쳐 달라고 한 때 */
  at: string;
  /** 관리자가 마지막으로 이 화면을 연 뒤에 온 것 */
  fresh: boolean;
  title: string;
  kind: string;
  /** 사장님이 한 말 (최근 세 줄) */
  said: string[];
  fix: string;
  photos: string[];
  status: BriefStatus;
  state: string;
  draft: string;
  draftState: ProofStatus;
};

const PHOTO_LINE = "사진을 보냈어요.";
const SAID_MAX = 3;

/** 사장님이 마지막으로 무언가를 부탁한 때. 담당자가 상태를 바꾼 때는 세지 않는다 */
export function askedAt(b: Pick<Brief, "talk" | "fixAt" | "createdAt">): string {
  const said = b.talk.filter((l) => l.who === "owner").map((l) => l.at);
  return [...said, b.fixAt].filter(Boolean).sort().at(-1) ?? b.createdAt;
}

/** 사장님이 실제로 무언가 말한 주문서만 (화면만 열고 나간 것은 뺌) */
export const isRequest = (b: Pick<Brief, "talk">): boolean => b.talk.some((l) => l.who === "owner");

export function toRequest(b: Brief & { clientId: string }, shop: { name: string; paid: boolean }, seenAt: string): AppRequest {
  const said = b.talk.filter((l) => l.who === "owner" && l.text !== PHOTO_LINE).map((l) => l.text);
  const at = askedAt(b);
  return {
    id: b.id,
    clientId: b.clientId,
    clientName: shop.name,
    paid: shop.paid,
    at,
    fresh: at > seenAt,
    title: b.summary?.title || said.at(-1) || "사진을 보냈어요",
    kind: b.summary?.kind ?? "",
    said: said.slice(-SAID_MAX),
    fix: b.fix,
    photos: b.photos,
    status: b.status,
    state: BRIEF_STATE[b.status],
    draft: b.draft,
    draftState: b.draftState,
  };
}
