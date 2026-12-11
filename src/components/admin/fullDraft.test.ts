import { describe, expect, it } from "vitest";
import {
  DRAFT_LAYOUT_IDS,
  DRAFT_PALETTES,
  DRAFT_SIZES,
  draftMissing,
  draftTexts,
  layoutDraft,
  type DraftInput,
} from "./fullDraft";
import { FULL_PRESETS } from "./fullPresets";

/** 전체 렌더 시험의 밑그림: 글 목록(대조용)과 배치가 화면 안에 들어가는지 */
const base: DraftInput = {
  shop: "라온 베이커리",
  label: "매일 아침 8시",
  headline: "갓 구운\n소금빵",
  points: "프랑스산 버터\n하루 60개 한정",
  price: "3,500원",
  was: "4,200원",
};
// 글자 폭 어림 (Pretendard 기준: 한글 ≈ 크기의 0.95, 숫자 0.6, 쉼표·마침표·띄어쓰기 0.3)
// 밑그림 비율 전부 (2026-11-20 P-031 온라인 크기: 가로 16:9 · 세로 9:16 을 더함)
const ASPECTS = ["1:1", "4:5", "3:4", "16:9", "9:16"] as const;
const measure = (t: string, size: number) =>
  Array.from(t).reduce(
    (s, ch) => s + size * (/[0-9]/.test(ch) ? 0.6 : /[,.\s]/.test(ch) ? 0.3 : 0.95),
    0,
  );

