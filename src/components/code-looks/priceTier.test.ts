import { describe, expect, it } from "vitest";
import type { BannerSize, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import { composePriceTier, TIER_MAX_CARDS } from "./priceTier";
import type { CodeItem, CodeLookInput } from "./types";

const online = (id: string, width: number, height: number): BannerSize => ({ id, group: "online", label: id, mm: null, dpi: 0, width, height });
const SIZES = [online("p34", 1536, 2048), online("sns45", 1080, 1350), online("story", 1080, 1920), online("sns", 1080, 1080), online("web", 1920, 1080)];

const ITEMS: CodeItem[] = [
  { name: "수분 진정 관리", price: "49,000원", was: "80,000원" },
  { name: "아쿠아필 재생 관리", price: "69,000원", was: "120,000원" },
  { name: "프리미엄 리프팅 모델링 관리", price: "99,000원", was: "160,000원" },
  { name: "각질 케어", price: "29,000원", was: "45,000원" },
  { name: "데콜테 관리", price: "39,000원", was: "55,000원" },
];

const base: CodeLookInput = {
  shop: "결 스킨랩",
  label: "첫 방문 이벤트",
  headline: "첫 방문이라면\n이 가격에",
  lines: ["1인 1회, 첫 방문 고객만", "관리 전 피부 상담 포함", "예약 후 방문해 주세요"],
  items: ITEMS.slice(0, 3),
  period: "12월 1일 ~ 12월 31일",
  phone: "02-123-4567",
  address: "서울 마포구 연남로 12, 2층",
  palette: { bg: "#F4EBDD", panel: "#FFFFFF", ink: "#2B2118", sub: "#8A7F74", accent: "#C4501A", onAccent: "#FFFFFF" },
};

/** 사례: 메뉴 수 0·1·2·3·5 × (정가 있음/없음) × (줄·기간·전화 있음/없음) */
const CASES: { name: string; p: CodeLookInput }[] = [];
for (const count of [0, 1, 2, 3, 5])
  for (const withWas of [true, false])
    for (const full of [true, false]) {
      const items = ITEMS.slice(0, count).map((it) => (withWas ? it : { name: it.name, price: it.price }));
      const p: CodeLookInput = full ? { ...base, items } : { ...base, items, lines: [], period: "", phone: "", address: "" };
      CASES.push({ name: `메뉴 ${count}개 · 정가 ${withWas ? "있음" : "없음"} · ${full ? "줄·기간·전화 있음" : "줄·기간·전화 없음"}`, p });
    }

const texts = (L: Layer[]) => L.filter((l): l is TextLayer => l.kind === "text");
const cards = (L: Layer[]) => L.filter((l): l is ShapeLayer => l.kind === "rect" && l.id.startsWith("tier-card-"));
const boxOf = (l: TextLayer) => ({ x: l.x, y: l.y, w: l.width, h: l.fontSize * (l.lineHeight ?? 1.2) * l.text.split("\n").length });
const squash = (s: string) => s.replace(/\s+/g, "");
/** 모든 글에서 s 가 몇 번 나오는지 (줄바꿈·띄어쓰기는 빼고 셈) */
function countIn(L: TextLayer[], s: string): number {
  const needle = squash(s);
  return L.reduce((a, l) => a + squash(l.text).split(needle).length - 1, 0);
}
const inputText = (p: CodeLookInput) => [p.shop, p.label, p.headline, ...p.lines, p.period, p.phone, p.address, ...p.items.flatMap((it) => [it.name, it.price, it.was ?? ""])].join(" ");

describe("가격 티어 카드", () => {
  for (const size of SIZES)
    for (const { name, p } of CASES) {
      describe(`${size.width}×${size.height} · ${name}`, () => {
        const { layers } = composePriceTier(p, size);
        const L = texts(layers);
        const drawn = p.items.slice(0, TIER_MAX_CARDS);

        it("글이 모두 그림 안에 있다", () => {
          for (const t of L) {
            const b = boxOf(t);
            expect(b.x, t.text).toBeGreaterThanOrEqual(0);
            expect(b.y, t.text).toBeGreaterThanOrEqual(0);
            expect(b.x + b.w, t.text).toBeLessThanOrEqual(size.width);
            expect(b.y + b.h, t.text).toBeLessThanOrEqual(size.height);
          }
        });

        it("글끼리 겹치지 않는다 (맞닿는 것은 괜찮음)", () => {
          const bs = L.map(boxOf);
          for (let i = 0; i < bs.length; i++)
            for (let j = i + 1; j < bs.length; j++) {
              const a = bs[i], b = bs[j];
              const hit = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
              expect(hit, `${L[i].text} / ${L[j].text}`).toBe(false);
            }
        });

        it("가게 이름은 한 번, 제목·메뉴·가격·기간은 한 번씩, 비운 칸은 글이 없다", () => {
          expect(countIn(L, p.shop)).toBe(1);
          expect(countIn(L, p.label)).toBe(1);
          for (const line of p.headline.split("\n")) expect(countIn(L, line), line).toBe(1);
          for (const it of drawn) {
            expect(countIn(L, it.name), it.name).toBe(1);
            expect(countIn(L, it.price), it.price).toBe(1);
            expect(countIn(L, it.was ?? "-없음-"), it.was).toBe(it.was ? 1 : 0);
          }
          for (const it of p.items.slice(TIER_MAX_CARDS)) expect(countIn(L, it.name), it.name).toBe(0);
          expect(countIn(L, "12월 1일 ~ 12월 31일")).toBe(p.period ? 1 : 0);
          expect(countIn(L, "02-123-4567")).toBe(p.phone ? 1 : 0);
          expect(L.every((t) => t.text.trim().length > 0)).toBe(true);
        });

        it("입력에 없는 숫자를 지어내지 않는다", () => {
          const src = inputText(p);
          for (const t of L) for (const d of t.text.match(/\d+/g) ?? []) expect(src.includes(d), `${t.text} 의 ${d}`).toBe(true);
        });

        it("카드는 3장까지, 2·3장이면 강조 테두리는 한 장만, 카드 색은 모두 같다", () => {
          const cs = cards(layers);
          expect(cs).toHaveLength(Math.min(p.items.length, 3));
          const accent = cs.filter((r) => r.stroke === p.palette.accent);
          expect(accent).toHaveLength(cs.length >= 2 ? 1 : 0);
          if (cs.length === 3) expect(accent[0].id).toBe("tier-card-1");
          expect(new Set(cs.map((r) => r.fill))).toEqual(new Set(cs.length ? [p.palette.panel] : []));
          for (const r of cs) {
            expect(r.x).toBeGreaterThanOrEqual(0);
            expect(r.y).toBeGreaterThanOrEqual(0);
            expect(r.x + r.width).toBeLessThanOrEqual(size.width);
            expect(r.y + r.height).toBeLessThanOrEqual(size.height);
          }
        });

        it("정가는 줄을 긋고 판매가보다 작다", () => {
          for (const it of drawn) {
            const price = L.find((t) => t.text === it.price)!;
            expect(price.fill).toBe(p.palette.accent);
            if (!it.was) continue;
            const was = L.find((t) => t.text === it.was)!;
            expect(was.decoration).toBe("line-through");
            expect(was.fontSize).toBeLessThan(price.fontSize * 0.7);
          }
        });
      });
    }

  it("가로(16:9)는 제목이 왼쪽, 카드가 오른쪽", () => {
    const size = SIZES[4];
    const { layers } = composePriceTier(base, size);
    const head = texts(layers).find((t) => t.text.includes("이 가격에"))!;
    for (const r of cards(layers)) expect(r.x).toBeGreaterThanOrEqual(head.x + head.width);
  });

  it("줄이 없으면 카드가 더 커진다 (빈 구멍 대신)", () => {
    const size = SIZES[1];
    const h = (p: CodeLookInput) => cards(composePriceTier(p, size).layers)[0].height;
    expect(h({ ...base, lines: [] })).toBeGreaterThan(h(base));
  });
});
