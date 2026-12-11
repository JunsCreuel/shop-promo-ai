/**
 * 랜딩페이지 템플릿의 글 칸 정의 (계약 파일).
 * 기준: docs/design/engine-prompts.md "랜딩 템플릿 글 칸 (기본형 예시)"
 *
 * - 모듈 C(랜딩)가 템플릿을 추가한다. 이 파일은 "추가만" 한다 (있는 칸 id·뜻을 바꾸지 않기).
 * - 모듈 A(AI)는 buildLandingSlots() 결과를 P1 의 params.slots 로 넘긴다.
 * - 글자 수는 시작값이다. 템플릿 디자인이 정해지면 실제 줄 길이에 맞춰 고친다.
 */

import type { CopySlotConfig, Menu, ShopEvent } from "@/lib/types";

export type { CopySlotConfig };

/** 칸이 속한 화면 블록 (템플릿이 블록 단위로 숨기거나 보여 줄 때 씀) */
export type LandingSlotBlock =
  "hero" | "benefits" | "recommend" | "menu" | "event" | "faq" | "location" | "closing";

export interface LandingSlotDef extends CopySlotConfig {
  block: LandingSlotBlock;
}

/** 칸 설정 만들기 도우미 */
function slot(
  block: LandingSlotBlock,
  slotId: string,
  label: string,
  guide: string,
  maxChars: number,
  count: number,
  options: { group?: string; offerAllowed?: boolean } = {},
): LandingSlotDef {
  return {
    block,
    slotId,
    label,
    guide,
    maxChars,
    count,
    group: options.group ?? "",
    offerAllowed: options.offerAllowed ?? false,
  };
}

// ── 고정 칸 (기본형) ──

const HERO_SLOTS: LandingSlotDef[] = [
  slot(
    "hero",
    "hero.headline",
    "첫 화면 큰 제목",
    "이 가게에서 받는 경험을 한 줄로. 담백한 문장이나 명사형",
    18,
    3,
  ),
  slot(
    "hero",
    "hero.subcopy",
    "큰 제목 아래 설명",
    "누구에게 어떤 시간을 주는 곳인지. 동네나 역 이름을 자연스럽게 한 번 넣을 수 있음",
    45,
    2,
  ),
  slot(
    "hero",
    "hero.ctaLabel",
    "예약 버튼 글",
    "행동 하나만. 예약 경로(booking.channel)에 맞는 말. 링크는 데이터",
    10,
    3,
  ),
];

const BENEFIT_SLOTS: LandingSlotDef[] = [1, 2, 3].flatMap((n) => [
  slot(
    "benefits",
    `benefit${n}.title`,
    `장점 카드 ${n} 제목`,
    "strengths·intro·메뉴 설명·firstVisitFacts 에 근거한 장점",
    12,
    1,
    {
      group: `benefit${n}`,
    },
  ),
  slot(
    "benefits",
    `benefit${n}.desc`,
    `장점 카드 ${n} 설명`,
    "같은 카드 제목의 근거를 한두 문장으로",
    45,
    1,
    {
      group: `benefit${n}`,
    },
  ),
]);

const RECOMMEND_SLOTS: LandingSlotDef[] = [1, 2, 3].map((n) =>
  slot(
    "recommend",
    `recommend${n}`,
    `이런 분께 추천해요 ${n}`,
    "메뉴 설명·strengths 에 근거해, 손님이 겪는 상황으로",
    20,
    1,
  ),
);

const FAQ_SLOTS: LandingSlotDef[] = [1, 2, 3, 4, 5].flatMap((n) => [
  slot(
    "faq",
    `faq${n}.question`,
    `자주 묻는 질문 ${n}`,
    "첫 방문 손님이 실제로 많이 묻는 것 가운데 데이터로 답할 수 있는 것",
    30,
    1,
    {
      group: `faq${n}`,
    },
  ),
  slot("faq", `faq${n}.answer`, `질문 ${n}의 답`, "데이터에 있는 사실만으로 답", 90, 1, {
    group: `faq${n}`,
  }),
]);

const LOCATION_SLOTS: LandingSlotDef[] = [
  slot(
    "location",
    "location.guide",
    "오시는 길 한 줄",
    "landmark·역·searchNames·주차 등 데이터에 있는 것으로. 주소·지도는 데이터",
    40,
    1,
  ),
];

const CLOSING_SLOTS: LandingSlotDef[] = [
  slot("closing", "closing.line", "페이지 끝 한 줄", "방문을 부드럽게 권하는 한 줄", 30, 2),
];

/** 기본형의 고정 칸 (메뉴·이벤트 칸 제외) */
export const BASE_LANDING_SLOTS: LandingSlotDef[] = [
  ...HERO_SLOTS,
  ...BENEFIT_SLOTS,
  ...RECOMMEND_SLOTS,
  ...FAQ_SLOTS,
  ...LOCATION_SLOTS,
  ...CLOSING_SLOTS,
];

// ── 가게 데이터에 따라 늘어나는 칸 ──

/** menu.{menuId}.intro — 메뉴 소개 두 문장 (가격·시간은 템플릿이 표시) */
export function menuIntroSlot(menu: Pick<Menu, "id" | "name">): LandingSlotDef {
  return slot(
    "menu",
    `menu.${menu.id}.intro`,
    `메뉴 소개: ${menu.name}`,
    "첫 문장은 어떤 분께 맞는 관리인지, 둘째 문장은 관리 과정이나 받는 동안의 느낌",
    80,
    1,
  );
}

