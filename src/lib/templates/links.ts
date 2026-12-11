/**
 * 가게 페이지의 링크 만들기 (순수 함수).
 * 링크는 언제나 데이터(shops 문서)에서 만든다. AI 문구에는 링크가 없다.
 * - 바깥 링크는 https 만 (javascript:, http:, 계정 정보가 든 주소는 버림)
 * - 전화는 숫자만 남긴 tel: 링크
 */
import type { Booking, BookingChannel, Instagram } from "@/lib/types";

/** https 주소만 통과 (아니면 null). 손님 페이지에 그대로 들어가므로 엄격하게 본다. */
export function safeHttpsUrl(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value || value.length > 1000) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!url.hostname.includes(".")) return null;
  return url.toString();
}

/** 전화번호 → tel: 링크. 숫자가 너무 적거나 많으면 null */
export function telHref(phone: string | null | undefined): string | null {
  const raw = (phone ?? "").trim();
  if (!raw) return null;
  const plus = raw.startsWith("+") ? "+" : "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return `tel:${plus}${digits}`;
}

/** 화면에 보여 줄 전화번호 (숫자·하이픈·공백·괄호·+ 만 남김) */
export function displayPhone(phone: string): string {
  return phone.replace(/[^\d+\-() ]/g, "").trim();
}

/** 네이버 지도 검색 링크 */
export function naverMapSearchUrl(query: string): string | null {
  const q = query.trim();
  if (!q) return null;
  return `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
}

const INSTAGRAM_HOSTS = ["instagram.com", "www.instagram.com"];
const INSTAGRAM_HANDLE = /^[A-Za-z0-9._]{1,30}$/;

/** 인스타그램 프로필 링크. url 이 인스타그램 https 주소면 그것을, 아니면 아이디로 만든다. */
export function instagramProfile(
  instagram: Pick<Instagram, "handle" | "url">,
): { href: string; handle: string } | null {
  const handle = instagram.handle.trim().replace(/^@/, "");
  const validHandle = INSTAGRAM_HANDLE.test(handle) ? handle : "";
  const url = safeHttpsUrl(instagram.url);
  if (url && INSTAGRAM_HOSTS.includes(new URL(url).hostname)) {
    const fromPath = new URL(url).pathname.split("/").filter(Boolean)[0] ?? "";
    return { href: url, handle: validHandle || (INSTAGRAM_HANDLE.test(fromPath) ? fromPath : "") };
  }
  if (validHandle)
    return { href: `https://www.instagram.com/${validHandle}/`, handle: validHandle };
  return null;
}

// ── 예약 버튼 ──

export interface CtaLink {
  /** link = 바깥 주소(새 창), tel = 전화 걸기 */
  kind: "link" | "tel";
  href: string;
  label: string;
  /** 실제로 연결되는 예약 경로 */
  channel: BookingChannel;
}

/** 예약 경로별 기본 버튼 글 (engine-prompts.md P1 "버튼 글" 안내와 같은 말) */
export const DEFAULT_CTA_LABELS: Record<BookingChannel, string> = {
  naverBooking: "네이버 예약하기",
  kakaoChannel: "카톡 상담하기",
  phone: "전화 예약하기",
  instagramDm: "DM 문의하기",
  website: "예약하기",
  none: "예약 문의하기",
};

/** 버튼 글에 들어 있으면 안 되는 "다른 예약 경로" 이름 */
const ROUTE_WORDS: Array<{ channel: BookingChannel; words: string[] }> = [
  { channel: "naverBooking", words: ["네이버"] },
  { channel: "kakaoChannel", words: ["카톡", "카카오"] },
  { channel: "phone", words: ["전화"] },
  { channel: "instagramDm", words: ["dm", "디엠", "인스타"] },
];

/** 채택된 버튼 글이 실제 예약 경로와 맞는지 (예: 경로가 전화인데 "네이버 예약하기"면 false) */
export function ctaLabelFitsChannel(label: string, channel: BookingChannel): boolean {
  const lower = label.toLowerCase();
  return ROUTE_WORDS.every(
    (route) => route.channel === channel || !route.words.some((w) => lower.includes(w)),
  );
}

/**
 * 첫 화면·아래쪽 예약 버튼. booking.channel 에 맞는 링크를 만들고, 링크가 없으면 전화로 대신한다.
 * @param adoptedLabel 원장님이 고른 버튼 글 (hero.ctaLabel). 경로와 안 맞으면 기본 글을 쓴다.
 */
export function bookingCta(
  data: {
    booking: Pick<Booking, "channel" | "url" | "phone">;
    phone: string;
    instagram: Pick<Instagram, "handle" | "url">;
  },
  adoptedLabel = "",
): CtaLink | null {
  const { booking } = data;
  const labelFor = (channel: BookingChannel) =>
    adoptedLabel && ctaLabelFitsChannel(adoptedLabel, channel)
      ? adoptedLabel
      : DEFAULT_CTA_LABELS[channel];

  const phoneFallback = (): CtaLink | null => {
    const href = telHref(booking.phone) ?? telHref(data.phone);
    if (!href) return null;
    // 원래 경로(none 등)가 전화가 아니면 버튼 글도 전화에 맞춘다
    const channel: BookingChannel = booking.channel === "none" ? "none" : "phone";
    return { kind: "tel", href, label: labelFor(channel), channel };
  };

  switch (booking.channel) {
    case "naverBooking":
    case "kakaoChannel":
    case "website": {
      const href = safeHttpsUrl(booking.url);
      if (href)
        return { kind: "link", href, label: labelFor(booking.channel), channel: booking.channel };
      return phoneFallback();
    }
    case "instagramDm": {
      const profile = instagramProfile(data.instagram);
      const href = profile?.href ?? safeHttpsUrl(booking.url);
      if (href)
        return { kind: "link", href, label: labelFor("instagramDm"), channel: "instagramDm" };
      return phoneFallback();
    }
    case "phone":
    case "none":
    default:
      return phoneFallback();
  }
}

// ── 사진 주소 ──

/** 우리 Storage 의 공개 사진 주소만 손님 페이지에 넣는다 (다른 곳의 주소는 버림) */
const PHOTO_ORIGINS = [
  "https://firebasestorage.googleapis.com/",
  "https://storage.googleapis.com/",
];

export function isAllowedPhotoUrl(url: string, extraOrigins: string[] = []): boolean {
  return [...PHOTO_ORIGINS, ...extraOrigins].some((origin) => url.startsWith(origin));
}
