import { z } from "zod";
import { BOOKING_CHANNELS, EVENT_BENEFIT_TYPES, PHOTO_KINDS, PHOTO_ROLES, type BookingChannel } from "@/lib/types";
import {
  hostMatches,
  httpsUrl,
  itemIdSchema,
  optionalDate,
  phone,
  slugSchema,
  text,
  textList,
  textWithoutDigits,
} from "./fields";
import { DURATION_MAX_MIN, PHOTO_MAX_COUNT, PRICE_MAX_WON, SHOP_LIST_LIMITS, SHOP_TEXT_LIMITS as L } from "./limits";

/**
 * 가게 정보 입력 검사 스키마 (화면·서버가 같은 것을 쓴다).
 *
 * 화면은 저장 전에 이 스키마로 미리 검사해서 칸마다 오류를 보여 주고,
 * 서버(/api/shop/*)는 같은 스키마로 다시 검사한다. (화면 검사는 편의, 서버 검사가 진짜)
 *
 * z.object 는 모르는 키를 버린다 → 요청에 plan, ownerUid, slug, status 를 넣어도 저장되지 않는다.
 */

// ── 고르기 값 (lib/types 의 목록과 같고, 오류 문장만 한국어) ──
export const photoKindInputSchema = z.enum(PHOTO_KINDS, { error: "사진 종류를 골라 주세요." });
export const photoRoleInputSchema = z.enum(PHOTO_ROLES, { error: "사진을 어디에 쓸지 골라 주세요." });
const bookingChannelInputSchema = z.enum(BOOKING_CHANNELS, { error: "예약 경로를 골라 주세요." });
const benefitTypeInputSchema = z.enum(EVENT_BENEFIT_TYPES, { error: "혜택 종류를 골라 주세요." });

// ─────────────────────────────────────────────────────────────
// 기본 정보
// ─────────────────────────────────────────────────────────────

export const regionInputSchema = z.object({
  city: text("시·도", L.regionPart),
  district: text("시·군·구", L.regionPart),
  neighborhood: text("동네", L.regionPart),
  station: text("가까운 역", L.regionPart),
  stationExit: text("출구", L.regionPart),
  landmark: text("찾아오는 길", L.landmark),
  searchNames: textList("검색 이름", L.searchName, SHOP_LIST_LIMITS.searchNames),
});

export const basicSectionSchema = z.object({
  name: text("가게 이름", L.name, { required: true }),
  tagline: text("한 줄 소개", L.tagline),
  category: text("업종", L.category, { required: true }),
  intro: text("가게 소개", L.intro, { multiline: true }),
  strengths: textList("가게 장점", L.strength, SHOP_LIST_LIMITS.strengths),
  address: text("상세 주소", L.address),
  region: regionInputSchema,
  phone: phone("가게 전화번호"),
  hours: z.object({
    text: text("영업시간", L.hoursText, { multiline: true }),
    summary: textWithoutDigits("영업시간 요약", L.hoursSummary),
  }),
  parking: text("주차 안내", L.parking),
});
export type BasicSectionInput = z.input<typeof basicSectionSchema>;
export type BasicSectionData = z.output<typeof basicSectionSchema>;

// ─────────────────────────────────────────────────────────────
// 메뉴·가격
// ─────────────────────────────────────────────────────────────

export const priceSchema = z
  .number({ error: "가격은 숫자로 적어 주세요." })
  .int({ error: "가격은 원 단위 숫자로 적어 주세요." })
  .min(0, { error: "가격은 0원 이상이어야 해요." })
  .max(PRICE_MAX_WON, { error: `가격은 ${PRICE_MAX_WON.toLocaleString("ko-KR")}원 이하로 적어 주세요.` })
  .nullable();

export const durationSchema = z
  .number({ error: "소요 시간은 숫자(분)로 적어 주세요." })
  .int({ error: "소요 시간은 분 단위 숫자로 적어 주세요." })
  .min(1, { error: "소요 시간은 1분 이상이어야 해요." })
  .max(DURATION_MAX_MIN, { error: `소요 시간은 ${DURATION_MAX_MIN}분 이하로 적어 주세요.` })
  .nullable();

export const menuInputSchema = z.object({
  /** 이미 저장된 메뉴면 id, 새 메뉴면 비움 (서버가 id 를 만든다) */
  id: itemIdSchema.optional(),
  name: text("메뉴 이름", L.menuName, { required: true }),
  description: text("메뉴 설명", L.menuDescription, { multiline: true }),
  isSignature: z.boolean().default(false),
  price: priceSchema,
  durationMin: durationSchema,
});
export type MenuInput = z.input<typeof menuInputSchema>;

export const menusSectionSchema = z.object({
  menus: z
    .array(menuInputSchema)
    .max(SHOP_LIST_LIMITS.menus, { error: `메뉴는 ${SHOP_LIST_LIMITS.menus}개까지 넣을 수 있어요.` })
    .refine(noDuplicateIds, { error: "같은 메뉴가 두 번 들어 있어요. 새로고침 후 다시 해 주세요." }),
});
export type MenusSectionData = z.output<typeof menusSectionSchema>;

