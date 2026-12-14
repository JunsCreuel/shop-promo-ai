import { parseMenu } from "./clients";

/**
 * 사장님 앱 시안 확인 (clients/{id}/proofs/{proofId}) · 대화에서 알아들은 가게 정보 바꾸기.
 * 시안: 담당자가 보냄(sent) → 사장님 좋아요(approved) 또는 고쳐 주세요(revise, note = 고칠 점) → 고친 시안은 새로 보냄.
 */
export type ProofStatus = "sent" | "approved" | "revise";
/** draft = 대화에서 바로 그린 기초 시안 (사장님께는 워터마크본만, 원본은 관리자 화면에서만) · final = 담당자가 보낸 완성본 */
export type ProofStage = "draft" | "final";
export type AppProof = { id: string; title: string; stage: ProofStage; status: ProofStatus; note: string; at: string; decidedAt: string };
export const PROOF_ID = /^[A-Za-z0-9_-]{6,40}$/;
export const proofImage = (id: string, download = false) => `/api/app/proofs/${id}/image${download ? "?dl=1" : ""}`;

/** 관리자 화면에서 보는 시안 그림 (original = 워터마크 없는 원본, 기초 시안만) */
export const staffProofImage = (client: string, id: string, o: { original?: boolean; download?: boolean } = {}) => `/api/app/proofs/${id}/image?client=${client}${o.original ? "&original=1" : ""}${o.download ? "&dl=1" : ""}`;

/** 사장님이 볼 수 있는 시안인지: 기초 시안은 관리 서비스 이용 가게만 */
export const ownerSees = (p: Pick<AppProof, "stage">, paid: boolean): boolean => paid || p.stage !== "draft";

/** "좋아요" 뒤 PROMO 의 답 */
export const approvedLine = (stage: ProofStage): string => (stage === "draft" ? "이 시안으로 진행할게요. 로고와 마무리는 디자이너가 작업해서 보내 드려요." : "확정했어요. 받은 홍보물에서 다운로드할 수 있어요.");

/** 대화에서 알아들은 가게 정보 바꾸기 (사장님이 "바꾸기"를 눌러야 반영) */
export type ShopChange = { menu?: Array<{ name: string; price: number }>; phone?: string; address?: string };
export type ChangeState = "pending" | "done" | "no";

const compact = (s: string) => s.replace(/\s+/g, "");
export const won = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}원`;

/** 글 AI 가 준 바꿀 내용을 다듬는다. 바꿀 것이 없으면 null */
export function cleanChange(raw: unknown): ShopChange | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const menu = (Array.isArray(o.menu) ? o.menu : [])
    .flatMap((m) => {
      const r = (m ?? {}) as Record<string, unknown>;
      const name = String(r.name ?? "").trim();
      const price = Number(r.price);
      return name && name.length <= 30 && Number.isInteger(price) && price >= 100 && price <= 10_000_000 ? [{ name, price }] : [];
    })
    .slice(0, 10);
  const phone = String(o.phone ?? "").trim();
  const address = String(o.address ?? "").trim();
  const out: ShopChange = {
    ...(menu.length ? { menu } : {}),
    ...(/^[0-9+\-() ]{7,20}$/.test(phone) ? { phone } : {}),
    ...(address.length >= 3 && address.length <= 80 ? { address } : {}),
  };
  return Object.keys(out).length ? out : null;
}

/** 카드에 보일 줄들 */
export function changeLines(c: ShopChange): string[] {
  return [...(c.menu ?? []).map((m) => `${m.name} ${won(m.price)}`), ...(c.phone ? [`전화 ${c.phone}`] : []), ...(c.address ? [`주소 ${c.address}`] : [])];
}

/** 메뉴 · 가격 칸에 바꾼 가격을 넣는다 (같은 이름 줄은 가격만 바꾸고, 없으면 줄을 더함) */
export function applyMenu(menu: string, items: readonly { name: string; price: number }[]): string {
  const lines = menu.split("\n").map((l) => l.trimEnd());
  for (const it of items) {
    const i = lines.findIndex((l) => {
      const p = parseMenu(l)[0];
      return p ? compact(p.name) === compact(it.name) : compact(l) === compact(it.name);
    });
    const name = i >= 0 ? (parseMenu(lines[i])[0]?.name ?? lines[i].trim()) : it.name;
    const line = `${name} ${won(it.price)}`;
    if (i >= 0) lines[i] = line;
    else lines.push(line);
  }
  return lines.filter((l) => l.trim()).join("\n");
}
