import { describe, expect, it } from "vitest";
import { fillShopFromProfile } from "./cardShop";

/**
 * P-006 (2026-11-25 서비스기획팀): 사장님 글에 가게 이름·연락처가 없으면 카드뉴스 마지막 장에 가게 이름·연락처가 비었다
 * → 마이페이지 가게 정보(shopProfiles)가 있으면 빈 칸만 채운다. 사장님이 글에 적은 값은 그대로.
 */
const empty = {
  name: "",
  category: "",
  phone: "",
  address: "",
  benefit: "",
  period: "",
  menus: [],
};

describe("카드뉴스 가게 정보 빈 칸 채우기", () => {
  it("빈 이름·전화·주소를 가게 정보로", () => {
    expect(
      fillShopFromProfile(empty, {
        name: "온기 국밥집",
        phone: "051-123-4567",
        address: "부산 해운대구",
      }),
    ).toMatchObject({ name: "온기 국밥집", phone: "051-123-4567", address: "부산 해운대구" });
  });
  it("글에 적힌 값은 바꾸지 않는다", () => {
    const shop = { ...empty, name: "글에 적은 이름", phone: "010-0000-0000" };
    expect(
      fillShopFromProfile(shop, { name: "프로필 이름", phone: "051-1", address: "주소" }),
    ).toMatchObject({ name: "글에 적은 이름", phone: "010-0000-0000", address: "주소" });
  });
  it("가게 정보가 없으면 그대로", () => {
    expect(fillShopFromProfile(empty, null)).toEqual(empty);
  });
});
