import "server-only";
import { db } from "@/lib/firebase/admin";
import { askedAt, isRequest, toRequest, type AppRequest } from "./appRequests";
import { listAssets } from "./assets";
import { CLIENT_ID } from "./clients";
import { BRIEF_ID, BRIEF_PHOTO_MAX, BRIEF_STATUSES, BRIEF_TALK_MAX, BRIEF_TEXT_MAX, cleanSummary, talkingShown, type Brief, type BriefLine, type BriefRow, type BriefStatus, type BriefSummary } from "./briefs";

/** 주문서는 맨 위 컬렉션 appBriefs (clientId 칸) — 모든 가게 것을 상태로 한 번에 찾으려고. 가게를 지우면 같이 지움 */
export const BRIEFS = "appBriefs";
const all = () => db.collection(BRIEFS);

function toBrief(id: string, d: FirebaseFirestore.DocumentData): Brief & { clientId: string } {
  const status = BRIEF_STATUSES.find((s) => s === d.status) ?? "talking";
  return {
    id,
    clientId: String(d.clientId ?? ""),
    status,
    talk: (Array.isArray(d.talk) ? d.talk : []).map((l: Record<string, unknown>) => ({ who: l.who === "owner" ? "owner" : "promo", text: String(l.text ?? ""), at: String(l.at ?? "") }) as BriefLine),
    summary: cleanSummary(d.summary),
    from: String(d.from ?? ""),
    plan: String(d.plan ?? ""),
    photos: Array.isArray(d.photos) ? d.photos.map(String).slice(0, BRIEF_PHOTO_MAX) : [],
    memo: String(d.memo ?? ""),
    fix: String(d.fix ?? ""),
    fixAt: String(d.fixAt ?? ""),
    draft: String(d.draft ?? ""),
    draftState: d.draftState === "approved" || d.draftState === "revise" ? d.draftState : "sent",
    assignee: String(d.assignee ?? ""),
    createdAt: String(d.createdAt ?? ""),
    updatedAt: String(d.updatedAt ?? ""),
    submittedAt: String(d.submittedAt ?? ""),
  };
}

const line = (who: BriefLine["who"], text: string): BriefLine => ({ who, text: text.trim().slice(0, BRIEF_TEXT_MAX), at: new Date().toISOString() });

export async function getBrief(clientId: string, id: string): Promise<Brief | null> {
  if (!CLIENT_ID.test(clientId) || !BRIEF_ID.test(id)) return null;
  const snap = await all().doc(id).get();
  const b = snap.exists ? toBrief(snap.id, snap.data() ?? {}) : null;
  return b && b.clientId === clientId ? b : null;
}

