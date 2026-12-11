import { formatPrice } from "../auto-banner/copy";
import type { SetItem } from "../auto-banner/compose";
import { E, R, T, fit, rgba, type Ctx } from "../auto-banner/draw";
import type { BannerSize, Layer } from "../banner-editor/templates";

/** 바탕 한 색 + 글자색 + 포인트 색 하나. 포인트 색은 한 곳에만 쓴다 */
export const POSTER_TONES = [
  {
    id: "butter",
    name: "버터",
    bg: "#F1C24F",
    ink: "#3A2413",
    badge: "#3A2413",
    onBadge: "#FFFFFF",
  },
  {
    id: "cream",
    name: "크림",
    bg: "#F4EBDD",
    ink: "#2B2118",
    badge: "#C4501A",
    onBadge: "#FFFFFF",
  },
  {
    id: "peach",
    name: "살구",
    bg: "#F5C7A6",
    ink: "#47210F",
    badge: "#A93F18",
    onBadge: "#FFFFFF",
  },
  {
    id: "sage",
    name: "세이지",
    bg: "#CBD6B8",
    ink: "#22301F",
    badge: "#22301F",
    onBadge: "#FFFFFF",
  },
  { id: "ink", name: "먹색", bg: "#1F1B18", ink: "#F6EBDD", badge: "#F1C24F", onBadge: "#1F1B18" },
] as const;
export type PosterToneId = (typeof POSTER_TONES)[number]["id"];

/**
 * 쿠폰 (2026-11-22 사용자 "추천대로" — 밤샘 리서치 TOP 3 "쿠폰 열기: 스탬프 적립 카드 + 티켓형 할인권, 명함 90×50mm").
 * 실제 가게 쿠폰은 글과 도형만으로 되어 있어 그림 AI 를 쓰지 않는다: 화면이 그리고 글자는 적은 그대로 (글자 검사 필요 없음).
 * 좌표는 0.1mm 단위 (가로 900 × 세로 500). 바탕색 다섯 가지(POSTER_TONES), 포인트 색은 한 곳에만.
 */
export const COUPON_KINDS = [
  { id: "stamp", name: "스탬프 적립 카드" },
  { id: "ticket", name: "할인권" },
] as const;
export type CouponKind = (typeof COUPON_KINDS)[number]["id"];
export const STAMP_COUNTS = [8, 10, 12] as const;
export type StampCount = (typeof STAMP_COUNTS)[number];

export type CouponInput = {
  kind: CouponKind;
  shop: string;
  phone: string;
  tone: PosterToneId;
  /** 스탬프 카드 */
  stamps: StampCount;
  reward: string;
  /** 할인권: 금액 ("3000" → 3,000원, "20%" 그대로) · 대상 · 조건 */
  amount: string;
  target: string;
  condition: string;
  period: string;
};

/** 명함 90×50mm. 화면 작업 단위는 짧은 변 1080 (편집기 크기와 같은 방식), 다운로드는 600dpi (작은 글씨도 또렷하게) */
export const COUPON_SIZE: BannerSize = {
  id: "coupon",
  group: "print",
  label: "쿠폰 명함 90×50mm",
  mm: { w: 90, h: 50 },
  dpi: 600,
  width: 1944,
  height: 1080,
};

const W = 900;
const H = 500;
const M = 44;
const LH = 1.2;
type Tone = (typeof POSTER_TONES)[number];

/** 금액: 숫자만 적었으면 "3,000원", 그 밖(20%, 1+1)은 적은 그대로 */
export function couponAmount(raw: string): string {
  return formatPrice(raw.replace(/원$/, "").trim()) || raw.trim();
}

function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  weight: TextWeight,
  maxW: number,
  align: "left" | "center" = "left",
) {
  const t = s.trim();
  if (!t) return 0;
  const sz = fit(t, size, maxW, "gothic", weight);
  T(c, t, x, y, sz, fill, { w: maxW, align, fontWeight: weight, lineHeight: LH });
  return sz * LH;
}
type TextWeight = "500" | "700" | "800";

