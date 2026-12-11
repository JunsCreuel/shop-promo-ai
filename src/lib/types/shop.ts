import { z } from "zod";
import { bannerSizeSchema } from "./banner";
import { dateOnlySchema, isoDateTimeSchema, planIdSchema } from "./common";

/**
 * shops/{shopId} — 가게 하나. 페이지·배너·글이 모두 이 문서 하나에서 나온다.
 * 필드는 mvp-spec.md "데이터 구조" + engine-prompts.md "문구용 가게 데이터" 를 합친 것이다.
 *
 * 주의: ownerMemo, managerMemo 는 AI 프롬프트에 절대 넣지 않는다.
 */

// ── 고정 값 목록 ──
export const BOOKING_CHANNELS = [
  "naverBooking",
  "kakaoChannel",
  "phone",
  "instagramDm",
  "website",
  "none",
] as const;
export const bookingChannelSchema = z.enum(BOOKING_CHANNELS);
export type BookingChannel = z.infer<typeof bookingChannelSchema>;

export const BOOKING_CHANNEL_LABELS: Record<BookingChannel, string> = {
  naverBooking: "네이버 예약",
  kakaoChannel: "카카오톡 채널",
  phone: "전화",
  instagramDm: "인스타그램 DM",
  website: "홈페이지",
  none: "입력 안 함",
};

/** 사진 종류 (AI 가 사진을 고를 때 씀) */
export const PHOTO_KINDS = ["interior", "care", "product", "exterior", "detail"] as const;
export const photoKindSchema = z.enum(PHOTO_KINDS);
export type PhotoKind = z.infer<typeof photoKindSchema>;
export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  interior: "실내",
  care: "관리 장면",
  product: "제품",
  exterior: "외관",
  detail: "디테일",
};

/** 사진 쓰임 (템플릿이 어디에 놓을지) */
export const PHOTO_ROLES = ["hero", "space", "menu", "other"] as const;
export const photoRoleSchema = z.enum(PHOTO_ROLES);
export type PhotoRole = z.infer<typeof photoRoleSchema>;

export const SHOP_STATUSES = ["draft", "published"] as const;
export const shopStatusSchema = z.enum(SHOP_STATUSES);
/** draft = 비공개, published = 공개 */
export type ShopStatus = z.infer<typeof shopStatusSchema>;

/** 이벤트 혜택 종류 (P6 이벤트 제안의 benefitType 과 같음) */
export const EVENT_BENEFIT_TYPES = [
  "discount",
  "gift",
  "extraCare",
  "companion",
  "revisitReward",
  "referral",
  "package",
  "offPeak",
  "other",
] as const;
export const eventBenefitTypeSchema = z.enum(EVENT_BENEFIT_TYPES);
export type EventBenefitType = z.infer<typeof eventBenefitTypeSchema>;

/** mood 추천 값 (자유 입력도 가능) */
export const MOOD_PRESETS = [
  "차분한",
  "편안한",
  "고급스러운",
  "친근한",
  "깔끔한",
  "전문적인",
] as const;

// ── 묶음 필드 ──
// (.prefault({}) = 값이 없으면 빈 객체로 보고, 안쪽 기본값을 채운다)

export const regionSchema = z.object({
  city: z.string().default(""), // 예: 서울
  district: z.string().default(""), // 예: 성동구
  neighborhood: z.string().default(""), // 예: 성수동
  station: z.string().default(""), // 예: 성수역
  stationExit: z.string().default(""), // 예: 3번 출구
  landmark: z.string().default(""), // 예: 성수역에서 가까운 골목 안 건물
  /** 손님이 검색하는 동네·장소 이름 (주소상 동네와 다를 때) */
  searchNames: z.array(z.string()).default([]),
});
export type Region = z.infer<typeof regionSchema>;

/** 첫 방문 손님이 많이 묻는 것. 입력하지 않은 항목은 빈 문자열. */
export const firstVisitFactsSchema = z.object({
  membershipPolicy: z.string().default(""), // 회원권 권유 여부
  careBy: z.string().default(""), // 원장 직접 관리 여부
  afterCare: z.string().default(""), // 관리 후 화장·외출
  amenities: z.string().default(""), // 세안대·샤워·파우더룸
  menWelcome: z.string().default(""), // 남성 손님
});
export type FirstVisitFacts = z.infer<typeof firstVisitFactsSchema>;

export const menuSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  isSignature: z.boolean().default(false),
  /** 원 단위. 입력하지 않았으면 null */
  price: z.number().int().nonnegative().nullable().default(null),
  /** 분 단위. 입력하지 않았으면 null */
  durationMin: z.number().int().positive().nullable().default(null),
  order: z.number().int().default(0),
});
export type Menu = z.infer<typeof menuSchema>;

export const shopEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** 혜택 원문. 예: "첫 방문 20% 할인" (템플릿이 그대로 표시, AI 문구에는 숫자를 옮기지 않음) */
  benefitText: z.string().default(""),
  /** 조건 원문. 예: "1인 1회, 다른 이벤트와 중복 적용 불가" */
  conditions: z.string().default(""),
  /** P3-1 로 줄인 배너 크기별 조건 줄 (원장님이 확인한 것만). 조건을 고치면 지운다. */
  conditionsShort: z.partialRecord(bannerSizeSchema, z.string()).default({}),
  /** 대상. 예: "첫 방문 손님" */
  target: z.string().default(""),
  startDate: dateOnlySchema.nullable().default(null),
  endDate: dateOnlySchema.nullable().default(null),
  active: z.boolean().default(true),
  benefitType: eventBenefitTypeSchema.default("other"),
  linkedMenuIds: z.array(z.string()).default([]),
});
export type ShopEvent = z.infer<typeof shopEventSchema>;

