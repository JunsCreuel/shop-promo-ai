/**
 * 디자인 평가 (관리자, 2026-11-11 사용자 지시 "손님 수가 쌓이기 전에 내가 학습시킬 방법"):
 * 관리자가 예시 내용으로 시안 4장을 뽑아 좋음/별로와 이유를 남긴다. 화면과 서버가 같이 쓰는 값·집계.
 * 저장하는 것은 설계(색·구도·소품·글꼴·배치 순서)와 평가뿐 (예시 내용이라 가게 정보 없음).
 * 다음 단계: 좋음을 받은 설계를 새 배너 분석에 예시로 넣고, 별로가 많은 조합은 피하게 한다.
 */

export const RATE_REASONS = [
  { id: "color", label: "색이 촌스러움" },
  { id: "overlap", label: "글자·소품 겹침" },
  { id: "prop", label: "소품이 안 어울림" },
  { id: "empty", label: "너무 비어 보임" },
  { id: "busy", label: "너무 복잡함" },
  { id: "other", label: "기타" },
] as const;
export type RateReason = (typeof RATE_REASONS)[number]["id"];
export const RATE_REASON_IDS = RATE_REASONS.map((r) => r.id) as [RateReason, ...RateReason[]];

/** 평가할 수 있는 크기 (3D 시안이 나오는 것) */
export const RATE_SIZES = [
  { id: "xbanner", label: "X배너" },
  { id: "a2", label: "포스터" },
  { id: "banner3000", label: "현수막" },
  { id: "sns", label: "SNS" },
] as const;
export type RateSize = (typeof RATE_SIZES)[number]["id"];
export const RATE_SIZE_IDS = RATE_SIZES.map((s) => s.id) as [RateSize, ...RateSize[]];

export type RatingRow = { industry: string; good: boolean; reasons?: string[] };
export type RatingCount = { total: number; good: number; reasons: Record<string, number> };
export type RatingSummary = RatingCount & { byIndustry: (RatingCount & { industry: string })[] };

const empty = (): RatingCount => ({ total: 0, good: 0, reasons: {} });
function add(c: RatingCount, r: RatingRow) {
  c.total += 1;
  if (r.good) c.good += 1;
  else for (const why of r.reasons ?? []) c.reasons[why] = (c.reasons[why] ?? 0) + 1;
}

/** 전체·업종별 평가 수, 좋음 수, 별로 이유 수 (업종은 평가가 많은 순) */
export function summarize(rows: RatingRow[]): RatingSummary {
  const all = empty();
  const by = new Map<string, RatingCount>();
  for (const r of rows) {
    add(all, r);
    const c = by.get(r.industry) ?? empty();
    add(c, r);
    by.set(r.industry, c);
  }
  return { ...all, byIndustry: [...by.entries()].map(([industry, c]) => ({ industry, ...c })).sort((a, b) => b.total - a.total) };
}