/** 스탬프 적립 카드: 위 가게 이름 → 가운데 도장 칸 두 줄 → 아래 보상·연락처·기간 */
function stamp(c: Ctx, tone: Tone, p: CouponInput) {
  const inner = W - M * 2;
  let y = M - 4;
  y += text(c, p.shop || "우리 가게", M, y, 40, tone.ink, "800", inner * 0.62);
  text(c, "스탬프 적립 카드", W - M - 220, M + 8, 18, rgba(tone.ink, 0.6), "700", 220);
  y += 22;

  const cols = p.stamps / 2;
  const gap = 18;
  const bottom = 112;
  const d = Math.min((inner - gap * (cols - 1)) / cols, (H - y - bottom - gap) / 2);
  const gridW = cols * d + (cols - 1) * gap;
  const x0 = (W - gridW) / 2;
  for (let i = 0; i < p.stamps; i++) {
    const cx = x0 + (i % cols) * (d + gap) + d / 2;
    const cy = y + Math.floor(i / cols) * (d + gap) + d / 2;
    const last = i === p.stamps - 1;
    E(c, cx, cy, d / 2, last ? tone.badge : "transparent", {
      id: `stamp-${i}`,
      stroke: last ? undefined : rgba(tone.ink, 0.35),
      strokeWidth: last ? undefined : 2.2,
      locked: true,
    });
    const label = last ? "선물" : String(i + 1);
    const size = last ? d * 0.26 : d * 0.22;
    T(c, label, cx - d / 2, cy - (size * LH) / 2, size, last ? tone.onBadge : rgba(tone.ink, 0.3), {
      w: d,
      align: "center",
      fontWeight: last ? "800" : "500",
      lineHeight: LH,
    });
  }

  const by = H - bottom + 22;
  const reward = p.reward.trim() ? `${p.stamps}개 모으면 ${p.reward.trim()}` : "";
  text(c, reward, M, by, 24, tone.ink, "700", inner);
  const foot = [p.phone.trim(), p.period.trim()].filter(Boolean).join("  ·  ");
  text(c, foot, M, by + 38, 17, rgba(tone.ink, 0.7), "500", inner);
}

/** 할인권: 왼쪽 큰 금액 · 대상 · 조건 · 기간 | 점선 | 오른쪽 가게 이름 */
function ticket(c: Ctx, tone: Tone, p: CouponInput) {
  const cut = W * 0.7;
  const left = cut - M - 28;
  let y = 70;
  y += text(c, p.target, M, y, 24, rgba(tone.ink, 0.75), "700", left) + 6;
  const amount = couponAmount(p.amount) || "할인";
  const big = fit(amount, 150, left * 0.98, "gothic", "800");
  T(c, amount, M, y, big, tone.ink, { w: left, fontWeight: "800", lineHeight: 1.05 });
  y += big * 1.05 + 10;
  if (couponAmount(p.amount)) y += text(c, "할인", M, y, 30, tone.badge, "800", left) + 10;
  const rest = [p.condition.trim(), p.period.trim()].filter(Boolean);
  for (const r of rest) y += text(c, r, M, y, 20, rgba(tone.ink, 0.75), "500", left) + 4;

  // 자르는 선 (점선) + 위아래 반원 홈
  for (let yy = 26; yy < H - 26; yy += 22)
    R(c, cut - 1.5, yy, 3, 11, rgba(tone.ink, 0.35), { locked: true });
  E(c, cut, 0, 22, "#ffffff", { locked: true });
  E(c, cut, H, 22, "#ffffff", { locked: true });

  const sw = W - cut - M;
  const shop = p.shop || "우리 가게";
  const sz = Math.min(34, fit(shop, 34, sw, "gothic", "800"));
  const block = sz * LH + 12 + 20 * LH + (p.phone.trim() ? 10 + 17 * LH : 0);
  let sy = (H - block) / 2;
  T(c, shop, cut + 22, sy, sz, tone.ink, {
    w: sw,
    align: "center",
    fontWeight: "800",
    lineHeight: LH,
  });
  sy += sz * LH + 12;
  T(c, "쿠폰", cut + 22, sy, 20, tone.badge, {
    w: sw,
    align: "center",
    fontWeight: "800",
    lineHeight: LH,
    letterSpacing: 4,
  });
  sy += 20 * LH + 10;
  if (p.phone.trim()) text(c, p.phone, cut + 22, sy, 17, rgba(tone.ink, 0.7), "500", sw, "center");
}

export function composeCoupon(p: CouponInput, size: BannerSize = COUPON_SIZE): SetItem {
  const tone = POSTER_TONES.find((t) => t.id === p.tone) ?? POSTER_TONES[0];
  const c: Ctx = { k: size.width / W, L: [], n: 0 };
  (p.kind === "stamp" ? stamp : ticket)(c, tone, { ...p, shop: p.shop.trim() });
  const bg: Layer = {
    id: "bg",
    kind: "rect",
    x: 0,
    y: 0,
    width: size.width,
    height: size.height,
    fill: tone.bg,
    locked: true,
    stretch: true,
  };
  return { size, background: tone.bg, layers: [bg, ...c.L] };
}

/** 같은 쿠폰인지 (다운로드 크레딧을 한 번만 쓰려고) */
export function couponKey(p: CouponInput): string {
  return JSON.stringify(p);
}