export const hoursSchema = z.object({
  /** 손님에게 보여 줄 영업시간 원문 (숫자 포함). 예: "평일 10:00~21:00, 일요일 휴무" */
  text: z.string().default(""),
  /** 숫자 없는 요약 (AI 용). 예: "평일 저녁까지 운영, 일요일 휴무" */
  summary: z.string().default(""),
});
export type Hours = z.infer<typeof hoursSchema>;

export const bookingSchema = z.object({
  channel: bookingChannelSchema.default("none"),
  /** 예약 링크 (네이버 예약, 카카오톡 채널 등) */
  url: z.string().default(""),
  /** 예약 전화번호 (가게 대표번호와 다를 때) */
  phone: z.string().default(""),
});
export type Booking = z.infer<typeof bookingSchema>;

export const instagramSchema = z.object({
  handle: z.string().default(""), // @ 없이
  url: z.string().default(""),
});
export type Instagram = z.infer<typeof instagramSchema>;

export const shopPhotoSchema = z.object({
  id: z.string().min(1),
  kind: photoKindSchema,
  role: photoRoleSchema.default("other"),
  /** 사진 설명 (AI 가 읽음). 예: "창가 쪽 관리 베드" */
  note: z.string().default(""),
  /** Storage 경로. 예: shops/{shopId}/photos/{파일이름} */
  storagePath: z.string(),
  /** 공개 주소 (lib/firebase/storage.ts 의 publicUrl) */
  url: z.string(),
  order: z.number().int().default(0),
});
export type ShopPhoto = z.infer<typeof shopPhotoSchema>;

export const brandColorsSchema = z.object({
  primary: z.string(), // 예: "#3A6757"
  accent: z.string(),
});
export type BrandColors = z.infer<typeof brandColorsSchema>;

// ── 가게 문서 ──
export const shopSchema = z.object({
  id: z.string().min(1),
  ownerUid: z.string().min(1),
  /** 담당 매니저 (프리미엄) */
  managerUid: z.string().nullable().default(null),
  /** 가게 주소 /s/{slug}. 정하기 전에는 null. slugs 컬렉션으로 중복을 막는다. */
  slug: z.string().nullable().default(null),

  // 기본 정보
  name: z.string().default(""),
  tagline: z.string().default(""),
  category: z.string().default("피부관리실"),
  region: regionSchema.prefault({}),
  /** 상세 주소 (템플릿·지도가 표시, AI 에는 안 넣음) */
  address: z.string().default(""),
  /** 가게 대표 전화 */
  phone: z.string().default(""),
  intro: z.string().default(""),
  strengths: z.array(z.string()).default([]),
  firstVisitFacts: firstVisitFactsSchema.prefault({}),

  // 메뉴·이벤트·사진 (문서 안 배열)
  menus: z.array(menuSchema).default([]),
  events: z.array(shopEventSchema).default([]),
  photos: z.array(shopPhotoSchema).default([]),

  // 운영 정보
  hours: hoursSchema.prefault({}),
  parking: z.string().default(""),
  booking: bookingSchema.prefault({}),
  instagram: instagramSchema.prefault({}),

  // 문구 방향
  mood: z.string().default(""),
  avoidWords: z.array(z.string()).default([]),

  // 디자인·공개
  brandColors: brandColorsSchema.nullable().default(null),
  templateId: z.string().nullable().default(null),
  status: shopStatusSchema.default("draft"),
  publishedAt: isoDateTimeSchema.nullable().default(null),

  /** 지금 요금제. 권한 판단에 쓴다. 바꿀 때는 subscriptions 와 같이 바꾼다 (db/subscriptions.ts). */
  plan: planIdSchema.default("lite"),

  // 메모 (AI 에 넣지 않음)
  ownerMemo: z.string().default(""),
  managerMemo: z.string().default(""),

  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Shop = z.infer<typeof shopSchema>;
/** 검사 전 입력 모양 (기본값이 있는 필드는 빠져도 됨) */
export type ShopInput = z.input<typeof shopSchema>;

/**
 * 새 가게를 만들 때 넣는 값. ownerUid 말고는 모두 선택이고, 빠진 값은 기본값이 들어간다.
 */
export type NewShopInput = { ownerUid: string } & Partial<
  Omit<ShopInput, "id" | "ownerUid" | "slug" | "status" | "publishedAt" | "createdAt" | "updatedAt">
>;

/**
 * 가게 정보 수정에 쓸 수 있는 필드.
 * id, ownerUid, slug, plan, 시각은 전용 함수로만 바꾼다.
 * - slug: setShopSlug()   - plan: upsertSubscription()
 *
 * 주의(zod v4): shopSchema.partial() 로 검사하면 빠진 필드에 기본값이 채워져 다른 값을 덮어쓴다.
 * 그래서 수정은 "지금 문서 + 바꿀 값"을 합친 뒤 shopSchema 전체로 검사한다 (db/shops.ts 의 updateShop).
 */
export type ShopUpdate = Partial<
  Omit<ShopInput, "id" | "ownerUid" | "slug" | "plan" | "createdAt" | "updatedAt">
>;
