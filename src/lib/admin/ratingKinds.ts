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

/** 재는 코드(scene3d/measure.ts)가 그 시안에서 찾은 문제 수 */
export type MeasureCounts = { overlap: number; edge: number; contrast: number };
export type RatingRow = {
  industry: string;
  good: boolean;
  reasons?: string[];
  measure?: MeasureCounts;
};
export type RatingCount = { total: number; good: number; reasons: Record<string, number> };
/**
 * 재는 코드와 사람 평가가 얼마나 맞는지 (잰 결과가 있는 평가만):
 * 통과한 시안 중 좋음, 문제가 잡힌 시안 중 별로, 겹침이 잡힌 시안 중 "겹침" 이유를 단 것
 */
export type MeasureAgree = {
  pass: number;
  passGood: number;
  fail: number;
  failBad: number;
  overlap: number;
  overlapAgree: number;
};
export type RatingSummary = RatingCount & {
  byIndustry: (RatingCount & { industry: string })[];
  agree: MeasureAgree;
};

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
  const agree: MeasureAgree = {
    pass: 0,
    passGood: 0,
    fail: 0,
    failBad: 0,
    overlap: 0,
    overlapAgree: 0,
  };
  for (const r of rows) {
    add(all, r);
    if (r.measure) {
      const n = r.measure.overlap + r.measure.edge + r.measure.contrast;
      if (n === 0) {
        agree.pass += 1;
        if (r.good) agree.passGood += 1;
      } else {
        agree.fail += 1;
        if (!r.good) agree.failBad += 1;
      }
      if (r.measure.overlap > 0) {
        agree.overlap += 1;
        if (!r.good && r.reasons?.includes("overlap")) agree.overlapAgree += 1;
      }
    }
    const c = by.get(r.industry) ?? empty();
    add(c, r);
    by.set(r.industry, c);
  }
  return {
    ...all,
    byIndustry: [...by.entries()]
      .map(([industry, c]) => ({ industry, ...c }))
      .sort((a, b) => b.total - a.total),
    agree,
  };
}

/** 지시문에 넣을 평가 한 줄 (설계 중 취향에 쓰는 칸만) */
export type TastePlan = {
  direction?: string;
  bg?: string;
  bg2?: string;
  ink?: string;
  accent?: string;
  titleStyle?: string;
  blocks?: string[];
  hero?: string;
  compose?: string;
};
export type TasteRow = {
  good: boolean;
  reasons?: string[];
  memo?: string;
  plan?: TastePlan;
  sizeId?: string;
  purpose?: string;
  updatedAt?: string;
};

/** 평가가 이만큼은 쌓여야 지시문에 넣는다 */
export const TASTE_MIN = 3;

const planLine = (p: TastePlan) =>
  [
    p.direction,
    p.bg && `바탕 ${p.bg}${p.bg2 ? `→${p.bg2}` : ""}`,
    p.ink && `글자 ${p.ink}`,
    p.accent && `강조 ${p.accent}`,
    p.titleStyle && `제목 연출 ${p.titleStyle}`,
    p.blocks?.length && `정보 칸 ${p.blocks.join(">")}`,
    p.hero && `소품 ${p.hero}`,
    p.compose && `구도 ${p.compose}`,
  ]
    .filter(Boolean)
    .join(" · ");

/**
 * 운영자 평가로 분석 AI 에게 줄 취향 안내 (2026-11-11 사용자 지시 "평가 반영 시작해줘").
 * - 좋았던 설계: 같은 크기 → 같은 알릴 것 → 최근 순으로 최대 3개, 방향(direction)이 겹치지 않게
 * - 피할 것: 소품이 안 어울린다는 평가가 좋음보다 많은 소품, 별로가 좋음의 두 배 이상인 구도, 색이 촌스럽다는 색 조합, 비어 보임/복잡함 쏠림
 * - 운영자 메모: 최근 3개
 * 평가가 TASTE_MIN 개보다 적으면 빈 글. 그대로 베끼지 말고 네 장 중 최대 2장만 비슷하게, 나머지는 새로운 시도.
 */