/** 이 가게의 주문서 (최근 순) */
export async function listBriefs(clientId: string, limit = 20): Promise<Brief[]> {
  if (!CLIENT_ID.test(clientId)) return [];
  const snap = await all().where("clientId", "==", clientId).get();
  return snap.docs
    .map((d) => toBrief(d.id, d.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/** 새 주문서 (PROMO 매니저 첫 말과 함께) */
export async function startBrief(clientId: string, opener: string, from = "", plan = ""): Promise<Brief> {
  const at = new Date().toISOString();
  const row = { clientId, status: "talking", talk: [line("promo", opener)], summary: null, from: from.slice(0, 120), plan, memo: "", assignee: "", createdAt: at, updatedAt: at, submittedAt: "" };
  const ref = await all().add(row);
  return toBrief(ref.id, row);
}

/** 대화 한 차례 더하기 (사장님 말 + PROMO 답 + 지금 정리본). 정리 중인 주문서만 */
export async function addBriefTurn(clientId: string, b: Brief, owner: string, reply: string, summary: BriefSummary | null): Promise<Brief> {
  const talk = [...b.talk, line("owner", owner), line("promo", reply)].slice(-BRIEF_TALK_MAX);
  const updatedAt = new Date().toISOString();
  await all().doc(b.id).set({ talk, summary, updatedAt }, { merge: true });
  return { ...b, talk, summary, updatedAt };
}

/** 사장님이 정리 중인 주문서에 사진을 보냄 (글 AI 를 부르지 않고 받았다고만) */
export async function addBriefPhoto(b: Brief, assetId: string): Promise<Brief> {
  const photos = [...b.photos, assetId].slice(-BRIEF_PHOTO_MAX);
  const talk = [...b.talk, line("owner", "사진을 보냈어요."), line("promo", "사진 받았어요. 홍보물 만들 때 쓸게요.")].slice(-BRIEF_TALK_MAX);
  const updatedAt = new Date().toISOString();
  await all().doc(b.id).set({ photos, talk, updatedAt }, { merge: true });
  return { ...b, photos, talk, updatedAt };
}

/** 상태 바꾸기 (맡기기 · 전달 · 보냄 · 닫기) */
export async function setBrief(clientId: string, id: string, status: BriefStatus, extra: { memo?: string; assignee?: string; fix?: string } = {}): Promise<Brief | null> {
  const b = await getBrief(clientId, id);
  if (!b) return null;
  const at = new Date().toISOString();
  const row = { status, updatedAt: at, ...(status === "review" ? { submittedAt: at } : {}), ...(extra.memo !== undefined ? { memo: extra.memo.slice(0, 300) } : {}), ...(extra.assignee !== undefined ? { assignee: extra.assignee } : {}), ...(extra.fix !== undefined ? { fix: extra.fix.slice(0, 300), ...(extra.fix ? { fixAt: at } : {}) } : {}) };
  await all().doc(id).set(row, { merge: true });
  return { ...b, ...row };
}


/** 기초 시안이 나오면 바로 제작 요청으로 올린다 ("대표 확인 대기"). 담당자는 여기서 워터마크본과 원본을 받는다 */
export async function briefFromDraft(clientId: string, proofId: string, summary: BriefSummary | null, said: string): Promise<Brief> {
  const at = new Date().toISOString();
  const row = { clientId, status: "review", talk: [line("owner", said)], summary, from: "대화에서 만든 기초 시안", plan: "", memo: "", assignee: "", draft: proofId, draftState: "sent", createdAt: at, updatedAt: at, submittedAt: at };
  const ref = await all().add(row);
  return toBrief(ref.id, row);
}

/**
 * 사장님이 보낸 시안에 답했을 때 그 시안의 제작 요청도 따라 움직인다:
 * 완성본 좋아요 = 닫음(끝), 고쳐 주세요 = 같은 담당자에게 다시 "제작 중" + 고칠 말.
 * 기초 시안이면 단계는 그대로 두고 사장님 답만 적는다 (마무리는 이제부터).
 */
export async function followProof(clientId: string, proofId: string, status: "approved" | "revise", note = ""): Promise<void> {
  const proof = await db.collection("clients").doc(clientId).collection("proofs").doc(proofId).get();
  if (proof.get("stage") === "draft") {
    const mine = (await listBriefs(clientId)).find((b) => b.draft === proofId);
    const at = new Date().toISOString();
    if (mine) await all().doc(mine.id).set({ draftState: status, ...(status === "revise" ? { fix: (note || "사장님이 고쳐 달라고 했어요.").slice(0, 300), fixAt: at } : { fix: "" }), updatedAt: at }, { merge: true });
    return;
  }
  const briefId = String(proof.get("brief") ?? "");
  if (!BRIEF_ID.test(briefId)) return;
  const b = await getBrief(clientId, briefId);
  if (!b || (b.status !== "sent" && b.status !== "assigned")) return;
  if (status === "approved") await setBrief(clientId, b.id, "closed");
  else await setBrief(clientId, b.id, "assigned", { fix: note || "사장님이 고쳐 달라고 했어요." });
}

/** 관리자: 확인 · 제작할 주문서 (모든 가게, 닫음 빼고 최근 순) + 맡기기 전에 멈춘 정리 중 주문서 */
export async function openBriefs(): Promise<BriefRow[]> {
  const [open, talking] = await Promise.all([all().where("status", "in", ["review", "assigned", "sent"]).limit(400).get(), all().where("status", "==", "talking").limit(200).get()]);
  const briefs = [...open.docs, ...talking.docs].map((d) => toBrief(d.id, d.data())).filter((b) => CLIENT_ID.test(b.clientId) && (b.status !== "talking" || talkingShown(b)));
  const ids = [...new Set(briefs.map((b) => b.clientId))];
  const names = new Map<string, string>();
  if (ids.length) for (const snap of await db.getAll(...ids.map((id) => db.collection("clients").doc(id)))) names.set(snap.id, String(snap.get("name") ?? ""));
  const logos = new Map<string, string[]>();
  await Promise.all(
    [...new Set(briefs.filter((b) => b.draft).map((b) => b.clientId))].map(async (id) => {
      const assets = await listAssets(id).catch(() => []);
      logos.set(id, assets.filter((a) => a.kind === "logo").map((a) => a.id));
    }),
  );
  return briefs
    .map((b) => ({ ...b, clientName: names.get(b.clientId) ?? "", logos: logos.get(b.clientId) ?? [] }))
    .sort((a, b) => (b.submittedAt || b.updatedAt || b.createdAt).localeCompare(a.submittedAt || a.updatedAt || a.createdAt));
}

const seenDoc = (uid: string) => db.collection("adminSeen").doc(uid);
const seenAt = async (uid: string): Promise<string> => String((await seenDoc(uid).get()).get("appRequests") ?? "");

/** 관리자 "앱 요청": 모든 가게 사장님이 앱에서 부탁한 것 전부 (무료 · 닫은 것 포함, 최근 100건). 보고 나면 새 요청 표시가 사라진다 */
export async function appRequests(uid: string): Promise<AppRequest[]> {
  const [seen, snap] = await Promise.all([seenAt(uid), all().orderBy("updatedAt", "desc").limit(100).get()]);
  const briefs = snap.docs.map((d) => toBrief(d.id, d.data())).filter((b) => CLIENT_ID.test(b.clientId) && isRequest(b));
  const shops = new Map<string, { name: string; paid: boolean }>();
  const ids = [...new Set(briefs.map((b) => b.clientId))];
  if (ids.length) for (const s of await db.getAll(...ids.map((id) => db.collection("clients").doc(id)))) if (s.exists) shops.set(s.id, { name: String(s.get("name") ?? ""), paid: s.get("paid") === true });
  const rows = briefs.flatMap((b) => {
    const shop = shops.get(b.clientId);
    return shop ? [toRequest(b, shop, seen)] : [];
  });
  await seenDoc(uid).set({ appRequests: new Date().toISOString() }, { merge: true });
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

/** 관리자 메뉴 숫자: "앱 요청"을 마지막으로 연 뒤에 온 부탁 */
export async function appRequestsNew(uid: string): Promise<number> {
  const seen = await seenAt(uid);
  const snap = await all().where("updatedAt", ">", seen).select("talk", "fixAt", "createdAt").limit(100).get();
  return snap.docs.filter((d) => { const b = toBrief(d.id, d.data()); return isRequest(b) && askedAt(b) > seen; }).length;
}

/**
 * 대화창에서 한 제작 부탁도 주문서로 남긴다 (예전엔 말풍선만 남아 제작 요청 목록에 안 잡혔음).
 * 사흘 안의 정리 중 주문서가 있으면 거기에 이어 적고, 없으면 새로. 사장님이 "홍보물 만들어 보기"를 열면 이 주문서에서 이어 간다.
 */
export async function briefFromChat(clientId: string, opener: string, owner: string, reply: string): Promise<Brief> {
  const recent = (await listBriefs(clientId, 5)).find((b) => b.status === "talking" && Date.now() - Date.parse(b.updatedAt) < 3 * 86_400_000);
  const b = recent ?? (await startBrief(clientId, opener, "대화에서 한 부탁"));
  return addBriefTurn(clientId, b, owner, reply, b.summary);
}

/** 관리자 메뉴 숫자: 대표 확인 대기 전부 + 나에게 온 제작 */
export async function briefWaiting(email: string): Promise<number> {
  const snap = await all().where("status", "in", ["review", "assigned"]).select("status", "assignee").limit(200).get();
  const me = email.toLowerCase();
  return snap.docs.filter((d) => d.get("status") === "review" || String(d.get("assignee") ?? "").toLowerCase() === me).length;
}

/** 가게를 지울 때 그 가게 주문서도 */
export async function deleteBriefsOf(clientId: string): Promise<void> {
  if (!CLIENT_ID.test(clientId)) return;
  const snap = await all().where("clientId", "==", clientId).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}
