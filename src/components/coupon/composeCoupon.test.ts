import { describe, expect, it } from "vitest";
import type { Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import { STAMP_COUNTS, composeCoupon, type CouponInput } from "./composeCoupon";

const base: CouponInput = {
  kind: "stamp",
  shop: "모퉁이 커피",
  phone: "02-123-4567",
  tone: "cream",
  stamps: 10,
  reward: "아메리카노 1잔",
  amount: "",
  target: "",
  condition: "",
  period: "2027년 6월 30일까지",
};
const ticket: CouponInput = {
  ...base,
  kind: "ticket",
  amount: "3000",
  target: "첫 방문 고객",
  condition: "1만원 이상 주문 시",
};

const texts = (L: Layer[]) => L.filter((l): l is TextLayer => l.kind === "text");
const stampCells = (L: Layer[]) =>
  L.filter((l): l is ShapeLayer => l.kind === "ellipse" && Boolean(l.id.startsWith("stamp-")));
const boxOf = (l: TextLayer) => ({
  x: l.x,
  y: l.y,
  w: l.width,
  h: l.text.split("\n").length * l.fontSize * (l.lineHeight ?? 1.25),
});

describe("쿠폰 배치 (명함 90×50mm)", () => {
  it("크기는 명함 비율 9:5", () => {
    const { size } = composeCoupon(base);
    expect(size.width / size.height).toBeCloseTo(9 / 5, 2);
    expect(size.mm).toEqual({ w: 90, h: 50 });
  });

  for (const n of STAMP_COUNTS) {
    it(`스탬프 ${n}칸: 칸 ${n}개, 마지막 칸만 채움, 모두 판 안`, () => {
      const { size, layers } = composeCoupon({ ...base, stamps: n });
      const cells = stampCells(layers);
      expect(cells).toHaveLength(n);
      const filled = cells.filter((c) => c.fill !== "transparent");
      expect(filled.map((c) => c.id)).toEqual([`stamp-${n - 1}`]);
      for (const c of cells) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x + c.width).toBeLessThanOrEqual(size.width);
        expect(c.y + c.height).toBeLessThanOrEqual(size.height);
      }
      // 같은 줄의 칸은 같은 크기·같은 간격
      expect(new Set(cells.map((c) => c.width)).size).toBe(1);
    });
  }

  it("스탬프 카드: 적은 보상·가게 이름·기간이 그대로 한 번씩", () => {
    const all = texts(composeCoupon(base).layers).map((t) => t.text.replace(/\n/g, " "));
    expect(all.filter((t) => t.includes("모퉁이 커피"))).toHaveLength(1);
    expect(all.some((t) => t.includes("10개") && t.includes("아메리카노 1잔"))).toBe(true);
    expect(all.some((t) => t.includes("2027년 6월 30일까지"))).toBe(true);
  });

  it("할인권: 금액은 쉼표·원을 붙여 크게, 대상·조건·기간은 적은 그대로", () => {
    const L = texts(composeCoupon(ticket).layers);
    const amount = L.find((t) => t.text === "3,000원");
    expect(amount).toBeDefined();
    expect(amount!.fontSize).toBe(Math.max(...L.map((t) => t.fontSize)));
    for (const s of ["첫 방문 고객", "1만원 이상 주문 시", "2027년 6월 30일까지", "모퉁이 커피"])
      expect(L.some((t) => t.text.includes(s))).toBe(true);
    expect(
      texts(composeCoupon({ ...ticket, amount: "20%" }).layers).some((t) => t.text === "20%"),
    ).toBe(true);
  });

  for (const c of [base, ticket]) {
    it(`${c.kind}: 글끼리 겹치지 않고 판 안에 있다`, () => {
      const { size, layers } = composeCoupon(c);
      const bs = texts(layers).map(boxOf);
      for (const b of bs) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(size.width + 1);
        expect(b.y + b.h).toBeLessThanOrEqual(size.height + 1);
      }
      for (let i = 0; i < bs.length; i++)
        for (let j = i + 1; j < bs.length; j++) {
          const a = bs[i],
            b = bs[j];
          const hit =
            a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
          expect(hit, `${texts(layers)[i].text} / ${texts(layers)[j].text}`).toBe(false);
        }
    });
  }

  it("비운 칸은 그리지 않는다 (지어내지 않음)", () => {
    const all = texts(
      composeCoupon({ ...ticket, phone: "", condition: "", target: "", period: "" }).layers,
    ).map((t) => t.text);
    expect(all.some((t) => t.includes("02-"))).toBe(false);
    expect(all.every((t) => t.trim().length > 0)).toBe(true);
  });
});
