import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/firebase/admin";
import type { LayoutPlan } from "@/components/auto-banner/layoutPlan";
import type { Purpose } from "@/components/auto-banner/options";
import type { SceneFont } from "@/components/scene3d/spec";
import { summarize, type RateReason, type RateSize, type RatingRow, type RatingSummary } from "./ratingKinds";

/**
 * 디자인 평가 저장 (관리자만). Firestore designRatings/{id} =
 * { industry, purpose, sizeId, variant, good, reasons, memo, plan, font, title, by, createdAt, updatedAt }.
 * 같은 시안을 다시 누르면(좋음 ↔ 별로, 이유 바꾸기) 같은 문서를 고친다.
 */

const COL = "designRatings";

export type RatingInput = {
  id?: string;
  industry: string;
  purpose: Purpose;
  sizeId: RateSize;
  variant: number;
  good: boolean;
  reasons: RateReason[];
  memo: string;
  plan: LayoutPlan;
  font: SceneFont;
  title: string;
};

export async function saveRating(input: RatingInput, uid: string): Promise<string> {
  const { id: given, ...rest } = input;
  const id = given ?? randomBytes(10).toString("hex");
  const now = new Date().toISOString();
  await db
    .collection(COL)
    .doc(id)
    .set({ ...rest, reasons: rest.good ? [] : rest.reasons, by: uid, updatedAt: now, ...(given ? {} : { createdAt: now }) }, { merge: true });
  return id;
}

/** 최근 평가 2,000개로 업종별 집계 */
export async function ratingSummary(): Promise<RatingSummary> {
  const snap = await db.collection(COL).orderBy("updatedAt", "desc").limit(2000).select("industry", "good", "reasons").get();
  return summarize(snap.docs.map((d) => d.data() as RatingRow));
}
