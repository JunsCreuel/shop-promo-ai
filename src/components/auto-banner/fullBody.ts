import { draftImage } from "@/components/admin/draftCanvas";
import type { DraftAspect, DraftInput } from "@/components/admin/fullDraft";
import { ITEM_LOOKS, lookTexts, paletteFor, slotLayout, type CustomerLook } from "./fullEngine";
import type { FullJob } from "./FullResults";

/**
 * /api/auto/full 에 보낼 한 칸 (결과 화면 그리기 · 수정 화면 "이 크기로 다시 그리기"가 같이 쓴다 — 두 곳이 다른 글·기법으로 그리지 않게, P-016).
 * sketch = 이미 만든 밑그림 (없으면 만든다). 쿠폰(ticket·ticketOnly)은 부르는 쪽이 더한다.
 */
export async function fullRenderBody(
  job: Pick<
    FullJob,
    | "industry"
    | "items"
    | "contact"
    | "subject"
    | "focus"
    | "industryEn"
    | "bigWord"
    | "situation"
    | "photo"
    | "photoScene"
    | "place"
    | "wish"
    | "logos"
  >,
  o: {
    slot: number;
    look: CustomerLook;
    aspect: DraftAspect;
    draft: DraftInput;
    once?: string[];
    variant: number;
    sketch?: string;
  },
): Promise<{ sketch: string; body: Record<string, unknown> }> {
  const layout = slotLayout(o.slot);
  const image =
    o.sketch ?? (await draftImage(o.draft, o.aspect, paletteFor(job.industry, o.slot), layout));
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
      focus: job.focus ?? "",
      industry: job.industryEn,
      price: o.draft.price,
      was: o.draft.was,
      shop: o.draft.shop,
      bigWord: job.bigWord,
      situation: job.situation ?? "",
      once: o.once ?? [],
      ...(job.wish ? { wish: job.wish } : {}),
      // 웹배너 올릴 곳 (P-028 C): 그리는 비율(aspect)은 지금 16:9, 서버가 place 를 받으면 그 자리 크기로 늘림
      ...(job.place ? { place: job.place } : {}),
      // 아래 로고 줄 (서버가 띠를 비워 두게 하고 원본을 붙임)
      ...(job.logos?.length ? { logos: job.logos.slice(0, 4) } : {}),
      ...(job.photo ? { photo: job.photo, ...(job.photoScene ? { photoScene: true } : {}) } : {}),
    },
  };
}
