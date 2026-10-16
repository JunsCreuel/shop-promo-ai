import type { NoticeInput, Shop, ShopEvent } from "@/lib/types";
import type { P4Output, P4Params } from "../types";

/**
 * 서버가 데이터로 붙이는 블록 (engine-prompts.md "서버가 붙이는 데이터 블록").
 * 숫자가 필요한 정보(혜택·조건·기간·날짜·전화)는 AI 가 아니라 여기서 가게 데이터 그대로 붙인다.
 * 게시 시점에 다시 조립하면 최신 값이 된다 (모듈 E 도 이 함수를 쓰면 된다).
 *
 * 인스타그램 캡션 순서: hook → body → (이벤트 안내 또는 공지 일정) → bookingGuide → 가게 정보 → 해시태그
 */

/** "2026-10-01" → "10월 1일" */
export function shortKoreanDate(date: string | null | undefined): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
}

function period(start: string | null | undefined, end: string | null | undefined): string {
  const s = shortKoreanDate(start);
  const e = shortKoreanDate(end);
  if (s && e) return s === e ? s : `${s} ~ ${e}`;
  if (s) return `${s}부터`;
  if (e) return `${e}까지`;
  return "";
}

/** 이벤트 안내 블록: 이벤트의 혜택·조건·기간 원문 */
export function eventBlock(event: Pick<ShopEvent, "title" | "benefitText" | "conditions" | "startDate" | "endDate">): string {
  const lines = [`[이벤트 안내] ${event.title}`];
  if (event.benefitText) lines.push(`혜택: ${event.benefitText}`);
  if (event.conditions) lines.push(`조건: ${event.conditions}`);
  const p = period(event.startDate, event.endDate);
  if (p) lines.push(`기간: ${p}`);
  return lines.join("\n");
}

/** 공지 일정 블록: 공지 날짜 */
export function noticeBlock(notice: Pick<NoticeInput, "kind" | "startDate" | "endDate">): string {
  const p = period(notice.startDate, notice.endDate);
  return p ? `[${notice.kind}] 일정: ${p}` : "";
}

const ROUTE_LABEL: Record<Shop["booking"]["channel"], string> = {
  naverBooking: "네이버 예약 (프로필 링크)",
  kakaoChannel: "카카오톡 채널 (프로필 링크)",
  phone: "전화",
  instagramDm: "인스타그램 DM",
  website: "예약 페이지 (프로필 링크)",
  none: "",
};

/** 가게 정보 블록: 상호, 동네·역, 예약 경로 안내 */
export function shopInfoBlock(shop: Pick<Shop, "name" | "region" | "booking" | "phone">): string {
  const place = [shop.region.neighborhood, shop.region.station, shop.region.stationExit].filter(Boolean).join(" ");
  const lines = [[shop.name, place].filter(Boolean).join(" · ")];
  const route = ROUTE_LABEL[shop.booking.channel];
  if (route) {
    const phone = shop.booking.channel === "phone" ? shop.booking.phone || shop.phone : "";
    lines.push(`예약: ${route}${phone ? ` ${phone}` : ""}`);
  }
  return lines.filter(Boolean).join("\n");
}

/** 인스타그램 최종 캡션 */
export function assembleInstagramCaption(
  shop: Pick<Shop, "name" | "region" | "booking" | "phone">,
  draft: Pick<P4Output, "hook" | "body" | "bookingGuide" | "hashtags">,
  topic: P4Params["topic"],
  extra: { event?: Pick<ShopEvent, "title" | "benefitText" | "conditions" | "startDate" | "endDate"> | null; notice?: NoticeInput | null },
): string {
  const parts = [draft.hook, draft.body];
  if (topic === "eventPromo" && extra.event) parts.push(eventBlock(extra.event));
  if (topic === "notice" && extra.notice) parts.push(noticeBlock(extra.notice));
  parts.push(draft.bookingGuide, shopInfoBlock(shop), draft.hashtags.map((t) => `#${t}`).join(" "));
  return parts.map((p) => p.trim()).filter(Boolean).join("\n\n");
}

/** 플레이스 소식 최종 본문: body 아래에 이벤트·공지 블록 */
export function assemblePlaceNewsBody(
  body: string,
  extra: { event?: Pick<ShopEvent, "title" | "benefitText" | "conditions" | "startDate" | "endDate"> | null; notice?: NoticeInput | null },
): string {
  const block = extra.event ? eventBlock(extra.event) : extra.notice ? noticeBlock(extra.notice) : "";
  return [body.trim(), block].filter(Boolean).join("\n\n");
}