// ─────────────────────────────────────────────────────────────
// 이벤트
// ─────────────────────────────────────────────────────────────

export const eventInputSchema = z
  .object({
    id: itemIdSchema.optional(),
    title: text("이벤트 이름", L.eventTitle, { required: true }),
    benefitText: text("혜택", L.eventBenefit),
    conditions: text("조건", L.eventConditions, { multiline: true }),
    target: text("대상", L.eventTarget),
    startDate: optionalDate("시작일"),
    endDate: optionalDate("종료일"),
    active: z.boolean().default(true),
    benefitType: benefitTypeInputSchema.default("other"),
    linkedMenuIds: z.array(itemIdSchema).max(SHOP_LIST_LIMITS.linkedMenus).default([]),
  })
  .refine((e) => !e.startDate || !e.endDate || e.startDate <= e.endDate, {
    error: "종료일은 시작일과 같거나 뒤여야 해요.",
    path: ["endDate"],
  });
export type EventInput = z.input<typeof eventInputSchema>;

export const eventsSectionSchema = z.object({
  events: z
    .array(eventInputSchema)
    .max(SHOP_LIST_LIMITS.events, { error: `이벤트는 ${SHOP_LIST_LIMITS.events}개까지 넣을 수 있어요.` })
    .refine(noDuplicateIds, { error: "같은 이벤트가 두 번 들어 있어요. 새로고침 후 다시 해 주세요." }),
});
export type EventsSectionData = z.output<typeof eventsSectionSchema>;

// ─────────────────────────────────────────────────────────────
// 사진 (설명·종류·순서만. 올리기·지우기는 /api/shop/photos)
// ─────────────────────────────────────────────────────────────

export const photoMetaInputSchema = z.object({
  id: itemIdSchema,
  kind: photoKindInputSchema,
  role: photoRoleInputSchema.default("other"),
  note: text("사진 설명", L.photoNote),
});

export const photosSectionSchema = z.object({
  photos: z
    .array(photoMetaInputSchema)
    // 두 창에서 동시에 올리면 드물게 한도를 조금 넘을 수 있어서, 설명 저장은 여유 있게 받는다.
    .max(PHOTO_MAX_COUNT + 10)
    .refine(noDuplicateIds, { error: "같은 사진이 두 번 들어 있어요. 새로고침 후 다시 해 주세요." })
    .refine((photos) => photos.filter((p) => p.role === "hero").length <= 1, {
      error: "대표 사진은 한 장만 고를 수 있어요.",
    }),
});
export type PhotosSectionData = z.output<typeof photosSectionSchema>;

// ─────────────────────────────────────────────────────────────
// 예약·연락
// ─────────────────────────────────────────────────────────────

/** 예약 주소가 꼭 있어야 하는 예약 경로 */
export const URL_REQUIRED_CHANNELS: readonly BookingChannel[] = ["naverBooking", "kakaoChannel", "website"];

/** 예약 경로별로 흔히 쓰는 주소 (다르면 화면에서 "맞는지 확인해 주세요" 안내만, 막지는 않음) */
export const EXPECTED_BOOKING_HOSTS: Partial<Record<BookingChannel, readonly string[]>> = {
  naverBooking: ["naver.com", "naver.me"],
  kakaoChannel: ["kakao.com", "kakao.me"],
};

export const INSTAGRAM_HOSTS = ["instagram.com"] as const;

/** 인스타그램 아이디: 영문·숫자·밑줄·점, 30자 이하 ("@" 는 떼어 낸다) */
export const instagramHandleSchema = z
  .string()
  .max(L.instagramHandle * 2, { error: "인스타그램 아이디를 확인해 주세요." })
  .transform((v) => v.trim().replace(/^@+/, "").toLowerCase())
  .pipe(
    z.string().regex(/^[a-z0-9._]{0,30}$/, { error: "인스타그램 아이디는 영문, 숫자, 밑줄(_), 점(.)만 쓸 수 있어요." }),
  );

/** 인스타그램 주소에서 아이디를 꺼낸다. 예: https://www.instagram.com/yeppeo.skin/ → "yeppeo.skin" */
export function instagramHandleFromUrl(url: string): string {
  try {
    const first = new URL(url).pathname.split("/").filter(Boolean)[0] ?? "";
    return /^[A-Za-z0-9._]{1,30}$/.test(first) ? first.toLowerCase() : "";
  } catch {
    return "";
  }
}

