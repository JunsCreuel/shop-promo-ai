import type { LandingContent, Shop } from "@/lib/types";

/**
 * 대시보드 홈의 "다음 할 일" 목록 (순수 함수).
 * mvp-spec "라이트·스탠다드 사장님의 첫 사용 순서"를 따른다.
 */
export interface ChecklistItem {
  id: "basic" | "menus" | "photos" | "template" | "copy" | "publish";
  label: string;
  description: string;
  href: string;
  done: boolean;
}

export function buildChecklist(shop: Shop | null, landing: LandingContent | null): ChecklistItem[] {
  const hasBasic = Boolean(shop && shop.name && (shop.region.neighborhood || shop.address) && (shop.phone || shop.booking.channel !== "none"));
  return [
    {
      id: "basic",
      label: "가게 기본 정보 입력",
      description: "가게 이름, 동네, 연락처나 예약 경로를 넣어 주세요.",
      href: "/dashboard/shop",
      done: hasBasic,
    },
    {
      id: "menus",
      label: "메뉴·가격 입력",
      description: "가격을 한 번 넣으면 페이지와 배너에 같이 반영돼요.",
      href: "/dashboard/shop",
      done: Boolean(shop && shop.menus.length > 0),
    },
    {
      id: "photos",
      label: "가게 사진 올리기",
      description: "실제 매장 사진이 있으면 손님이 더 믿고 찾아와요.",
      href: "/dashboard/shop",
      done: Boolean(shop && shop.photos.length > 0),
    },
    {
      id: "template",
      label: "템플릿 고르기",
      description: "가게 분위기에 맞는 페이지 디자인을 골라 주세요.",
      href: "/dashboard/design",
      done: Boolean(shop?.templateId),
    },
    {
      id: "copy",
      label: "AI 문구 만들기",
      description: "AI 가 만든 문구 중에서 마음에 드는 것을 고르거나 직접 고쳐요.",
      href: "/dashboard/design",
      done: Boolean(landing && Object.keys(landing.slots).length > 0),
    },
    {
      id: "publish",
      label: "미리보기 후 공개",
      description: "공개하면 가게 주소가 생겨요. 인스타그램·플레이스에 연결해 보세요.",
      href: "/dashboard/publish",
      done: shop?.status === "published",
    },
  ];
}
