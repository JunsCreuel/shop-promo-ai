import { describe, expect, it } from "vitest";
import { shopSteps } from "./shopSteps";

describe("가게 완성도", () => {
  it("빈 가게는 다섯 줄 모두 남음, 사진이 첫 줄", () => {
    const s = shopSteps({ menu: "", phone: "", colors: "" }, []);
    expect(s.map((x) => x.id)).toEqual(["photo", "logo", "menu", "phone", "colors"]);
    expect(s.every((x) => !x.done)).toBe(true);
  });
  it("채운 칸 · 올린 그림은 저절로 완료", () => {
    const s = shopSteps({ menu: "라떼 5,000원", phone: " ", colors: "주황" }, [{ kind: "logo" }]);
    expect(s.filter((x) => x.done).map((x) => x.id)).toEqual(["logo", "menu", "colors"]);
  });
});
