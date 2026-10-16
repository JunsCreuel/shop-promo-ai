import type { Shop } from "@/lib/types";
import type { ContentShop } from "./types";

/**
 * 가게 문서 → 글 화면에 보내도 되는 값만 (서버에서 부른다).
 * 가게 페이지에 공개되는 값만 넣는다. 메모·주인 uid·담당 매니저·구독·가격·주소는 넣지 않는다.
 */
export function toContentShop(shop: Shop): ContentShop {
  const hasSpaceInfo =
    shop.intro.trim().length > 0 || shop.strengths.some((s) => s.trim().length > 0) || shop.photos.some((p) => p.note.trim().length > 0);

  return {
    id: shop.id,
    name: shop.name,
    category: shop.category,
    region: { ...shop.region, searchNames: [...shop.region.searchNames] },
    booking: { channel: shop.booking.channel, url: shop.booking.url, phone: shop.booking.phone },
    phone: shop.phone,
    hasSpaceInfo,
    menus: [...shop.menus]
      .sort((a, b) => a.order - b.order)
      .map((m) => ({ id: m.id, name: m.name, hasDescription: m.description.trim().length > 0, isSignature: m.isSignature })),
    events: shop.events.map((e) => ({
      id: e.id,
      title: e.title,
      benefitText: e.benefitText,
      conditions: e.conditions,
      target: e.target,
      startDate: e.startDate,
      endDate: e.endDate,
      active: e.active,
      benefitType: e.benefitType,
    })),
    photos: [...shop.photos]
      .sort((a, b) => a.order - b.order)
      .filter((p) => p.url.startsWith("https://") || p.url.startsWith("http://127.0.0.1") || p.url.startsWith("http://localhost"))
      .map((p) => ({ id: p.id, url: p.url, note: p.note, kind: p.kind })),
  };
}
