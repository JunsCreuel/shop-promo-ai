import { describe, expect, it } from "vitest";
import { shopEventSchema } from "@/lib/types";
import { bannerKey, p9IssueKey } from "./contentKeys";
import { clearStaleConditionsShort, sortByOrder, stripProtectedShopKeys } from "./shopRules";

const event = (id: string, conditions: string) =>
  shopEventSchema.parse({
    id,
    title: "이벤트",
    conditions,
    conditionsShort: { square: "줄인 조건" },
  });

describe("clearStaleConditionsShort", () => {
  it("조건이 바뀐 이벤트만 conditionsShort 를 지운다", () => {
    const before = [event("e1", "1인 1회"), event("e2", "신규 손님")];
    const after = [event("e1", "1인 2회"), event("e2", "신규 손님")];
    const result = clearStaleConditionsShort(before, after);
    expect(result[0].conditionsShort).toEqual({});
    expect(result[1].conditionsShort).toEqual({ square: "줄인 조건" });
  });
  it("새로 생긴 이벤트는 그대로 둔다", () => {
    const result = clearStaleConditionsShort([], [event("e9", "x")]);
    expect(result[0].conditionsShort).toEqual({ square: "줄인 조건" });
  });
});

describe("sortByOrder", () => {
  it("order 순서, 같으면 원래 순서", () => {
    const items = [
      { id: "a", order: 2 },
      { id: "b", order: 1 },
      { id: "c", order: 1 },
    ];
    expect(sortByOrder(items).map((i) => i.id)).toEqual(["b", "c", "a"]);
  });
});

describe("bannerKey / p9IssueKey", () => {
  it("배너 키는 종류__대상", () => {
    expect(bannerKey("event", "e1")).toBe("event__e1");
    expect(bannerKey("menuBoard")).toBe("menuBoard__menuBoard");
  });
  it("이슈 키", () => {
    expect(p9IssueKey("hero.headline", "최고")).toBe("hero.headline::최고");
  });
});

describe("stripProtectedShopKeys", () => {
  it("요금제·주인·주소·시각은 빼고 나머지는 그대로 둔다", () => {
    const { safePatch, dropped } = stripProtectedShopKeys({
      name: "새 이름",
      plan: "premium",
      ownerUid: "someone-else",
      slug: "x",
      id: "other",
      createdAt: "2020-01-01T00:00:00.000Z",
      updatedAt: "2020-01-01T00:00:00.000Z",
    });
    expect(safePatch).toEqual({ name: "새 이름" });
    expect(dropped.sort()).toEqual(["createdAt", "id", "ownerUid", "plan", "slug", "updatedAt"]);
  });
  it("뺄 것이 없으면 그대로", () => {
    expect(stripProtectedShopKeys({ status: "published" })).toEqual({
      safePatch: { status: "published" },
      dropped: [],
    });
  });
});