/** event.{eventId}.intro — 진행 중 이벤트 한 줄 (혜택·조건은 템플릿이 바로 옆에 표시) */
export function eventIntroSlot(event: Pick<ShopEvent, "id" | "title">): LandingSlotDef {
  return slot(
    "event",
    `event.${event.id}.intro`,
    `이벤트 소개: ${event.title}`,
    "해당 이벤트가 누구를 위한 것인지 한 줄",
    40,
    2,
    {
      offerAllowed: true,
    },
  );
}

// ── 템플릿 목록 ──

export interface LandingTemplateDef {
  /** shops.templateId 에 저장되는 값 */
  id: string;
  /** 화면에 보이는 이름. 예: "차분한 스파" */
  name: string;
  description: string;
  /** 이 템플릿이 쓰는 고정 칸 */
  slots: LandingSlotDef[];
  /** 메뉴마다 소개 칸을 둘지 */
  includeMenuIntro: boolean;
  /** 진행 중 이벤트마다 소개 칸을 둘지 */
  includeEventIntro: boolean;
}

/** 첫 기본 템플릿. 모듈 C 가 템플릿을 더하면 이 배열에 추가한다. */
export const LANDING_TEMPLATES: LandingTemplateDef[] = [
  {
    id: "basic",
    name: "기본형",
    description:
      "첫 화면, 장점, 추천, 메뉴, 이벤트, 자주 묻는 질문, 오시는 길로 이루어진 기본 템플릿",
    slots: BASE_LANDING_SLOTS,
    includeMenuIntro: true,
    includeEventIntro: true,
  },
  // ── 모듈 C 가 더한 템플릿 3종 (디자인만 다르고 글 칸은 기본형과 같다) ──
  // 글 칸이 같아서 템플릿을 바꿔도 원장님이 고른 문구가 그대로 남는다.
  // 화면 모양은 src/components/templates/ 의 같은 이름 컴포넌트, 색은 src/lib/templates/registry.ts.
  {
    id: "calm",
    name: "차분한 스파",
    description: "큰 사진과 넉넉한 여백으로 조용하고 편안한 느낌을 주는 템플릿",
    slots: BASE_LANDING_SLOTS,
    includeMenuIntro: true,
    includeEventIntro: true,
  },
  {
    id: "warm",
    name: "따뜻한",
    description: "둥근 카드와 부드러운 색으로 다정하고 편한 느낌을 주는 템플릿",
    slots: BASE_LANDING_SLOTS,
    includeMenuIntro: true,
    includeEventIntro: true,
  },
  {
    id: "minimal",
    name: "깔끔한 미니멀",
    description: "선과 글자 중심으로 메뉴와 가격이 한눈에 들어오는 템플릿",
    slots: BASE_LANDING_SLOTS,
    includeMenuIntro: true,
    includeEventIntro: true,
  },
];

export const DEFAULT_TEMPLATE_ID = "basic";

export function getLandingTemplate(templateId: string | null | undefined): LandingTemplateDef {
  return LANDING_TEMPLATES.find((t) => t.id === templateId) ?? LANDING_TEMPLATES[0];
}

/** 랜딩에 소개 칸을 둘 이벤트: active 이고, 오늘이 기간 안이거나 기간이 비어 있는 것 */
export function isEventRunning(
  event: Pick<ShopEvent, "active" | "startDate" | "endDate">,
  today: string,
): boolean {
  if (!event.active) return false;
  if (event.startDate && today < event.startDate) return false;
  if (event.endDate && today > event.endDate) return false;
  return true;
}

/**
 * 이 가게에서 실제로 채울 칸 목록 (P1 params.slots 의 재료).
 * editedFields(원장님이 고친 칸)를 빼는 것은 AI 모듈이 한다.
 */
export function buildLandingSlots(
  template: LandingTemplateDef,
  shop: {
    menus: Array<Pick<Menu, "id" | "name" | "order">>;
    events: Array<Pick<ShopEvent, "id" | "title" | "active" | "startDate" | "endDate">>;
  },
  today: string,
): LandingSlotDef[] {
  const menuSlots = template.includeMenuIntro
    ? [...shop.menus].sort((a, b) => a.order - b.order).map((m) => menuIntroSlot(m))
    : [];
  const eventSlots = template.includeEventIntro
    ? shop.events.filter((e) => isEventRunning(e, today)).map((e) => eventIntroSlot(e))
    : [];
  // 화면 순서: 첫 화면 → 장점 → 추천 → 메뉴 → 이벤트 → FAQ → 오시는 길 → 마무리
  const order: LandingSlotBlock[] = [
    "hero",
    "benefits",
    "recommend",
    "menu",
    "event",
    "faq",
    "location",
    "closing",
  ];
  const all = [...template.slots, ...menuSlots, ...eventSlots];
  return order.flatMap((block) => all.filter((s) => s.block === block));
}

/** AI 요청에 넣을 때는 block 을 뺀 칸 설정만 보낸다. */
export function toCopySlotConfig(def: LandingSlotDef): CopySlotConfig {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { block, ...config } = def;
  return config;
}
