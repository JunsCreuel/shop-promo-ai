import { discountPercent, formatPercent, formatPeriod, formatPhone, formatPrice, isIsoDate, parsePhone, parsePrice } from "@/lib/locale/format";
import type { Country, Language } from "@/lib/locale/locales";

/**
 * 행사 홍보 세트 1단계: 행사 입력 양식의 검사·정리 (화면과 서버가 같이 쓴다).
 * - 가게 정보(stores 에 저장, 두 번째부터는 다시 묻지 않음) + 행사 정보(매번 입력)
 * - 칸마다 오류 문장을 돌려준다. 키 = "store.name", "event.treatments.0.eventPrice" 처럼 칸 위치
 * - 결과 문구에 입력값 그대로 들어가야 하는 값(가격·기간·전화·조건 등)은 buildFacts 가 표기 문자열로 만든다 (2단계 검증 기준)
 */

export const EVENT_KINDS = ["first_visit"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const BOOKING_METHODS = ["naver", "phone", "both"] as const;
export type BookingMethod = (typeof BOOKING_METHODS)[number];

/** 예약 방법 표기 (언어별) */
export const BOOKING_LABELS: Record<Language, Record<BookingMethod, string>> = {
  ko: { naver: "네이버 예약", phone: "전화 예약", both: "네이버 예약·전화 예약" },
};

export const LIMITS = {
  storeName: 30,
  area: 20,
  address: 80,
  url: 300,
  treatments: 3,
  treatmentName: 30,
  target: 60,
  intro: 60,
  notice: 80,
} as const;

/** 화면 입력 그대로의 모양 (가격은 "39,000" 같은 글자) */
export type StoreForm = { name: string; area: string; phone: string; address: string; naverBookingUrl: string };
export type TreatmentForm = { name: string; regularPrice: string; eventPrice: string };
export type EventForm = {
  treatments: TreatmentForm[];
  target: string;
  startDate: string;
  endDate: string;
  booking: BookingMethod | "";
  intro: string;
  notice: string;
};

/** 검사를 통과해 정리된 값 (저장하는 모양) */
export type StoreInput = { name: string; area: string; phone: string; address: string; naverBookingUrl: string };
export type TreatmentInput = { name: string; regularPrice: number | null; eventPrice: number };
export type EventInput = {
  kind: EventKind;
  treatments: TreatmentInput[];
  target: string;
  startDate: string | null;
  endDate: string;
  booking: BookingMethod;
  intro: string;
  notice: string;
};

/**
 * 결과 문구에 입력값 그대로 들어가야 하는 값들의 표기 (2단계에서 생성 문구에 정확히 들어갔는지 코드로 확인).
 * 가게 정보도 그때 값으로 같이 담는다 (나중에 가게 정보를 고쳐도 이 행사의 기준은 그대로).
 */
export type EventFacts = {
  country: Country;
  language: Language;
  storeName: string;
  area: string;
  phone: string;
  address: string | null;
  naverBookingUrl: string | null;
  treatments: { name: string; eventPrice: string; regularPrice: string | null; discount: string | null }[];
  period: string;
  target: string;
  booking: string;
  notice: string | null;
};

export const emptyStoreForm = (): StoreForm => ({ name: "", area: "", phone: "", address: "", naverBookingUrl: "" });
export const emptyTreatment = (): TreatmentForm => ({ name: "", regularPrice: "", eventPrice: "" });
export const emptyEventForm = (): EventForm => ({ treatments: [emptyTreatment()], target: "", startDate: "", endDate: "", booking: "", intro: "", notice: "" });

/** 줄바꿈·제어 문자·겹친 공백을 한 칸으로 */
const line = (v: unknown, max: number) =>
  (typeof v === "string" ? v : "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max + 1); // 한 글자 넘게 남겨 "너무 길어요"를 알릴 수 있게

/** 네이버 예약·플레이스 링크만 받는다 (https, naver.me 또는 *.naver.com) */
export function isNaverUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && (host === "naver.me" || host === "naver.com" || host.endsWith(".naver.com"));
  } catch {
    return false;
  }
}

export type Errors = Record<string, string>;

export function validateStore(raw: unknown, errors: Errors = {}): StoreInput | null {
  const r = (raw ?? {}) as Partial<Record<keyof StoreForm, unknown>>;
  const name = line(r.name, LIMITS.storeName);
  const area = line(r.area, LIMITS.area);
  const address = line(r.address, LIMITS.address);
  const url = line(r.naverBookingUrl, LIMITS.url);
  const phone = parsePhone(line(r.phone, 20));

  if (!name) errors["store.name"] = "가게 이름을 적어 주세요.";
  else if (name.length > LIMITS.storeName) errors["store.name"] = `${LIMITS.storeName}자 안으로 적어 주세요.`;
  if (!area) errors["store.area"] = "동네 이름을 적어 주세요.";
  else if (area.length > LIMITS.area) errors["store.area"] = `${LIMITS.area}자 안으로 적어 주세요.`;
  if (!line(r.phone, 20)) errors["store.phone"] = "전화번호를 적어 주세요.";
  else if (!phone) errors["store.phone"] = "전화번호 형식을 확인해 주세요.";
  if (address.length > LIMITS.address) errors["store.address"] = `${LIMITS.address}자 안으로 적어 주세요.`;
  if (url && (url.length > LIMITS.url || !isNaverUrl(url))) errors["store.naverBookingUrl"] = "네이버 예약 링크(https://…naver…)를 넣어 주세요.";

  if (Object.keys(errors).some((k) => k.startsWith("store."))) return null;
  return { name, area, phone: phone!, address, naverBookingUrl: url };
}

