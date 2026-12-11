import { INDUSTRY_TILES } from "@/components/auto-banner/brief";

/** 가게 업종 칩 [id, 이름] — 앱 가게 등록 · 사이트 가게 등록 · 상담 신청이 같은 값 (꽃집 · 옷가게는 한 칸) */
export const SHOP_INDUSTRIES = INDUSTRY_TILES.filter((t) => t.key !== "goods").map(
  (t) => [t.id, t.key === "flower" ? "꽃집·옷가게·소품" : t.label] as const,
);

export const industryLabel = (id: string) => SHOP_INDUSTRIES.find(([x]) => x === id)?.[1] ?? "";
