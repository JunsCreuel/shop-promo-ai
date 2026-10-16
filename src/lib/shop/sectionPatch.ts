import type { Menu, Shop, ShopEvent, ShopPhoto, ShopUpdate } from "@/lib/types";
import { shortId } from "@/lib/utils/id";
import type {
  BasicSectionData,
  BookingSectionData,
  CopySectionData,
  EventsSectionData,
  MemoSectionData,
  MenusSectionData,
  PhotosSectionData,
  SectionData,
  ShopSection,
} from "./schemas";

/**
 * 검사를 통과한 입력(구역 하나) → updateShop() 에 넘길 수정 값 (순수 함수, 테스트하기 쉬움).
 *
 * - 구역마다 그 구역의 필드만 바꾼다 → 다른 구역을 동시에 저장해도 서로 덮어쓰지 않는다.
 * - plan, ownerUid, managerUid, slug, status 는 어떤 구역에도 없다 (바꿀 수 없음).
 * - 메뉴·이벤트 id: 지금 가게에 있는 id 만 그대로 쓰고, 처음 보는 id 는 서버가 새로 만든다.
 */

type IdFactory = (prefix: string) => string;

export function buildSectionPatch<S extends ShopSection>(
  current: Shop,
  section: S,
  data: SectionData[S],
  newId: IdFactory = shortId,
): ShopUpdate {
  switch (section) {
    case "basic":
      return basicPatch(data as BasicSectionData);
    case "menus":
      return menusPatch(current, data as MenusSectionData, newId);
    case "events":
      return eventsPatch(current, data as EventsSectionData, newId);
    case "photos":
      return photosPatch(current, data as PhotosSectionData);
    case "booking":
      return bookingPatch(data as BookingSectionData);
    case "copy":
      return copyPatch(data as CopySectionData);
    case "memo":
      return { ownerMemo: (data as MemoSectionData).ownerMemo };
    default:
      throw new Error(`알 수 없는 구역: ${String(section)}`);
  }
}

function basicPatch(data: BasicSectionData): ShopUpdate {
  return {
    name: data.name,
    tagline: data.tagline,
    category: data.category,
    intro: data.intro,
    strengths: data.strengths,
    address: data.address,
    region: data.region,
    phone: data.phone,
    hours: data.hours,
    parking: data.parking,
  };
}

function menusPatch(current: Shop, data: MenusSectionData, newId: IdFactory): ShopUpdate {
  const existingIds = new Set(current.menus.map((m) => m.id));
  const menus: Menu[] = data.menus.map((m, index) => ({
    id: m.id && existingIds.has(m.id) ? m.id : newId("m"),
    name: m.name,
    description: m.description,
    isSignature: m.isSignature,
    price: m.price,
    durationMin: m.durationMin,
    order: index + 1,
  }));

  // 지운 메뉴를 가리키던 이벤트 연결도 같이 지운다.
  const keptIds = new Set(menus.map((m) => m.id));
  const eventsChanged = current.events.some((e) => e.linkedMenuIds.some((id) => !keptIds.has(id)));
  if (!eventsChanged) return { menus };
  const events: ShopEvent[] = current.events.map((e) => ({
    ...e,
    linkedMenuIds: e.linkedMenuIds.filter((id) => keptIds.has(id)),
  }));
  return { menus, events };
}

function eventsPatch(current: Shop, data: EventsSectionData, newId: IdFactory): ShopUpdate {
  const existing = new Map(current.events.map((e) => [e.id, e]));
  const menuIds = new Set(current.menus.map((m) => m.id));
  const events: ShopEvent[] = data.events.map((e) => {
    const before = e.id ? existing.get(e.id) : undefined;
    return {
      id: before ? before.id : newId("e"),
      title: e.title,
      benefitText: e.benefitText,
      conditions: e.conditions,
      // 배너용으로 줄인 조건 줄은 그대로 둔다. 조건을 고쳤으면 updateShop() 이 지운다.
      conditionsShort: before ? before.conditionsShort : {},
      target: e.target,
      startDate: e.startDate,
      endDate: e.endDate,
      active: e.active,
      benefitType: e.benefitType,
      linkedMenuIds: [...new Set(e.linkedMenuIds)].filter((id) => menuIds.has(id)),
    };
  });
  return { events };
}

/**
 * 사진은 설명·종류·쓰임·순서만 바꾼다. 사진을 더하거나 빼는 것은 올리기·지우기 API 로만.
 * - 요청에 없는 사진(다른 창에서 방금 올린 사진 등)은 지우지 않고 뒤에 그대로 둔다.
 * - 요청에만 있는 id(다른 창에서 지운 사진)는 무시한다.
 */
function photosPatch(current: Shop, data: PhotosSectionData): ShopUpdate {
  const byId = new Map(current.photos.map((p) => [p.id, p]));
  const edited = new Set<string>();
  const photos: ShopPhoto[] = [];
  for (const input of data.photos) {
    const before = byId.get(input.id);
    if (!before) continue;
    edited.add(input.id);
    photos.push({ ...before, kind: input.kind, role: input.role, note: input.note });
  }
  const untouched = [...current.photos].sort((a, b) => a.order - b.order).filter((p) => !edited.has(p.id));
  // 요청에 없던 사진이 대표 사진이면, 요청에서 대표 사진을 새로 골랐을 때 겹치지 않게 "기타"로 둔다.
  const heroChosen = photos.some((p) => p.role === "hero");
  for (const p of untouched) photos.push(heroChosen && p.role === "hero" ? { ...p, role: "other" } : p);
  return { photos: photos.map((p, index) => ({ ...p, order: index + 1 })) };
}

function bookingPatch(data: BookingSectionData): ShopUpdate {
  return {
    booking: data.booking,
    instagram: data.instagram,
  };
}

function copyPatch(data: CopySectionData): ShopUpdate {
  return {
    mood: data.mood,
    avoidWords: data.avoidWords,
    firstVisitFacts: data.firstVisitFacts,
  };
}
