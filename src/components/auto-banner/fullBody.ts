import { draftImage } from "@/components/admin/draftCanvas";
import type { DraftAspect, DraftInput } from "@/components/admin/fullDraft";
import { ITEM_LOOKS, lookTexts, paletteFor, slotLayout, type CustomerLook } from "./fullEngine";
import type { FullJob } from "./FullResults";

/**
 * /api/auto/full 에 보낼 한 칸 (결과 화면 그리기 · 수정 화면 "이 크기로 다시 그리기"가 같이 쓴다 — 두 곳이 다른 글·기법으로 그리지 않게, P-016).
 * sketch = 이미 만든 밑그림 (없으면 만든다). 쿠폰(ticket·ticketOnly)은 부르는 쪽이 더한다.
 */
export async function fullRenderBody(
  job: Pick<FullJob, "industry" | "items" | "contact" | "subject" | "industryEn" | "bigWord" | "situation" | "photo" | "photoScene">,
  o: { slot: number; look: CustomerLook; aspect: DraftAspect; draft: DraftInput; once?: string[]; variant: number; sketch?: string },
): Promise<{ sketch: string; body: Record<string, unknown> }> {
  const layout = slotLayout(o.slot);
  const image = o.sketch ?? (await draftImage(o.draft, o.aspect, paletteFor(job.industry, o.slot), layout));
  return {
    sketch: image,
    body: {
      image,
      industryId: job.industry || undefined,
      variant: o.variant,
      texts: lookTexts(o.look, o.draft, job.items ?? [], job.contact),
      items: ITEM_LOOKS.has(o.look) ? (job.items ?? []) : [],
      look: o.look,
      aspect: o.aspect,
      layout,
      subject: job.subject,
      industry: job.industryEn,
      price: o.draft.price,
      was: o.draft.was,
      shop: o.draft.shop,
      bigWord: job.bigWord,
      situation: job.situation ?? "",
      once: o.once ?? [],
      ...(job.photo ? { photo: job.photo, ...(job.photoScene ? { photoScene: true } : {}) } : {}),
    },
  };
}
