import { createHash } from "node:crypto";
import { sliceGraphemes, stripControlChars } from "@/lib/checks/text";
import type { Shop, ShopEvent } from "@/lib/types";
import type { PromptShopData, PromptShopDataFull } from "./types";

/**
 * 문구용 가게 데이터 (engine-prompts.md "문구용 가게 데이터 ({{shop_data}})").
 *
 * - shops 문서에서 문구에 필요한 것만 골라 키 순서를 고정한다 (캐시가 맞으려면 매번 같은 모양).
 * - 넣지 않는 것: 가격, 소요 시간, 전화번호, 링크, 상세 주소, 브랜드 색, 원장님·매니저 메모.
 *   대신 메뉴마다 가격·소요 시간이 "입력되어 있는지"(hasPrice, hasDuration)만 넣는다.
 * - 값이 없는 필드도 키를 빼지 않고 "" 나 [] 로 넣는다 (모델이 짐작으로 채우지 않게).
 * - P9 만 사실 확인용으로 가격·소요 시간·영업시간 원문까지 든 toShopDataFull() 을 쓴다.
 */

/** 너무 긴 입력은 잘라서 넣는다 (토큰·비용 보호). 가게 정보 화면(모듈 B)도 저장할 때 길이를 막는다. */
const LIMITS = {
  short: 60,
  medium: 200,
  long: 2000,
  description: 500,
  listItems: 20,
  menus: 60,
  events: 30,
  photos: 60,
} as const;

function clean(value: string | null | undefined, max: number = LIMITS.medium): string {
  return sliceGraphemes(stripControlChars(value ?? "").trim(), max);
}

function cleanList(values: string[] | undefined, max: number = LIMITS.short): string[] {
  return (values ?? [])
    .map((v) => clean(v, max))
    .filter((v) => v.length > 0)
    .slice(0, LIMITS.listItems);
}

function eventForPrompt(event: ShopEvent): PromptShopData["events"][number] {
  return {
    id: event.id,
    title: clean(event.title, LIMITS.short),
    benefitText: clean(event.benefitText),
    conditions: clean(event.conditions, LIMITS.description),
    target: clean(event.target),
    startDate: event.startDate ?? "",
    endDate: event.endDate ?? "",
    active: event.active,
  };
}

export interface ShopDataOptions {
  /** 넣을 이벤트를 고른다 (P7: 이번 달과 겹치지 않는 이벤트는 뺀다). 기본은 모든 이벤트 */
  events?: ShopEvent[];
}

/** 문구용 가게 데이터 (<shop_data>) */
export function toShopData(shop: Shop, options: ShopDataOptions = {}): PromptShopData {
  const menus = [...shop.menus].sort((a, b) => a.order - b.order).slice(0, LIMITS.menus);
  const photos = [...shop.photos].sort((a, b) => a.order - b.order).slice(0, LIMITS.photos);
  const events = (options.events ?? shop.events).slice(0, LIMITS.events);
  // 키 순서가 곧 JSON 순서다. 문서의 "가게 데이터 형식 예시"와 같은 순서.
  return {
    name: clean(shop.name, LIMITS.short),
    category: clean(shop.category, LIMITS.short),
    region: {
      city: clean(shop.region.city, LIMITS.short),
      district: clean(shop.region.district, LIMITS.short),
      neighborhood: clean(shop.region.neighborhood, LIMITS.short),
      station: clean(shop.region.station, LIMITS.short),
      stationExit: clean(shop.region.stationExit, LIMITS.short),
      landmark: clean(shop.region.landmark),
      searchNames: cleanList(shop.region.searchNames),
    },
    intro: clean(shop.intro, LIMITS.long),
    strengths: cleanList(shop.strengths, LIMITS.medium),
    firstVisitFacts: {
      membershipPolicy: clean(shop.firstVisitFacts.membershipPolicy),
      careBy: clean(shop.firstVisitFacts.careBy),
      afterCare: clean(shop.firstVisitFacts.afterCare),
      amenities: clean(shop.firstVisitFacts.amenities),
      menWelcome: clean(shop.firstVisitFacts.menWelcome),
    },
    menus: menus.map((m) => ({
      id: m.id,
      name: clean(m.name, LIMITS.short),
      description: clean(m.description, LIMITS.description),
      isSignature: m.isSignature,
      hasPrice: m.price !== null,
      hasDuration: m.durationMin !== null,
    })),
    events: events.map(eventForPrompt),
    hours: { summary: clean(shop.hours.summary) },
    parking: clean(shop.parking),
    booking: {
      channel: shop.booking.channel,
      hasPhone: Boolean(shop.booking.phone.trim() || shop.phone.trim()),
    },
    instagram: { hasAccount: Boolean(shop.instagram.handle.trim() || shop.instagram.url.trim()) },
    mood: clean(shop.mood, LIMITS.short),
    avoidWords: cleanList(shop.avoidWords, LIMITS.short),
    photos: photos.map((p) => ({ id: p.id, kind: p.kind, note: clean(p.note) })),
  };
}