export const bookingSectionSchema = z
  .object({
    booking: z.object({
      channel: bookingChannelInputSchema,
      url: httpsUrl("예약 주소"),
      phone: phone("예약 전화번호"),
    }),
    instagram: z.object({
      handle: instagramHandleSchema,
      url: httpsUrl("인스타그램 주소", INSTAGRAM_HOSTS),
    }),
  })
  .superRefine((value, ctx) => {
    if (URL_REQUIRED_CHANNELS.includes(value.booking.channel) && !value.booking.url) {
      ctx.addIssue({ code: "custom", path: ["booking", "url"], message: "이 예약 경로는 예약 주소가 있어야 해요." });
    }
    if (value.booking.channel === "instagramDm" && !value.instagram.handle && !value.instagram.url && !value.booking.url) {
      ctx.addIssue({ code: "custom", path: ["instagram", "handle"], message: "인스타그램 DM 으로 예약받으려면 인스타그램 아이디를 적어 주세요." });
    }
  })
  .transform((value) => {
    // 아이디와 주소 중 하나만 적었으면 나머지를 채운다.
    let { handle, url } = value.instagram;
    if (!handle && url) handle = instagramHandleFromUrl(url);
    if (handle && !url) url = `https://www.instagram.com/${handle}/`;
    return { ...value, instagram: { handle, url } };
  });
export type BookingSectionData = z.output<typeof bookingSectionSchema>;

/** 예약 주소가 그 경로의 흔한 주소와 다르면 true (화면 안내용) */
export function bookingUrlLooksUnusual(channel: BookingChannel, url: string): boolean {
  const hosts = EXPECTED_BOOKING_HOSTS[channel];
  if (!hosts || !url) return false;
  return !hostMatches(url, hosts);
}

// ─────────────────────────────────────────────────────────────
// 문구 설정 (분위기, 쓰지 않을 말, 첫 방문 안내)
// ─────────────────────────────────────────────────────────────

export const copySectionSchema = z.object({
  mood: text("분위기", L.mood),
  avoidWords: textList("쓰지 않을 말", L.avoidWord, SHOP_LIST_LIMITS.avoidWords),
  firstVisitFacts: z.object({
    membershipPolicy: text("회원권 안내", L.firstVisitFact),
    careBy: text("관리하는 사람", L.firstVisitFact),
    afterCare: text("관리 후 안내", L.firstVisitFact),
    amenities: text("편의 시설", L.firstVisitFact),
    menWelcome: text("남성 손님 안내", L.firstVisitFact),
  }),
});
export type CopySectionData = z.output<typeof copySectionSchema>;

// ─────────────────────────────────────────────────────────────
// 원장님 메모 (손님에게 안 보이고, AI 에도 안 넣음)
// ─────────────────────────────────────────────────────────────

export const memoSectionSchema = z.object({
  ownerMemo: text("메모", L.ownerMemo, { multiline: true }),
});
export type MemoSectionData = z.output<typeof memoSectionSchema>;

// ─────────────────────────────────────────────────────────────
// 요청 본문 (API)
// ─────────────────────────────────────────────────────────────

export const SHOP_SECTIONS = ["basic", "menus", "events", "photos", "booking", "copy", "memo"] as const;
export type ShopSection = (typeof SHOP_SECTIONS)[number];

export const SECTION_SCHEMAS = {
  basic: basicSectionSchema,
  menus: menusSectionSchema,
  events: eventsSectionSchema,
  photos: photosSectionSchema,
  booking: bookingSectionSchema,
  copy: copySectionSchema,
  memo: memoSectionSchema,
} as const;

export type SectionData = {
  [K in ShopSection]: z.output<(typeof SECTION_SCHEMAS)[K]>;
};

/** 가게 id (Firestore 문서 id) */
export const shopIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, { error: "가게 id 가 올바르지 않아요." });

/**
 * PATCH /api/shop/section 의 겉모양. data 는 section 에 맞는 스키마로 따로 검사한다
 * (칸마다 오류를 돌려주려고).
 */
export const sectionRequestSchema = z.object({
  shopId: shopIdSchema,
  section: z.enum(SHOP_SECTIONS),
  data: z.unknown(),
});

/** POST /api/shop — 가게 만들기 */
export const createShopSchema = z.object({
  name: text("가게 이름", L.name, { required: true }),
  category: text("업종", L.category, { required: true }),
  region: z.object({
    city: text("시·도", L.regionPart),
    district: text("시·군·구", L.regionPart),
    neighborhood: text("동네", L.regionPart),
  }),
  slug: slugSchema,
});
export type CreateShopInput = z.input<typeof createShopSchema>;

/** PUT /api/shop/slug — 가게 주소 정하기·바꾸기 */
export const setSlugSchema = z.object({
  shopId: shopIdSchema,
  slug: slugSchema,
});

// ── 공용 ──

function noDuplicateIds(items: Array<{ id?: string }>): boolean {
  const ids = items.map((i) => i.id).filter((id): id is string => Boolean(id));
  return new Set(ids).size === ids.length;
}

const HANGUL = /[\uAC00-\uD7A3]/;

/**
 * zod 오류 → { "menus.0.name": "메뉴 이름을 적어 주세요." } (칸마다 첫 오류)
 * 우리가 적지 않은 zod 기본 문장(영어)은 원장님께 보여 줄 한국어로 바꾼다.
 */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in out)) out[key] = HANGUL.test(issue.message) ? issue.message : "입력한 값을 다시 확인해 주세요.";
  }
  return out;
}
