/**
 * 배너 한 장에 그릴 내용 만들기 (순수 함수 — 테스트 쉬움).
 *
 * 가게 문서(shops/{shopId}) + 채택된 배너 문구(content/banners) → 템플릿이 그대로 그리는 값.
 * - 숫자(혜택·기간·가격·소요 시간·전화번호)는 여기서 가게 데이터로 만든다. AI 문구에는 숫자가 없다.
 * - 아직 고른 문구가 없으면 가게 데이터나 기본 문구로 채워서, 미리보기가 언제나 그려지게 한다.
 */

import type { BannerCopyEntry, BannerSize, BannerType, BookingChannel, NoticeInput, Shop } from "@/lib/types";
import { bannerPalette, type BannerPalette } from "./colors";
import { formatBannerPeriod, formatDuration, formatWon } from "./format";
import {
  BANNER_SIZE_SPECS,
  BANNER_SLOT_DEFS,
  BANNER_TYPE_SPECS,
  CONDITION_LINE_MAX_CHARS,
  MENU_BOARD_CAPACITY,
  type BannerSlotId,
} from "./spec";
import { cleanLine, graphemeLength } from "./text";

/** 배너가 쓰는 가게 정보만 (메모·결제 정보 등은 받지 않는다) */
export type BannerShopData = Pick<
  Shop,
  "id" | "name" | "tagline" | "phone" | "region" | "menus" | "events" | "photos" | "hours" | "booking" | "brandColors"
>;

/** 배경 사진 (저장소 경로는 서버가 이 가게 사진 폴더인지 확인한 것만) */
export interface BannerPhotoRef {
  id: string;
  storagePath: string;
}

interface BannerModelBase {
  size: BannerSize;
  width: number;
  height: number;
  palette: BannerPalette;
  shopName: string;
  /** 오른쪽 위 작은 표시. 예: "이벤트", "가격표", "휴무" */
  badge: string;
  /** 아래쪽 연락처. 예: "02-000-0000" */
  phone: string;
  /** 아래쪽 위치. 예: "성수역 3번 출구" */
  location: string;
  photo: BannerPhotoRef | null;
}

export interface EventBannerModel extends BannerModelBase {
  kind: "event";
  title: string;
  subtitle: string;
  ctaLine: string;
  /** 혜택 원문 (예: "첫 방문 20% 할인") */
  benefit: string;
  /** 대상 (예: "첫 방문 손님") */
  target: string;
  /** 기간 (예: "10월 1일(목) ~ 11월 30일(월)") */
  period: string;
  /** 조건 줄 (원문, 또는 원장님이 확인한 줄인 문장) */
  conditions: string;
  /** 조건 원문이 이 크기 조건 줄보다 긴데 줄인 문장이 없음 → 글씨가 작아질 수 있음 */
  conditionsTooLong: boolean;
}

export interface MenuBoardRow {
  id: string;
  name: string;
  isSignature: boolean;
  /** 예: "60분" (없으면 "") */
  duration: string;
  /** 예: "70,000원" (없으면 "") */
  price: string;
}

export interface MenuBoardModel extends BannerModelBase {
  kind: "menuBoard";
  header: string;
  tagline: string;
  rows: MenuBoardRow[];
  /** 자리가 모자라 빠진 메뉴 수 */
  moreCount: number;
  /** 영업시간 원문 (예: "평일 10:00~21:00 · 일요일 휴무") */
  hours: string;
}

export interface NoticeBannerModel extends BannerModelBase {
  kind: "notice";
  title: string;
  subtitle: string;
  ctaLine: string;
  /** 공지 날짜 (예: "10월 27일(화)") */
  period: string;
  /** 공지 내용 원문 */
  text: string;
}

export type BannerModel = EventBannerModel | MenuBoardModel | NoticeBannerModel;

/** 문구를 아직 고르지 않았을 때의 예약 안내 (engine-prompts.md P3 의 예시 문구) */
export const DEFAULT_CTA_BY_CHANNEL: Record<BookingChannel, string> = {
  naverBooking: "네이버에서 예약하세요",
  kakaoChannel: "카톡으로 문의해 주세요",
  phone: "전화로 예약해 주세요",
  instagramDm: "DM으로 문의해 주세요",
  website: "홈페이지에서 예약하세요",
  none: "편하게 예약 문의 주세요",
};

/** 공지 종류 → 제목을 아직 고르지 않았을 때 쓰는 제목 */
export function defaultNoticeTitle(kind: string): string {
  const clean = cleanLine(kind);
  return !clean || clean === "기타" ? "안내 말씀" : `${clean} 안내`;
}

/**
 * 그 크기·칸의 채택 문구. 그 크기에 없으면 다른 크기의 문구 중 이 크기 글자 수에 맞는 것을 빌려 쓴다.
 */
export function slotText(entry: BannerCopyEntry | null, size: BannerSize, slotId: BannerSlotId): string {
  if (!entry) return "";
  const own = cleanLine(entry.sizes[size]?.[slotId]?.text ?? "");
  if (own) return own;
  const def = BANNER_SLOT_DEFS.find((d) => d.slotId === slotId);
  if (!def) return "";
  const limit = def.maxChars[size];
  for (const other of Object.values(entry.sizes)) {
    const text = cleanLine(other?.[slotId]?.text ?? "");
    if (text && graphemeLength(text) <= limit) return text;
  }
  return "";
}

