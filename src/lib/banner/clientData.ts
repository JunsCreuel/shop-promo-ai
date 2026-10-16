/**
 * 배너 화면(클라이언트 컴포넌트)에 넘길 값만 고르기 (순수 함수).
 *
 * 가게 문서를 통째로 넘기지 않는다: 메모(ownerMemo·managerMemo)·주인 uid·결제 정보 등은 화면에 필요 없고
 * 브라우저로 나가면 안 된다. 여기서 배너 화면이 쓰는 필드만 골라 새 객체로 만든다.
 */

import type { BannerCopyEntry, BannerSize, BannerType, BannersContent, BookingChannel, NoticeInput, Shop } from "@/lib/types";
import { formatBannerPeriod, formatDuration, formatWon } from "./format";
import { MENU_BOARD_TARGET_ID, type BannerSlotId } from "./spec";
import { cleanLine, graphemeLength } from "./text";

export interface ClientEvent {
  id: string;
  title: string;
  benefitText: string;
  conditions: string;
  /** 조건 원문 글자 수 (그래핌) */
  conditionsLength: number;
  /** 원장님이 확인한 줄인 조건 줄 */
  conditionsShort: Partial<Record<BannerSize, string>>;
  target: string;
  /** 예: "10월 1일(목) ~ 11월 30일(월)" */
  period: string;
  active: boolean;
  /** 끝난 이벤트 (endDate 가 오늘보다 앞) */
  ended: boolean;
}

export interface ClientMenu {
  id: string;
  name: string;
  /** 예: "70,000원" (없으면 "") */
  price: string;
  /** 예: "60분" (없으면 "") */
  duration: string;
  isSignature: boolean;
}

export interface ClientPhoto {
  id: string;
  url: string;
  note: string;
}

export interface ClientSlotText {
  text: string;
  source: "ai" | "owner";
  generationId: string | null;
}

/** 저장된 배너 하나 (화면용) */
export interface ClientBannerEntry {
  key: string;
  bannerType: BannerType;
  targetId: string;
  photoId: string;
  notice: NoticeInput | null;
  sizes: Partial<Record<BannerSize, Partial<Record<BannerSlotId, ClientSlotText>>>>;
  updatedAt: string;
}

export interface BannerWorkspaceData {
  shopId: string;
  shopName: string;
  bookingChannel: BookingChannel;
  events: ClientEvent[];
  menus: ClientMenu[];
  photos: ClientPhoto[];
  entries: ClientBannerEntry[];
  /** 오늘 (한국 시간 "YYYY-MM-DD") */
  today: string;
}

/** 미리보기 썸네일 주소: https 이거나 내 컴퓨터의 에뮬레이터 주소만 (그 밖은 빈 문자열) */
export function safeImageUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return parsed.toString();
    if (parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")) return parsed.toString();
  } catch {
    // 주소가 아님
  }
  return "";
}

/** 저장된 배너 문구 → 화면용 (알려진 칸만, 글은 정리해서) */
export function toClientEntry(key: string, entry: BannerCopyEntry): ClientBannerEntry {
  const sizes: ClientBannerEntry["sizes"] = {};
  for (const [size, slots] of Object.entries(entry.sizes) as Array<[BannerSize, BannerCopyEntry["sizes"][BannerSize]]>) {
    for (const [slotId, adopted] of Object.entries(slots ?? {})) {
      sizes[size] = {
        ...sizes[size],
        [slotId]: { text: adopted.text, source: adopted.source, generationId: adopted.generationId },
      };
    }
  }
  return {
    key,
    bannerType: entry.bannerType,
    targetId: entry.targetId,
    photoId: entry.photoId,
    notice: entry.notice,
    sizes,
    updatedAt: entry.updatedAt,
  };
}

export function toWorkspaceData(shop: Shop, content: BannersContent | null, today: string): BannerWorkspaceData {
  const thisYear = Number(today.slice(0, 4));
  return {
    shopId: shop.id,
    shopName: cleanLine(shop.name),
    bookingChannel: shop.booking.channel,
    events: shop.events.map((e) => ({
      id: e.id,
      title: cleanLine(e.title),
      benefitText: cleanLine(e.benefitText),
      conditions: cleanLine(e.conditions),
      conditionsLength: graphemeLength(cleanLine(e.conditions)),
      conditionsShort: { ...e.conditionsShort },
      target: cleanLine(e.target),
      period: formatBannerPeriod(e.startDate, e.endDate, thisYear),
      active: e.active,
      ended: e.endDate !== null && e.endDate < today,
    })),
    menus: [...shop.menus]
      .sort((a, b) => a.order - b.order)
      .map((m) => ({ id: m.id, name: cleanLine(m.name), price: formatWon(m.price), duration: formatDuration(m.durationMin), isSignature: m.isSignature })),
    photos: [...shop.photos]
      .sort((a, b) => a.order - b.order)
      .flatMap((p) => {
        const url = safeImageUrl(p.url);
        return url ? [{ id: p.id, url, note: cleanLine(p.note) }] : [];
      }),
    entries: Object.entries(content?.banners ?? {})
      .map(([key, entry]) => toClientEntry(key, entry))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    today,
  };
}

/** 화면에서 배너 하나를 찾는 키 (db/contentKeys.ts 의 bannerKey 와 같은 규칙) */
export function clientBannerKey(bannerType: BannerType, targetId?: string): string {
  const target = bannerType === "menuBoard" ? MENU_BOARD_TARGET_ID : targetId && targetId.length > 0 ? targetId : bannerType;
  return `${bannerType}__${target}`;
}