/** P9 전용 사실 확인용 데이터 (<shop_data_full>): 가격·소요 시간·영업시간 원문까지. 그 밖은 shop_data 와 같다. */
export function toShopDataFull(shop: Shop, options: ShopDataOptions = {}): PromptShopDataFull {
  const base = toShopData(shop, options);
  const byId = new Map(shop.menus.map((m) => [m.id, m]));
  return {
    name: base.name,
    category: base.category,
    region: base.region,
    intro: base.intro,
    strengths: base.strengths,
    firstVisitFacts: base.firstVisitFacts,
    menus: base.menus.map((m) => ({
      ...m,
      price: byId.get(m.id)?.price ?? null,
      durationMin: byId.get(m.id)?.durationMin ?? null,
    })),
    events: base.events,
    hours: { summary: base.hours.summary, text: clean(shop.hours.text) },
    parking: base.parking,
    booking: base.booking,
    instagram: base.instagram,
    mood: base.mood,
    avoidWords: base.avoidWords,
    photos: base.photos,
  };
}

/**
 * 생성 결과가 쓴 가게 데이터 부분의 지문 (engine-prompts.md "데이터 변경 감지").
 * 메뉴(이름·설명·hasPrice·hasDuration), 이벤트 내용, mood, avoidWords, firstVisitFacts, region, booking.channel.
 * 가격 값만 바뀐 경우는 문구용 데이터에 가격이 없으므로 바뀌지 않는다.
 * 화면은 지금 가게의 computeSourceHash(shop) 와 생성 기록의 sourceHash 가 다르면 "다시 만들기 권장"을 보여 준다.
 */
export function sourceHashOf(data: PromptShopData): string {
  const used = {
    menus: data.menus.map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
      hasPrice: m.hasPrice,
      hasDuration: m.hasDuration,
    })),
    events: data.events,
    mood: data.mood,
    avoidWords: data.avoidWords,
    firstVisitFacts: data.firstVisitFacts,
    region: data.region,
    bookingChannel: data.booking.channel,
  };
  return createHash("sha256").update(JSON.stringify(used), "utf8").digest("hex");
}

/** 지금 가게 문서의 sourceHash (다른 모듈이 "다시 만들기 권장" 표시에 쓴다) */
export function computeSourceHash(shop: Shop): string {
  return sourceHashOf(toShopData(shop));
}

/** 숫자가 허용되는 고유명사 (서버 숫자 검사의 허용 목록) */
export function allowedProperNouns(data: PromptShopData): string[] {
  return [
    data.name,
    ...data.menus.map((m) => m.name),
    data.region.neighborhood,
    data.region.station,
    data.region.stationExit,
    ...data.region.searchNames,
  ].filter((v) => v.length > 0);
}
