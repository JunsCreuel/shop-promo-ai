import "server-only";
import { deleteOldLeads } from "@/lib/leads/store";
import { trimAllMembers } from "@/lib/designs/designs";
import { deleteOldReviews } from "@/lib/reviews/store";
import { bucket, db } from "@/lib/firebase/admin";
import { todayIn } from "@/lib/locale/format";
import { deleteWhere } from "./accountDeletion";
import { rateLimit } from "./rateLimit";

/** 보관 기간이 지난 손님 자료 지우기 (개인정보처리방침 4조, 2026-12-03 대표 승인) */
const HOUR_MS = 60 * 60 * 1000;
const WEEK_MS = 7 * 24 * HOUR_MS;

/** 만들 때 따로 남는 주문 내용(requestOnce, 30분만 씀)과 사진 먼저 사진(쿠폰 7일 동안만 씀). 쿠폰 문서는 그대로 둔다 */
export async function deleteOldOrders(now = Date.now()): Promise<void> {
  const orders = await deleteWhere(db.collection("requestOnce").where("at", "<", now - WEEK_MS));
  const [files] = await bucket.getFiles({ prefix: "tickets/" });
  const old = files.filter((f) => Date.parse(String(f.metadata.timeCreated)) < now - WEEK_MS);
  for (const f of old) await f.delete();
  console.info(`[retention] 지난 주문 정리: 주문 내용 ${orders} · 사진 ${old.length}`);
}

let nextCheck = 0;
/** 하루 한 번. 따로 도는 예약 작업이 없어서 방문 신호(/api/funnel)가 부른다 */
export async function cleanUpDaily(): Promise<void> {
  if (Date.now() < nextCheck) return;
  nextCheck = Date.now() + HOUR_MS;
  if (!(await rateLimit(`retention:${todayIn("KR")}`, 1, (24 * HOUR_MS) / 1000)).ok) return;
  // 하나가 실패해도 다른 것은 끝까지
  const failed = (await Promise.allSettled([trimAllMembers(), deleteOldOrders(), deleteOldLeads(), deleteOldReviews()])).find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}
