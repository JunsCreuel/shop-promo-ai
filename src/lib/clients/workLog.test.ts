import { describe, expect, it } from "vitest";
import { cleanWork, hoursText, workSummary, WORK_KINDS } from "./workLog";

describe("가게별 일한 시간", () => {
  it("모르는 칸 · 이상한 값은 버린다", () => {
    const w = cleanWork("2026-12", {
      counts: { answer: 3, draw: -1, hack: 9, plan: "2" },
      manual: [
        { what: "전화 상담", minutes: 20 },
        { what: "", minutes: 5 },
        { what: "방문", minutes: 9999 },
      ],
    });
    expect(w.counts).toEqual({ answer: 3 });
    expect(w.manual.map((m) => [m.what, m.minutes])).toEqual([
      ["전화 상담", 20],
      ["방문", 600],
    ]);
  });
  it("사람 · PROMO 시간과 PROMO 비율", () => {
    const s = workSummary(
      cleanWork("2026-12", {
        counts: { answer: 2, draw: 1, send: 1 },
        manual: [{ what: "전화", minutes: 7 }],
      }),
    );
    const promo = 2 * WORK_KINDS.answer.minutes + WORK_KINDS.draw.minutes;
    const staff = WORK_KINDS.send.minutes + 7;
    expect(s.promo).toBe(promo);
    expect(s.staff).toBe(staff);
    expect(s.ratio).toBe(Math.round((promo / (promo + staff)) * 100));
    expect(s.lines.at(-1)).toEqual({ label: "전화", who: "staff", count: 1, minutes: 7 });
  });
  it("기록이 없으면 비율 0", () => {
    expect(workSummary(cleanWork("2026-12", null)).ratio).toBe(0);
  });
  it("시간 글", () => {
    expect(hoursText(45)).toBe("45분");
    expect(hoursText(120)).toBe("2시간");
    expect(hoursText(95)).toBe("1시간 35분");
  });
});
