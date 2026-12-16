import "server-only";
import { randomBytes } from "node:crypto";
import { bucket, db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import { ASKS_MAX, KEEP_DAYS, TOKEN, applyAnswer, type ReviewAnswer, type ReviewMeta, type ReviewNews, type ReviewState, type ReviewView } from "./review";

/** 시안 하나 = reviews/{token}, 홍보 건의 가장 새 시안 = reviewWorks/{work}. 영상은 저장소 reviews/{work}/{token}.mp4 */
const reviews = () => db.collection("reviews");
const works = () => db.collection("reviewWorks");
type Row = ReviewMeta & ReviewState & { size: number; at: number };
type Work = { n: number; token: string; at: number };
const fileOf = (work: string, token: string) => bucket.file(`reviews/${work}/${token}.mp4`);

/** 시안의 링크. 같은 시안으로 다시 부르면 먼저 만든 것을 준다 */
export async function addReview(meta: ReviewMeta, video: Buffer): Promise<string> {
  const made = async () => {
    const snap = await reviews().where("work", "==", meta.work).select("n").get();
    return snap.docs.find((d) => d.get("n") === meta.n)?.id;
  };
  const old = await made();
  if (old) return old;
  const token = randomBytes(24).toString("base64url");
  await fileOf(meta.work, token).save(video, { contentType: "video/mp4", resumable: false });
  const now = Date.now();
  const newer = await db.runTransaction(async (tx) => {
    const last = (await tx.get(works().doc(meta.work))).data() as Work | undefined;
    if (last && last.n >= meta.n) return last;
    tx.create(reviews().doc(token), { ...meta, size: video.length, at: now, okAt: null, asks: [] } satisfies Row);
    tx.set(works().doc(meta.work), { n: meta.n, token, at: now } satisfies Work);
    return null;
  });
  if (!newer) return token;
  await fileOf(meta.work, token).delete({ ignoreNotFound: true });
  if (newer.n === meta.n) return newer.token;
  throw new HttpError(409, "conflict", `${newer.n}차 시안의 링크가 이미 있어요. 지금 편집을 새 시안으로 저장해 주세요.`);
}

const gone = () => new HttpError(404, "not_found", "시안을 찾을 수 없어요. 담당자에게 링크를 다시 받아 주세요.");

export async function getReview(token: string): Promise<ReviewView | null> {
  if (!TOKEN.test(token)) return null;
  const row = (await reviews().doc(token).get()).data() as Row | undefined;
  if (!row) return null;
  const last = (await works().doc(row.work).get()).data() as Work | undefined;
  const { n, shop, title, seconds, facts, changed, poster, cuts, okAt, asks } = row;
  return { token, n, shop, title, seconds, facts, changed, poster, cuts, okAt, asks, latest: last && last.token !== token ? { token: last.token, n: last.n } : null };
}

/** 사장님의 답. 더 새 시안이 있으면 받지 않는다 */
export async function answerReview(token: string, a: ReviewAnswer): Promise<ReviewState> {
  if (!TOKEN.test(token)) throw gone();
  return db.runTransaction(async (tx) => {
    const row = (await tx.get(reviews().doc(token))).data() as Row | undefined;
    if (!row) throw gone();
    const now: ReviewState = { okAt: row.okAt, asks: row.asks };
    // 이미 받은 요청이 다시 온 것이면 새 시안이 나온 뒤라도 받은 것으로 답한다
    if (a.do === "ask" && now.asks.some((x) => x.id === a.id)) return now;
    const last = (await tx.get(works().doc(row.work))).data() as Work | undefined;
    if (last?.token !== token) throw new HttpError(409, "conflict", `${last?.n ?? "새"}차 시안이 나왔어요. 최신 시안에서 남겨 주세요.`);
    if (a.do === "ask" && now.asks.length >= ASKS_MAX) throw new HttpError(409, "conflict", "이 시안에는 요청을 더 남길 수 없어요. 담당자에게 알려 주세요.");
    const next = applyAnswer(now, row.cuts, a, new Date().toISOString());
    if (next !== now) tx.update(reviews().doc(token), { ...next });
    return next;
  });
}

/** 홍보 건마다 시안별 답 */
export async function reviewNews(ids: readonly string[]): Promise<ReviewNews[]> {
  if (!ids.length) return [];
  const snap = await reviews().where("work", "in", ids).select("work", "n", "okAt", "asks").get();
  return snap.docs.map((d) => d.data() as ReviewNews);
}

/** 영상 조각 (휴대폰은 나눠서 받는다) */
export async function reviewVideo(token: string): Promise<{ size: number; read: (start: number, end: number) => NodeJS.ReadableStream } | null> {
  if (!TOKEN.test(token)) return null;
  const snap = await reviews().doc(token).get();
  if (!snap.exists) return null;
  const { work, size } = snap.data() as Row;
  return { size, read: (start, end) => fileOf(work, token).createReadStream({ start, end }) };
}

/** 마지막 링크를 만든 지 KEEP_DAYS 일 지난 홍보 건의 영상과 요청 지우기 */
export async function deleteOldReviews(now = Date.now()): Promise<void> {
  const old = await works().where("at", "<", now - KEEP_DAYS * 24 * 60 * 60 * 1000).limit(100).get();
  for (const w of old.docs) {
    await bucket.deleteFiles({ prefix: `reviews/${w.id}/` });
    const rows = await reviews().where("work", "==", w.id).get();
    await Promise.all(rows.docs.map((d) => d.ref.delete()));
    await w.ref.delete();
  }
  console.info(`[retention] 지난 시안 검토 정리: ${old.size}건`);
}