describe("전체 렌더 밑그림", () => {
  it("대조할 글 목록은 밑그림에 그리는 글 전부, 빈 칸은 뺀다", () => {
    expect(draftTexts(base)).toEqual([
      "매일 아침 8시",
      "갓 구운",
      "소금빵",
      "프랑스산 버터",
      "하루 60개 한정",
      "4,200원",
      "3,500원",
      "라온 베이커리",
    ]);
    expect(draftTexts({ ...base, label: " ", was: "", points: "" })).toEqual([
      "갓 구운",
      "소금빵",
      "3,500원",
      "라온 베이커리",
    ]);
  });

  it("제목은 두 줄, 특징은 여섯 줄까지만 (시술 홍보, 나머지는 draftFrom 이 네 줄로)", () => {
    const t = draftTexts({
      ...base,
      headline: "하나\n둘\n셋",
      points: "가\n나\n다\n라\n마\n바\n사",
    });
    expect(t).not.toContain("셋");
    expect(t).toContain("바");
    expect(t).not.toContain("사");
  });

  it("가게 이름·큰 제목·가격이 없으면 알려 준다", () => {
    expect(draftMissing(base)).toEqual([]);
    expect(draftMissing({ ...base, shop: "", headline: "\n", price: " " })).toEqual([
      "가게 이름",
      "큰 제목",
      "가격",
    ]);
  });

  it.each(ASPECTS)("%s: 그린 글이 목록과 같고 모두 화면 안에 있다", (aspect) => {
    const long: DraftInput = {
      ...base,
      headline: "가을맞이 수분 충전 이벤트\n첫 방문 손님 한정",
      shop: "라온 에스테틱 해운대점",
      price: "150,000원",
      was: "190,000원",
    };
    for (const d of [base, long]) {
      const { width, height, ops } = layoutDraft(d, aspect, DRAFT_PALETTES.cream, measure);
      expect({ width, height }).toEqual(DRAFT_SIZES[aspect]);
      const texts = ops.flatMap((o) => (o.kind === "text" ? [o] : []));
      expect(texts.map((o) => o.text).sort()).toEqual(draftTexts(d).sort());
      for (const o of texts) {
        const w = measure(o.text, o.size);
        const left = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + w).toBeLessThanOrEqual(width);
        expect(o.y - o.size / 2).toBeGreaterThanOrEqual(0);
        expect(o.y + o.size / 2).toBeLessThanOrEqual(height);
      }
    }
  });

  it.each(ASPECTS)(
    "%s: 판매가는 띠보다 크고 위쪽이 띠 밖으로 튀어나온다 (띠 색 바깥 테두리), 정가·가게 이름은 띠 안",
    (aspect) => {
      const { height, ops } = layoutDraft(base, aspect, DRAFT_PALETTES.cream, measure);
      const band = ops.find((o) => o.kind === "rect" && o.y > 0 && o.y + o.h === height);
      expect(band && band.kind === "rect").toBe(true);
      if (!band || band.kind !== "rect") return;
      const text = (t: string) => ops.find((o) => o.kind === "text" && o.text === t);
      const price = text("3,500원");
      if (!price || price.kind !== "text") throw new Error("price");
      expect(price.size).toBeGreaterThan(band.h);
      // 숫자 위쪽(가운데 기준선 - 0.36 × 크기)은 띠 위, 아래쪽은 띠 안
      expect(price.y - price.size * 0.36).toBeLessThan(band.y);
      expect(price.y + price.size * 0.36).toBeLessThanOrEqual(height);
      expect(price.y + price.size * 0.36).toBeGreaterThan(band.y);
      expect(price.outline?.color).toBe(DRAFT_PALETTES.cream.band);
      for (const t of ["4,200원", "라온 베이커리"]) {
        const o = text(t);
        if (!o || o.kind !== "text") throw new Error(t);
        expect(o.y - o.size / 2).toBeGreaterThanOrEqual(band.y);
      }
    },
  );

  it.each(DRAFT_LAYOUT_IDS.flatMap((l) => ASPECTS.map((a) => [l, a] as const)))(
    "배치 %s · %s: 업종 예시 8개 모두 글이 화면 안, 띠 위 글은 띠와 튀어나온 가격에 겹치지 않음",
    (layout, aspect) => {
      for (const p of FULL_PRESETS) {
        const { width, height, ops } = layoutDraft(
          p.draft,
          aspect,
          DRAFT_PALETTES[p.palette],
          measure,
          layout,
        );
        const texts = ops.flatMap((o) => (o.kind === "text" ? [o] : []));
        expect(texts.map((o) => o.text).sort()).toEqual(draftTexts(p.draft).sort());
        const band = ops.find(
          (o) => o.kind === "rect" && o.y > 0 && o.y + o.h === height && o.w === width,
        )!;
        const price = texts.find((o) => o.text === p.draft.price.trim())!;
        const priceTop = price.y - price.size * 0.42;
        for (const o of texts) {
          const w = measure(o.text, o.size);
          const left = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
          expect(left).toBeGreaterThanOrEqual(0);
          expect(left + w).toBeLessThanOrEqual(width);
          expect(o.y - o.size / 2).toBeGreaterThanOrEqual(0);
          expect(o.y + o.size / 2).toBeLessThanOrEqual(height);
          const inBand = o.y >= band.y || o === price;
          if (!inBand) {
            // 띠 위 글은 띠에 닿지 않고, 오른쪽 아래 튀어나온 가격 칸과 겹치지 않는다
            expect(o.y + o.size / 2).toBeLessThanOrEqual(band.y);
            const priceLeft = price.x - measure(price.text, price.size);
            const overlapX = left < price.x && left + w > priceLeft;
            if (overlapX) expect(o.y + o.size / 2).toBeLessThanOrEqual(priceTop);
          }
        }
      }
    },
  );

  it("비율마다 밑그림 크기가 그 비율 (가로형은 가로가 길다)", () => {
    for (const a of ASPECTS) {
      const [w, h] = a.split(":").map(Number);
      const { width, height } = DRAFT_SIZES[a];
      expect(Math.abs(width / height - w / h), a).toBeLessThan(0.01);
    }
  });

  it("가로형도 글자 크기는 세로형과 같은 짧은 변 기준 (가로가 길다고 제목이 커져 넘치지 않게)", () => {
    const size = (a: (typeof ASPECTS)[number]) => {
      const o = layoutDraft(base, a, DRAFT_PALETTES.cream, measure).ops.find(
        (x) => x.kind === "text" && x.text === "소금빵",
      );
      return o && o.kind === "text" ? o.size : 0;
    };
    expect(size("16:9")).toBe(size("1:1"));
  });

  it("정가에만 가운데 줄을 긋는다", () => {
    const { ops } = layoutDraft(base, "1:1", DRAFT_PALETTES.cream, measure);
    const struck = ops.flatMap((o) => (o.kind === "text" && o.strike ? [o.text] : []));
    expect(struck).toEqual(["4,200원"]);
  });
});
