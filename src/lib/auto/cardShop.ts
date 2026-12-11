import type { ShopProfile } from "@/lib/profile/types";

/**
 * 카드뉴스 가게 정보 빈 칸 채우기 (P-006 2026-11-25 서비스기획팀: 사장님 글에 가게 이름·연락처가 없으면 마지막 장이 비었다).
 * 마이페이지 가게 정보(shopProfiles)로 빈 이름·전화·주소만 채운다. 사장님이 글에 적은 값은 그대로.
 */
export function fillShopFromProfile<T extends { name: string; phone: string; address: string }>(
  shop: T,
  profile: ShopProfile | null,
): T {
  if (!profile) return shop;
  return {
    ...shop,
    name: shop.name.trim() || profile.name.trim(),
    phone: shop.phone.trim() || profile.phone.trim(),
    address: shop.address.trim() || profile.address.trim(),
  };
}
