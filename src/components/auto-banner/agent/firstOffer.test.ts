import { describe, expect, it } from "vitest";
import { formFor, situationById } from "../situations";
import { autoPlan, autoResult, prefillAnswers } from "./autoFill";
import { SEASONS, firstOffer, type PastOrder } from "./firstOffer";

const at = (d: string) => new Date(`${d}T09:00:00+09:00`);
const order = (p: Partial<PastOrder>): PastOrder => ({
  industry: "cafe",
  situation: "",
  menu: "",
  at: "2026-12-01T00:00:00.000Z",
  ...p,
});

describe("먼저 제안 (firstOffer)", () => {
  it("다가오는 날에 맞는 홍보 하나를 업종마다 권한다", () => {
    expect(firstOffer("cafe", [], at("2026-12-04"))?.ask).toBe(
      "크리스마스가 3주 남았어요. 케이크 예약 포스터 제작을 원하시나요?",
    );
    expect(firstOffer("food", [], at("2026-12-04"))?.ask).toBe(
      "올해가 27일 남았어요. 송년회 예약 포스터 제작을 원하시나요?",
    );
    expect(firstOffer("fitness", [], at("2026-12-04"))?.ask).toBe(
      "새해가 4주 남았어요. 회원권 할인 포스터 제작을 원하시나요?",
    );
  });

  it("업종을 모르면 마지막으로 만든 홍보물의 업종으로, 그것도 없거나 닫힌 업종이면 권하지 않는다", () => {
    expect(
      firstOffer(
        "",
        [
          order({ industry: "fitness" }),
          order({ industry: "food", at: "2026-11-01T00:00:00.000Z" }),
        ],
        at("2026-12-04"),
      )?.industry,
    ).toBe("fitness");
    expect(firstOffer("", [], at("2026-12-04"))).toBeNull();
    expect(firstOffer("academy", [], at("2026-12-04"))).toBeNull();
  });

  it("이미 만든 홍보는 다시 권하지 않는다", () => {
    expect(firstOffer("cafe", [order({ situation: "cafe-order" })], at("2026-12-04"))).toBeNull();
  });

  it("작년 이맘때 만든 홍보면 작년처럼 · 그때 메뉴 이름 (다른 때 만든 예약 홍보는 아님)", () => {
    const last = order({
      situation: "cafe-order",
      menu: "딸기 케이크",
      at: "2025-12-05T00:00:00.000Z",
    });
    expect(firstOffer("cafe", [last], at("2026-12-04"))).toMatchObject({
      ask: "크리스마스가 3주 남았어요. 작년처럼 케이크 예약 포스터 제작을 원하시나요?",
      menu: "딸기 케이크",
    });
    expect(
      firstOffer("cafe", [{ ...last, at: "2026-02-03T00:00:00.000Z" }], at("2026-12-04"))?.ask,
    ).not.toContain("작년처럼");
  });

  it("휴무 안내는 두 주 안에서만, 가까운 날이 없으면 권하지 않는다", () => {
    expect(firstOffer("food", [], at("2027-01-27"))?.what).toBe("설 연휴 휴무 안내");
    expect(firstOffer("food", [], at("2027-01-15"))).toBeNull();
  });

  it("표의 홍보는 모두 있는 홍보이고, 빈칸을 채우면 계절 말이 글에 남는다", () => {
    for (const s of SEASONS)
      for (const [industry, o] of Object.entries(s.offers)) {
        const x = situationById(o.situation);
        expect(x?.industry, o.situation).toBe(industry);
        const plan = autoPlan(
          x!.id,
          x!.label,
          x!.industry,
          formFor(x, x!.industry),
          o.what,
          o.line,
        );
        const fills = Object.fromEntries(
          plan.asks.map((a) => [a.id, a.placeholder.replace("예) ", "")]),
        );
        const r = autoResult(plan, {
          ...fills,
          ...(plan.asks.some((a) => a.id === "benefit") ? { benefit: "" } : {}),
          ...prefillAnswers(plan, { menuName: o.menu }),
        });
        expect(r.content).toBe(o.line.replace(/[[\]]/g, ""));
      }
  });
});
