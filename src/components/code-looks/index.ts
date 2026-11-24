import type { SetItem } from "@/components/auto-banner/compose";
import type { IndustryId } from "@/components/auto-banner/brief";
import type { CodeLook } from "@/components/auto-banner/fullEngine";
import type { DraftAspect, DraftInput } from "@/components/admin/fullDraft";
import type { BannerSize } from "@/components/banner-editor/templates";
import { composeLengthGuide } from "./lengthGuide";
import { composeNotice } from "./notice";
import { composePriceTier } from "./priceTier";
import { codePalette } from "./palettes";
import type { CodeItem, CodeLookCompose, CodeLookInput } from "./types";

/** 코드 템플릿 디자인마다 그리는 함수 (2026-11-22 리서치 2-1-6·2-3-6) */
export const CODE_COMPOSE: Record<CodeLook, CodeLookCompose> = {
  pricetier: composePriceTier,
  notice: composeNotice,
  lengthguide: composeLengthGuide,
};

/** 결과 칸 크기 = 밑그림 크기(짧은 변 1080)로 그리고, 내려받을 때 긴 변 2048 로 뽑는다 (그림 AI 칸과 같은 크기 근처) */
const CODE_SIZES: Record<DraftAspect, { width: number; height: number }> = {
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
  "3:4": { width: 1080, height: 1440 },
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
};
export function codeSize(aspect: DraftAspect): BannerSize {
  const { width, height } = CODE_SIZES[aspect];
  return { id: `code-${aspect}`, group: "online", label: `코드 템플릿 ${aspect}`, mm: null, dpi: 72, width, height };
}
export function codeExportWidth(size: BannerSize): number {
  return size.width >= size.height ? 2048 : Math.round((2048 * size.width) / size.height);
}

/** 주문서 값 중 코드 템플릿이 쓰는 것 (FullJob.code) */
export type CodeJobData = { lines: string[]; period: string; phone: string; address: string; extras: Record<string, string> };

/** 결과 칸 하나를 그릴 입력: 밑그림 글(가게·머리글·제목) + 주문서 값 + 업종 색 (칸마다 variant 로 다른 색) */
export function codeInput(d: DraftInput, items: readonly CodeItem[], data: CodeJobData | undefined, industry: IndustryId | "", variant: number): CodeLookInput {
  return {
    shop: d.shop,
    label: d.label,
    headline: d.headline,
    lines: (data?.lines ?? []).slice(0, 5),
    items: items.slice(0, 8),
    period: data?.period ?? "",
    phone: data?.phone ?? "",
    address: data?.address ?? "",
    palette: codePalette(industry, variant),
    extras: data?.extras ?? {},
  };
}

export function composeCode(look: CodeLook, p: CodeLookInput, aspect: DraftAspect): SetItem {
  return CODE_COMPOSE[look](p, codeSize(aspect));
}
