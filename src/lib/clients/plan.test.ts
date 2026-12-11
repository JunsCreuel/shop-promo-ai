import { describe, expect, it } from "vitest";
import { cleanPlan, monthKey } from "./plan";

describe("plan", () => {
  it("month key in KST", () => {
    expect(monthKey(new Date("2026-11-30T15:30:00Z"))).toBe("2026-12");
    expect(monthKey(new Date("2026-12-09T03:00:00Z"))).toBe("2026-12");
  });
  it("keeps valid rows, drops bad ones, caps at 4", () => {
    const rows = [
      {
        when: "12월 15일",
        kind: "포스터",
        title: "딸기 라떼 출시",
        why: "출시일에 맞춰 매장 앞에 걸어요.",
      },
      { when: "12월", kind: "전단지", title: "모르는 종류", why: "" },
      { when: "", kind: "포스터", title: "날짜 없음", why: "" },
      { when: "12월 넷째 주", kind: "인스타 게시물", title: "AI 로 만든 카드", why: "" },
      ...Array.from({ length: 5 }, (_, i) => ({
        when: "12월",
        kind: "메뉴판",
        title: `메뉴 ${i}`,
        why: "",
      })),
    ];
    const out = cleanPlan(rows);
    expect(out.map((x) => x.title)).toEqual(["딸기 라떼 출시", "메뉴 0", "메뉴 1", "메뉴 2"]);
    expect(out[0]).toMatchObject({ id: "p0", status: "suggested" });
  });
});
