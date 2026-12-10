import { describe, expect, it } from "vitest";
import { shopProgress, shopSteps } from "./shopSteps";

describe("가게 완성도", () => {
  it("등록 칸은 완료로 세고, 나머지 다섯 줄은 남음 — 사진이 첫 할 일", () => {
    const s = shopSteps({ menu: "", phone: "", colors: "" }, []);
    expect(s.map((x) => x.id)).toEqual(["basic", "photo", "logo", "menu", "phone", "colors"]);
    expect(s.filter((x) => x.done).map((x) => x.id)).toEqual(["basic"]);
    expect(shopProgress(s)).toEqual({ done: 3, total: 8 });
  });
  it("채운 칸 · 올린 그림은 저절로 완료", () => {
    const s = shopSteps({ menu: "라떼 5,000원", phone: " ", colors: "주황" }, [{ kind: "logo" }]);
    expect(s.filter((x) => x.done).map((x) => x.id)).toEqual(["basic", "logo", "menu", "colors"]);
    expect(shopProgress(s)).toEqual({ done: 6, total: 8 });
  });
});