/** 이 크기에 그릴 조건 줄: 원문이 들어가면 원문, 길면 원장님이 확인한 줄인 문장, 그것도 없으면 원문 그대로 */
export function conditionLineFor(
  event: Pick<Shop["events"][number], "conditions" | "conditionsShort">,
  size: BannerSize,
): { text: string; tooLong: boolean } {
  const original = cleanLine(event.conditions);
  if (!original || graphemeLength(original) <= CONDITION_LINE_MAX_CHARS[size]) return { text: original, tooLong: false };
  const short = cleanLine(event.conditionsShort[size] ?? "");
  if (short) return { text: short, tooLong: false };
  return { text: original, tooLong: true };
}

/** 배경 사진: 이 가게 사진 폴더(shops/{shopId}/photos/)에 있는 것만 */
export function photoFor(shop: Pick<Shop, "id" | "photos">, photoId: string | undefined): BannerPhotoRef | null {
  if (!photoId) return null;
  const photo = shop.photos.find((p) => p.id === photoId);
  if (!photo) return null;
  const prefix = `shops/${shop.id}/photos/`;
  const path = photo.storagePath;
  if (!path.startsWith(prefix) || path.includes("..") || path.length > 300) return null;
  return { id: photo.id, storagePath: path };
}

function locationOf(shop: BannerShopData): string {
  const station = cleanLine(shop.region.station);
  if (station) return cleanLine(`${station} ${shop.region.stationExit}`);
  return cleanLine(shop.region.neighborhood);
}

function baseModel(shop: BannerShopData, size: BannerSize, badge: string, entry: BannerCopyEntry | null): BannerModelBase {
  const { width, height } = BANNER_SIZE_SPECS[size];
  return {
    size,
    width,
    height,
    palette: bannerPalette(shop.brandColors),
    shopName: cleanLine(shop.name) || "우리 가게",
    badge,
    phone: cleanLine(shop.booking.phone || shop.phone),
    location: locationOf(shop),
    photo: photoFor(shop, entry?.photoId),
  };
}

export interface BuildBannerInput {
  shop: BannerShopData;
  bannerType: BannerType;
  size: BannerSize;
  /** 채택된 문구 (없으면 null) */
  entry: BannerCopyEntry | null;
  /** event 배너의 이벤트 id */
  eventId?: string;
  /** notice 배너의 공지 (보통 entry.notice) */
  notice?: NoticeInput | null;
  /** 오늘 (한국 시간 "YYYY-MM-DD") — 올해면 날짜에서 연도를 뺀다 */
  today: string;
}

export class BannerTargetMissingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BannerTargetMissingError";
  }
}

/**
 * 배너 한 장의 내용을 만든다.
 * event 의 이벤트, notice 의 공지가 없으면 BannerTargetMissingError (주소가 틀린 것 → 404).
 */
export function buildBannerModel(input: BuildBannerInput): BannerModel {
  const { shop, bannerType, size, entry, today } = input;
  const thisYear = Number(today.slice(0, 4));

  if (bannerType === "event") {
    const event = shop.events.find((e) => e.id === input.eventId);
    if (!event) throw new BannerTargetMissingError("이벤트를 찾을 수 없어요.");
    const condition = conditionLineFor(event, size);
    return {
      ...baseModel(shop, size, "이벤트", entry),
      kind: "event",
      title: slotText(entry, size, "title") || cleanLine(event.title),
      subtitle: slotText(entry, size, "subtitle"),
      ctaLine: slotText(entry, size, "ctaLine") || DEFAULT_CTA_BY_CHANNEL[shop.booking.channel],
      benefit: cleanLine(event.benefitText),
      target: cleanLine(event.target),
      period: formatBannerPeriod(event.startDate, event.endDate, thisYear),
      conditions: condition.text,
      conditionsTooLong: condition.tooLong,
    };
  }

  if (bannerType === "menuBoard") {
    const menus = [...shop.menus].sort((a, b) => a.order - b.order);
    if (menus.length === 0) throw new BannerTargetMissingError("메뉴가 없어요. 가게 정보에서 메뉴를 넣어 주세요.");
    const capacity = MENU_BOARD_CAPACITY[size];
    const base = baseModel(shop, size, "가격표", entry);
    const limit = base.photo ? capacity.withPhoto : capacity.withoutPhoto;
    return {
      ...base,
      kind: "menuBoard",
      header: slotText(entry, size, "header") || "관리 메뉴 안내",
      tagline: slotText(entry, size, "tagline") || cleanLine(shop.tagline),
      rows: menus.slice(0, limit).map((m) => ({
        id: m.id,
        name: cleanLine(m.name),
        isSignature: m.isSignature,
        duration: formatDuration(m.durationMin),
        price: formatWon(m.price),
      })),
      moreCount: Math.max(0, menus.length - limit),
      hours: cleanLine(shop.hours.text),
    };
  }

  const notice = input.notice ?? entry?.notice ?? null;
  if (!notice) throw new BannerTargetMissingError("공지를 찾을 수 없어요.");
  return {
    ...baseModel(shop, size, cleanLine(notice.kind) || BANNER_TYPE_SPECS.notice.label, entry),
    kind: "notice",
    title: slotText(entry, size, "title") || defaultNoticeTitle(notice.kind),
    subtitle: slotText(entry, size, "subtitle"),
    ctaLine: slotText(entry, size, "ctaLine"),
    period: formatBannerPeriod(notice.startDate, notice.endDate, thisYear),
    text: cleanLine(notice.text),
  };
}
