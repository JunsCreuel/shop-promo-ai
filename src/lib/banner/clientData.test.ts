import { describe, expect, it } from "vitest";
import { clientBannerKey, safeImageUrl, toWorkspaceData } from "./clientData";
import { makeEntry, makeShop } from "./testing/fixtures";

describe("배너 화면에 넘기는 값", () => {
  const shop = makeShop({ photos: [...makeShop().photos, { ...makeShop().photos[0], id: "p2", url: "javascript:alert(1)" }] });
  const data = toWorkspaceData(shop, { banners: { event__e1: makeEntry("event", "e1", { square: { title: "첫 방문" } }) }, updatedAt: "x" }, "2026-10-16");

  it("메모·주인 uid·주소·요금제 같은 값은 화면으로 나가지 않는다", () => {
    const json = JSON.stringify(data);
    expect(json).not.toContain("비밀 메모");
    expect(json).not.toContain("u1");
    expect(json).not.toContain("비밀 주소");
    expect(json).not.toContain("ownerUid");
    expect(json).not.toContain("plan");
  });

  it("이벤트·메뉴는 표시 형식으로", () => {
    expect(data.events[0]).toMatchObject({ id: "e1", period: "10월 1일(목) ~ 11월 30일(월)", conditionsLength: 23, ended: false });
    expect(data.menus[1]).toMatchObject({ name: "각질 정돈 관리", price: "60,000원", duration: "1시간 30분" });
  });

  it("사진 주소는 https(또는 에뮬레이터)만", () => {
    expect(data.photos.map((p) => p.id)).toEqual(["p1"]);
    expect(safeImageUrl("http://127.0.0.1:9199/v0/b/x/o/y")).toContain("127.0.0.1");
    expect(safeImageUrl("http://evil.example/x.png")).toBe("");
  });

  it("저장된 배너", () => {
    expect(data.entries[0]).toMatchObject({ key: "event__e1", bannerType: "event", targetId: "e1" });
    expect(data.entries[0].sizes.square?.title?.text).toBe("첫 방문");
  });

  it("배너 키는 db 규칙과 같다", () => {
    expect(clientBannerKey("event", "e1")).toBe("event__e1");
    expect(clientBannerKey("menuBoard")).toBe("menuBoard__menuBoard");
    expect(clientBannerKey("notice", "n_1")).toBe("notice__n_1");
  });
});