export function tasteGuide(
  rows: TasteRow[],
  want: { sizeId?: string; purpose?: string } = {},
): string {
  if (rows.length < TASTE_MIN) return "";
  const recent = [...rows].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  const score = (r: TasteRow) =>
    (r.sizeId === want.sizeId ? 2 : 0) + (r.purpose === want.purpose ? 1 : 0);
  const likes: TastePlan[] = [];
  const seen = new Set<string>();
  for (const r of recent.filter((x) => x.good && x.plan).sort((a, b) => score(b) - score(a))) {
    const key = r.plan!.direction ?? "";
    if (seen.has(key)) continue;
    seen.add(key);
    likes.push(r.plan!);
    if (likes.length === 3) break;
  }

  const bad = recent.filter((r) => !r.good);
  const good = recent.filter((r) => r.good);
  const avoid: string[] = [];
  const count = (list: TasteRow[], f: (r: TasteRow) => boolean) => list.filter(f).length;
  for (const hero of new Set(recent.map((r) => r.plan?.hero).filter(Boolean) as string[])) {
    const p = count(bad, (r) => r.plan?.hero === hero && Boolean(r.reasons?.includes("prop")));
    if (p >= 2 && p > count(good, (r) => r.plan?.hero === hero))
      avoid.push(`소품 ${hero} (안 어울린다는 평가 ${p}번)`);
  }
  for (const compose of new Set(recent.map((r) => r.plan?.compose).filter(Boolean) as string[])) {
    const b = count(bad, (r) => r.plan?.compose === compose);
    const g = count(good, (r) => r.plan?.compose === compose);
    if (b >= 3 && b >= 2 * g) avoid.push(`구도 ${compose} (별로 ${b} · 좋음 ${g})`);
  }
  const colors = bad.filter((r) => r.reasons?.includes("color") && r.plan?.bg).slice(0, 3);
  if (colors.length)
    avoid.push(
      `촌스럽다는 색 조합: ${colors.map((r) => `바탕 ${r.plan!.bg} + 강조 ${r.plan!.accent ?? "?"}`).join(", ")}`,
    );
  const empty = count(bad, (r) => Boolean(r.reasons?.includes("empty")));
  const busy = count(bad, (r) => Boolean(r.reasons?.includes("busy")));
  if (empty >= 2 && empty > busy)
    avoid.push(`비어 보인다는 평가 ${empty}번: 정보 칸을 더 채우고 주인공을 크게`);
  if (busy >= 2 && busy > empty)
    avoid.push(`복잡하다는 평가 ${busy}번: 정보 칸·장식을 줄이고 여백을 넉넉히`);
  const overlap = count(bad, (r) => Boolean(r.reasons?.includes("overlap")));
  if (overlap >= 2)
    avoid.push(
      `글자·소품이 겹쳐 보인다는 평가 ${overlap}번: 혜택 숫자는 짧게, 제목은 두 줄 안으로`,
    );
  const memos = recent
    .map((r) => r.memo?.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((m) => m!.slice(0, 60));

  if (!likes.length && !avoid.length && !memos.length) return "";
  const out = [
    `<taste_guide>\n이 업종 배너를 운영자가 직접 평가한 결과입니다 (평가 ${rows.length}개, 좋음 ${good.length}). 좋았던 설계는 방향 참고용이며 그대로 베끼지 않습니다. 시안 네 장 중 아래 예시와 비슷한 것은 최대 2장, 나머지는 새로운 조합으로 시도합니다.`,
  ];
  if (likes.length) out.push(`좋았던 설계:\n${likes.map((p) => `- ${planLine(p)}`).join("\n")}`);
  if (avoid.length) out.push(`피할 것:\n${avoid.map((a) => `- ${a}`).join("\n")}`);
  if (memos.length) out.push(`운영자 메모:\n${memos.map((m) => `- ${m}`).join("\n")}`);
  return `${out.join("\n")}\n</taste_guide>`;
}
