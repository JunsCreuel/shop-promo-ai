import type { InstagramTopic } from "@/lib/ai/types";
import type { ContentEvent, ContentMenu, ContentShop } from "./types";

/**
 * 인스타그램 게시물 주제와 "이 주제를 지금 쓸 수 있는지" (순수 함수).
 * engine-prompts.md P4 "언제 쓰나": 주제의 근거 데이터가 하나도 없으면 부르지 않고
 * "이 주제를 쓰려면 ~를 입력해 주세요"를 보여 준다.
 */

export interface TopicOption {
  id: InstagramTopic;
  label: string;
  description: string;
}

export const INSTAGRAM_TOPICS: TopicOption[] = [
  { id: "eventPromo", label: "이벤트 홍보", description: "진행 중인 이벤트를 알려요" },
  { id: "menuSpotlight", label: "메뉴 소개", description: "메뉴 하나를 골라 소개해요" },
  { id: "spaceIntro", label: "공간 소개", description: "가게 분위기와 공간을 보여 줘요" },
  { id: "seasonalTip", label: "시즌 관리 팁", description: "이 계절에 맞는 피부 관리 팁" },
  { id: "notice", label: "공지", description: "휴무·영업시간 변경을 알려요" },
];

export const TOPIC_LABELS: Record<InstagramTopic, string> = Object.fromEntries(INSTAGRAM_TOPICS.map((t) => [t.id, t.label])) as Record<
  InstagramTopic,
  string
>;

export function isInstagramTopic(value: unknown): value is InstagramTopic {
  return typeof value === "string" && INSTAGRAM_TOPICS.some((t) => t.id === value);
}

export interface Usability {
  usable: boolean;
  /** 못 쓰는 이유 (원장님께 그대로 보여 줌). 쓸 수 있으면 "" */
  reason: string;
}

/**
 * 이 이벤트로 게시물·소식 글을 만들 수 있는지.
 * 혜택과 기간이 채워지기 전에는 만들 수 없다 (engine-prompts.md P6 "서버에서 확인할 것" 마지막 줄).
 */
export function eventUsability(event: ContentEvent, today: string): Usability {
  if (!event.active) return { usable: false, reason: "꺼 둔 이벤트예요" };
  if (event.endDate && event.endDate < today) return { usable: false, reason: "이미 끝난 이벤트예요" };
  if (!event.benefitText.trim()) return { usable: false, reason: "혜택을 먼저 채워 주세요" };
  if (!event.startDate || !event.endDate) return { usable: false, reason: "기간(시작·끝 날짜)을 먼저 채워 주세요" };
  return { usable: true, reason: "" };
}

/** 메뉴 소개 글의 근거(메뉴 설명)가 있는지 */
export function menuUsability(menu: ContentMenu): Usability {
  return menu.hasDescription ? { usable: true, reason: "" } : { usable: false, reason: "메뉴 설명을 먼저 써 주세요" };
}

/** 주제마다 지금 쓸 수 있는지 */
export function topicAvailability(shop: ContentShop, today: string): Record<InstagramTopic, Usability> {
  const hasEvent = shop.events.some((e) => eventUsability(e, today).usable);
  const hasMenu = shop.menus.some((m) => menuUsability(m).usable);
  return {
    eventPromo: hasEvent
      ? { usable: true, reason: "" }
      : { usable: false, reason: "이 주제를 쓰려면 가게 정보 > 이벤트에 혜택과 기간이 있는 이벤트를 넣어 주세요." },
    menuSpotlight: hasMenu
      ? { usable: true, reason: "" }
      : { usable: false, reason: "이 주제를 쓰려면 가게 정보 > 메뉴에 메뉴 설명을 써 주세요." },
    spaceIntro: shop.hasSpaceInfo
      ? { usable: true, reason: "" }
      : { usable: false, reason: "이 주제를 쓰려면 가게 소개나 장점, 사진 설명을 넣어 주세요." },
    seasonalTip: { usable: true, reason: "" },
    notice: { usable: true, reason: "" },
  };
}

/** 이 주제에 고를 대상이 필요한지 */
export function topicTarget(topic: InstagramTopic): "event" | "menu" | "notice" | "none" {
  if (topic === "eventPromo") return "event";
  if (topic === "menuSpotlight") return "menu";
  if (topic === "notice") return "notice";
  return "none";
}
