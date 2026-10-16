/**
 * 배너 종류·크기·글 칸 정의 (계약 파일).
 * 기준: docs/design/engine-prompts.md "배너 글 칸과 크기별 글자 수", mvp-spec.md "배너"
 *
 * - 모듈 D(배너)가 이 파일을 "추가만" 하며 확장한다 (있는 id·뜻은 바꾸지 않기).
 * - 모듈 A(AI)는 bannerSlotsFor() 결과를 P3 의 params.sizes[].slots 로 넘긴다.
 * - 글자 수는 시작값이다. 템플릿 디자인이 정해지면 고친다.
 */

import { BANNER_SIZES, BANNER_TYPES, type BannerSize, type BannerType, type CopySlotConfig } from "@/lib/types";

export { BANNER_SIZES, BANNER_TYPES };
export type { BannerSize, BannerType };

// ── 크기 ──

export interface BannerSizeSpec {
  id: BannerSize;
  width: number;
  height: number;
  /** 화면에 보이는 이름 */
  label: string;
}

export const BANNER_SIZE_SPECS: Record<BannerSize, BannerSizeSpec> = {
  square: { id: "square", width: 1080, height: 1080, label: "인스타그램 피드(정사각)" },
  portrait: { id: "portrait", width: 1080, height: 1350, label: "인스타그램 피드(세로)" },
  story: { id: "story", width: 1080, height: 1920, label: "인스타그램 스토리" },
};

// ── 종류 ──

export interface BannerTypeSpec {
  id: BannerType;
  label: string;
  description: string;
}

export const BANNER_TYPE_SPECS: Record<BannerType, BannerTypeSpec> = {
  event: { id: "event", label: "이벤트 배너", description: "진행 중인 이벤트를 알려요. 혜택·조건·기간은 가게 정보에서 그대로 표시해요." },
  menuBoard: { id: "menuBoard", label: "메뉴·가격표", description: "메뉴 이름·가격·소요 시간을 표로 보여 줘요." },
  notice: { id: "notice", label: "공지", description: "휴무나 영업시간 변경을 알려요." },
};

// ── 글 칸 ──

export type BannerSlotId = "title" | "subtitle" | "ctaLine" | "header" | "tagline";

export interface BannerSlotDef {
  slotId: BannerSlotId;
  label: string;
  guide: string;
  /** 크기별 최대 글자 수 */
  maxChars: Record<BannerSize, number>;
  /** 후보 수 */
  count: number;
  /** 이 칸을 쓰는 배너 종류 */
  types: BannerType[];
  /** 종류별 offerAllowed (표의 "event만 true") */
  offerAllowedFor: Partial<Record<BannerType, boolean>>;
  /** notice 의 ctaLine 처럼 "필요할 때만" 쓰는 칸 */
  optionalFor?: BannerType[];
}

export const BANNER_SLOT_DEFS: BannerSlotDef[] = [
  {
    slotId: "title",
    label: "제목",
    guide: "이벤트면 이벤트 성격을 담은 짧은 구, 공지면 공지 종류가 바로 보이는 짧은 구",
    maxChars: { square: 12, portrait: 14, story: 16 },
    count: 3,
    types: ["event", "notice"],
    offerAllowedFor: { event: true, notice: false },
  },
  {
    slotId: "subtitle",
    label: "부제",
    guide: "이벤트면 어떤 관리를 어떤 기분으로 받는지 한 줄, 공지면 손님께 드리는 안내나 양해 한 줄",
    maxChars: { square: 22, portrait: 28, story: 36 },
    count: 2,
    types: ["event", "notice"],
    offerAllowedFor: { event: true, notice: false },
  },
  {
    slotId: "ctaLine",
    label: "행동 안내 줄",
    guide: "예약 경로(booking.channel)에 맞는 행동 한 줄. 주소·번호·QR 안내는 쓰지 않음",
    maxChars: { square: 16, portrait: 16, story: 18 },
    count: 2,
    types: ["event", "notice"],
    offerAllowedFor: { event: true, notice: false },
    optionalFor: ["notice"],
  },
  {
    slotId: "header",
    label: "머리말",
    guide: "메뉴표 위 머리말. 예: 관리 메뉴 안내",
    maxChars: { square: 10, portrait: 12, story: 12 },
    count: 3,
    types: ["menuBoard"],
    offerAllowedFor: { menuBoard: false },
  },
  {
    slotId: "tagline",
    label: "한 줄 소개",
    guide: "이 가게 관리의 방향을 담은 한 줄. strengths 나 메뉴 성격에 근거",
    maxChars: { square: 22, portrait: 28, story: 32 },
    count: 2,
    types: ["menuBoard"],
    offerAllowedFor: { menuBoard: false },
  },
];

/**
 * 이벤트 조건 줄 최대 글자 수. AI 칸이 아니라 템플릿이 데이터(conditions 원문)로 그린다.
 * 원문이 이보다 길 때만 P3-1 로 줄인 문장을 제안하고, 원장님이 확인하면 events[].conditionsShort 에 저장한다.
 */
export const CONDITION_LINE_MAX_CHARS: Record<BannerSize, number> = { square: 28, portrait: 32, story: 40 };

/**
 * 그 배너 종류·크기에서 AI 가 채울 칸 설정 (P3 params.sizes[].slots).
 * notice 의 ctaLine 은 includeOptional 이 true 일 때만 넣는다.
 */
export function bannerSlotsFor(
  bannerType: BannerType,
  size: BannerSize,
  options: { includeOptional?: boolean } = {},
): CopySlotConfig[] {
  return BANNER_SLOT_DEFS.filter((def) => def.types.includes(bannerType))
    .filter((def) => options.includeOptional || !def.optionalFor?.includes(bannerType))
    .map((def) => ({
      slotId: def.slotId,
      label: def.label,
      guide: def.guide,
      maxChars: def.maxChars[size],
      count: def.count,
      group: "",
      offerAllowed: def.offerAllowedFor[bannerType] ?? false,
    }));
}

/** 배너 이미지 주소 (모듈 D 의 /api/banner/[shopId]/[kind]/[size]). targetId 는 이벤트 id 등. */
export function bannerImagePath(shopId: string, bannerType: BannerType, size: BannerSize, targetId?: string): string {
  const base = `/api/banner/${encodeURIComponent(shopId)}/${bannerType}/${size}`;
  return targetId ? `${base}?target=${encodeURIComponent(targetId)}` : base;
}
