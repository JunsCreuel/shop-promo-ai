import { describe, expect, it } from "vitest";
import { shopSchema } from "@/lib/types";
import { buildChecklist } from "./checklist";

describe("buildChecklist", () => {
  it("가게가 없으면 모두 미완료", () => {
    expect(buildChecklist(null, null).every((c) => !c.done)).toBe(true);
  });
  it("입력한 만큼 완료로 표시", () => {
    const shop = shopSchema.parse({
      id: "s1",
      ownerUid: "u1",
      name: "예시",
      phone: "010",
      region: { neighborhood: "성수동" },
      menus: [{ id: "m1", name: "관리" }],
      templateId: "basic",
      createdAt: "t",
      updatedAt: "t",
    });
    const done = Object.fromEntries(buildChecklist(shop, null).map((c) => [c.id, c.done]));
    expect(done).toEqual({ basic: true, menus: true, photos: false, template: true, copy: false, publish: false });
  });
});