export function validateEvent(raw: unknown, today: string, errors: Errors = {}): EventInput | null {
  const r = (raw ?? {}) as Partial<Record<keyof EventForm, unknown>>;
  const list = Array.isArray(r.treatments) ? r.treatments.slice(0, LIMITS.treatments) : [];
  const treatments: TreatmentInput[] = [];
  if (!list.length) errors["event.treatments.0.name"] = "시술 이름을 적어 주세요.";
  list.forEach((t, i) => {
    const o = (t ?? {}) as Partial<Record<keyof TreatmentForm, unknown>>;
    const name = line(o.name, LIMITS.treatmentName);
    const rawRegular = typeof o.regularPrice === "string" || typeof o.regularPrice === "number" ? String(o.regularPrice).trim() : "";
    const rawEvent = typeof o.eventPrice === "string" || typeof o.eventPrice === "number" ? String(o.eventPrice).trim() : "";
    const regular = rawRegular ? parsePrice(rawRegular) : null;
    const eventPrice = parsePrice(rawEvent);
    const at = `event.treatments.${i}`;
    if (!name) errors[`${at}.name`] = "시술 이름을 적어 주세요.";
    else if (name.length > LIMITS.treatmentName) errors[`${at}.name`] = `${LIMITS.treatmentName}자 안으로 적어 주세요.`;
    if (rawRegular && regular === null) errors[`${at}.regularPrice`] = "숫자만 적어 주세요.";
    if (!rawEvent) errors[`${at}.eventPrice`] = "행사가를 적어 주세요.";
    else if (eventPrice === null) errors[`${at}.eventPrice`] = "숫자만 적어 주세요.";
    else if (regular !== null && eventPrice > regular) errors[`${at}.eventPrice`] = "행사가가 정가보다 높아요.";
    if (name && eventPrice !== null) treatments.push({ name, regularPrice: regular, eventPrice });
  });

  const target = line(r.target, LIMITS.target);
  if (!target) errors["event.target"] = "대상·조건을 적어 주세요.";
  else if (target.length > LIMITS.target) errors["event.target"] = `${LIMITS.target}자 안으로 적어 주세요.`;

  const start = typeof r.startDate === "string" && r.startDate ? r.startDate : null;
  const end = typeof r.endDate === "string" ? r.endDate : "";
  if (start && !isIsoDate(start)) errors["event.startDate"] = "날짜를 다시 골라 주세요.";
  if (!end) errors["event.endDate"] = "종료일을 골라 주세요.";
  else if (!isIsoDate(end)) errors["event.endDate"] = "날짜를 다시 골라 주세요.";
  else if (start && isIsoDate(start) && end < start) errors["event.endDate"] = "종료일이 시작일보다 빨라요.";
  else if (end < today) errors["event.endDate"] = "이미 지난 날짜예요.";

  const booking = BOOKING_METHODS.includes(r.booking as BookingMethod) ? (r.booking as BookingMethod) : null;
  if (!booking) errors["event.booking"] = "예약 방법을 골라 주세요.";

  const intro = line(r.intro, LIMITS.intro);
  const notice = line(r.notice, LIMITS.notice);
  if (intro.length > LIMITS.intro) errors["event.intro"] = `${LIMITS.intro}자 안으로 적어 주세요.`;
  if (notice.length > LIMITS.notice) errors["event.notice"] = `${LIMITS.notice}자 안으로 적어 주세요.`;

  if (Object.keys(errors).some((k) => k.startsWith("event."))) return null;
  return { kind: "first_visit", treatments, target, startDate: start, endDate: end, booking: booking!, intro, notice };
}

export type FormCheck = { ok: true; store: StoreInput; event: EventInput } | { ok: false; errors: Errors };

/** 가게 + 행사를 한 번에 검사. today = 그 나라 오늘 날짜 "YYYY-MM-DD" (지난 종료일 막기) */
export function validateEventForm(raw: { store?: unknown; event?: unknown }, today: string): FormCheck {
  const errors: Errors = {};
  const store = validateStore(raw.store, errors);
  const event = validateEvent(raw.event, today, errors);
  if (!store || !event) return { ok: false, errors };
  return { ok: true, store, event };
}

/** 그대로 들어가야 하는 값들의 표기를 만든다 (형식 함수는 lib/locale/format.ts) */
export function buildFacts(store: StoreInput, event: EventInput, country: Country = "KR", language: Language = "ko"): EventFacts {
  return {
    country,
    language,
    storeName: store.name,
    area: store.area,
    phone: formatPhone(store.phone, country),
    address: store.address || null,
    naverBookingUrl: store.naverBookingUrl || null,
    treatments: event.treatments.map((t) => {
      const d = discountPercent(t.regularPrice, t.eventPrice);
      return {
        name: t.name,
        eventPrice: formatPrice(t.eventPrice, country),
        regularPrice: t.regularPrice !== null ? formatPrice(t.regularPrice, country) : null,
        discount: d !== null ? formatPercent(d, country) : null,
      };
    }),
    period: formatPeriod(event.startDate, event.endDate, country),
    target: event.target,
    booking: BOOKING_LABELS[language][event.booking],
    notice: event.notice || null,
  };
}
