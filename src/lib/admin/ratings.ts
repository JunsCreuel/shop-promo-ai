import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/firebase/admin";
import type { LayoutPlan } from "@/components/auto-banner/layoutPlan";
import type { Purpose } from "@/components/auto-banner/options";
import type { SceneFont } from "@/components/scene3d/spec";
import {
  summarize,
  tasteGuide,
  type MeasureCounts,
  type RateReason,
  type RateSize,
  type RatingRow,
  type RatingSummary,
  type TasteRow,
} from "./ratingKinds";

/**
 * 디자인 평가 저장 (관리자만). Firestore designRatings/{id} =
 * { industry, purpose, sizeId, variant, good, reasons, memo, plan, font, title, measure, by, createdAt, updatedAt }.
 * measure = 재는 코드(scene3d/measure.ts)가 찾은 문제 수 (겹침·가장자리·대비) — 사람 평가와 맞는지 보려고.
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
  measure?: MeasureCounts;
};

export async function saveRating(input: RatingInput, uid: string): Promise<string> {
  const { id: given, ...rest } = input;
  const id = given ?? randomBytes(10).toString("hex");
  const now = new Date().toISOString();
  await db
    .collection(COL)
    .doc(id)
    .set(
      {
        ...rest,
        reasons: rest.good ? [] : rest.reasons,
        by: uid,
        updatedAt: now,
        ...(given ? {} : { createdAt: now }),
      },
      { merge: true },
    );
  tasteCache.delete(input.industry);
  return id;
}

/**
 * 분석 AI 에게 줄 그 업종의 취향 안내 (ratingKinds.tasteGuide). 업종마다 300개를 읽어 5분 동안 서버에 둔다
 * (한 업종에 300개가 넘으면 최근 순이 아니라 아무 300개 — 넘어가면 업종+updatedAt 색인을 만들고 orderBy 로 바꿀 것)
 * (평가를 저장하면 그 업종은 바로 다시 읽음). 읽기가 안 되면 빈 글로 — 만들기는 막지 않는다.
 */
const tasteCache = new Map<string, { at: number; rows: TasteRow[] }>();
const TASTE_TTL = 5 * 60_000;
export async function tasteFor(
  industry: string,
  want: { sizeId?: string; purpose?: string } = {},
  fresh = false,
): Promise<string> {
  try {
    let hit = tasteCache.get(industry);
    if (fresh || !hit || Date.now() - hit.at > TASTE_TTL) {
      const snap = await db.collection(COL).where("industry", "==", industry).limit(300).get();
      hit = { at: Date.now(), rows: snap.docs.map((d) => d.data() as TasteRow) };
      tasteCache.set(industry, hit);
      if (tasteCache.size > 50) tasteCache.clear();
    }
    return tasteGuide(hit.rows, want);
  } catch {
    return "";
  }
}

/** 최근 평가 2,000개로 업종별 집계 */
export async function ratingSummary(): Promise<RatingSummary> {
  const snap = await db
    .collection(COL)
    .orderBy("updatedAt", "desc")
    .limit(2000)
    .select("industry", "good", "reasons", "measure")
    .get();
  return summarize(snap.docs.map((d) => d.data() as RatingRow));
}
