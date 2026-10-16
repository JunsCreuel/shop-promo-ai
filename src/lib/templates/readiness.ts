/**
 * 공개할 준비가 되었는지 (순수 함수). 미리보기·공개 화면과 공개 API 가 같이 쓴다.
 * - blockers: 이게 남아 있으면 공개할 수 없음 (서버도 같은 규칙으로 막음)
 * - warnings: 공개는 되지만 알려 드리면 좋은 것
 */
import type { Shop } from "@/lib/types";
import type { PublicCopy } from "./publicCopy";
import type { LandingView } from "./view";

export interface ReadinessItem {
  id: string;
  message: string;
  /** 고치러 갈 곳 */
  href: string;
  hrefLabel: string;
}

export interface Readiness {
  blockers: ReadinessItem[];
  warnings: ReadinessItem[];
}

export const SHOP_EDIT_HREF = "/dashboard/shop";
export const DESIGN_HREF = "/dashboard/design";
export const BILLING_HREF = "/dashboard/billing";

/** 편집 화면에서 그 칸으로 바로 가는 주소 */
export function slotAnchorHref(slotId: string): string {
  return `${DESIGN_HREF}#slot-${encodeURIComponent(slotId)}`;
}

export function publishReadiness(input: {
  shop: Pick<Shop, "name" | "slug" | "photos" | "menus">;
  subscriptionUsable: boolean;
  publicCopy: Pick<PublicCopy, "blockers" | "texts">;
  view: Pick<LandingView, "cta">;
}): Readiness {
  const { shop, publicCopy, view } = input;
  const blockers: ReadinessItem[] = [];
  const warnings: ReadinessItem[] = [];

  if (!input.subscriptionUsable) {
    blockers.push({
      id: "subscription",
      message: "요금제 결제가 끝나야 손님에게 페이지가 보여요.",
      href: BILLING_HREF,
      hrefLabel: "요금제·결제 보기",
    });
  }
  if (!shop.name.trim()) {
    blockers.push({ id: "name", message: "가게 이름을 입력해 주세요.", href: SHOP_EDIT_HREF, hrefLabel: "가게 정보 입력하기" });
  }
  if (!shop.slug) {
    blockers.push({ id: "slug", message: "가게 주소를 먼저 정해 주세요.", href: "#slug", hrefLabel: "주소 정하기" });
  }
  for (const b of publicCopy.blockers) {
    blockers.push({
      id: `slot:${b.slotId}`,
      message: `'${b.label}' 칸이 "(확인 필요)"로 남아 있어요. 가게 정보를 채운 뒤 다시 만들거나 직접 고쳐 주세요.`,
      href: slotAnchorHref(b.slotId),
      hrefLabel: "문구 고치기",
    });
  }

  if (!publicCopy.texts["hero.headline"]) {
    warnings.push({
      id: "headline",
      message: "첫 화면 큰 제목을 아직 고르지 않아서 가게 이름이 대신 보여요.",
      href: slotAnchorHref("hero.headline"),
      hrefLabel: "제목 고르기",
    });
  }
  if (!view.cta) {
    warnings.push({
      id: "cta",
      message: "예약 버튼이 없어요. 예약 링크나 전화번호를 넣으면 손님이 바로 예약할 수 있어요.",
      href: SHOP_EDIT_HREF,
      hrefLabel: "예약 경로 넣기",
    });
  }
  if (shop.menus.length === 0) {
    warnings.push({ id: "menus", message: "메뉴와 가격이 아직 없어요.", href: SHOP_EDIT_HREF, hrefLabel: "메뉴 넣기" });
  }
  if (shop.photos.length === 0) {
    warnings.push({
      id: "photos",
      message: "가게 사진이 없어요. 실제 매장 사진이 있으면 손님이 더 믿고 찾아와요.",
      href: SHOP_EDIT_HREF,
      hrefLabel: "사진 올리기",
    });
  }
  return { blockers, warnings };
}
