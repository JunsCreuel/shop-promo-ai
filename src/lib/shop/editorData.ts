import type {
  BookingChannel,
  EventBenefitType,
  PhotoKind,
  PhotoRole,
  PlanId,
  Shop,
  ShopStatus,
} from "@/lib/types";
import { sortByOrder } from "@/lib/db/shopRules";

/**
 * 가게 정보 입력 화면(클라이언트)에 보내는 값 (순수 함수).
 *
 * 가게 문서를 통째로 보내지 않고, 입력 화면에 필요한 필드만 고른다.
 * - 보내지 않는 것: ownerUid, managerUid, managerMemo(매니저 메모), brandColors, templateId,
 *   사진의 storagePath, 이벤트의 conditionsShort(배너 화면 몫), 시각 정보 일부
 * - ownerMemo(원장님 메모)는 이 가게를 고칠 수 있는 사람(원장님, 대신 수정 중인 매니저)에게만 보인다.
 */

export interface EditorMenu {
  id: string;
  name: string;
  description: string;
  isSignature: boolean;
  price: number | null;
  durationMin: number | null;
}

export interface EditorEvent {
  id: string;
  title: string;
  benefitText: string;
  conditions: string;
  target: string;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
  benefitType: EventBenefitType;
  linkedMenuIds: string[];
}

export interface EditorPhoto {
  id: string;
  kind: PhotoKind;
  role: PhotoRole;
  note: string;
  url: string;
}

export interface ShopEditorData {
  id: string;
  slug: string | null;
  status: ShopStatus;
  plan: PlanId;
  basic: {
    name: string;
    tagline: string;
    category: string;
    intro: string;
    strengths: string[];
    address: string;
    region: {
      city: string;
      district: string;
      neighborhood: string;
      station: string;
      stationExit: string;
      landmark: string;
      searchNames: string[];
    };
    phone: string;
    hours: { text: string; summary: string };
    parking: string;
  };
  menus: { menus: EditorMenu[] };
  events: { events: EditorEvent[] };
  photos: { photos: EditorPhoto[] };
  booking: {
    booking: { channel: BookingChannel; url: string; phone: string };
    instagram: { handle: string; url: string };
  };
  copy: {
    mood: string;
    avoidWords: string[];
    firstVisitFacts: {
      membershipPolicy: string;
      careBy: string;
      afterCare: string;
      amenities: string;
      menWelcome: string;
    };
  };
  memo: { ownerMemo: string };
  updatedAt: string;
}

export function toShopEditorData(shop: Shop): ShopEditorData {
  return {
    id: shop.id,
    slug: shop.slug,
    status: shop.status,
    plan: shop.plan,
    basic: {
      name: shop.name,
      tagline: shop.tagline,
      category: shop.category,
      intro: shop.intro,
      strengths: [...shop.strengths],
      address: shop.address,
      region: {
        city: shop.region.city,
        district: shop.region.district,
        neighborhood: shop.region.neighborhood,
        station: shop.region.station,
        stationExit: shop.region.stationExit,
        landmark: shop.region.landmark,
        searchNames: [...shop.region.searchNames],
      },
      phone: shop.phone,
      hours: { text: shop.hours.text, summary: shop.hours.summary },
      parking: shop.parking,
    },
    menus: {
      menus: sortByOrder(shop.menus).map((m) => ({
        id: m.id,
        name: m.name,
        description: m.description,
        isSignature: m.isSignature,
        price: m.price,
        durationMin: m.durationMin,
      })),
    },
    events: {
      events: shop.events.map((e) => ({
        id: e.id,
        title: e.title,
        benefitText: e.benefitText,
        conditions: e.conditions,
        target: e.target,
        startDate: e.startDate,
        endDate: e.endDate,
        active: e.active,
        benefitType: e.benefitType,
        linkedMenuIds: [...e.linkedMenuIds],
      })),
    },
    photos: {
      photos: sortByOrder(shop.photos).map((p) => ({ id: p.id, kind: p.kind, role: p.role, note: p.note, url: p.url })),
    },
    booking: {
      booking: { channel: shop.booking.channel, url: shop.booking.url, phone: shop.booking.phone },
      instagram: { handle: shop.instagram.handle, url: shop.instagram.url },
    },
    copy: {
      mood: shop.mood,
      avoidWords: [...shop.avoidWords],
      firstVisitFacts: {
        membershipPolicy: shop.firstVisitFacts.membershipPolicy,
        careBy: shop.firstVisitFacts.careBy,
        afterCare: shop.firstVisitFacts.afterCare,
        amenities: shop.firstVisitFacts.amenities,
        menWelcome: shop.firstVisitFacts.menWelcome,
      },
    },
    memo: { ownerMemo: shop.ownerMemo },
    updatedAt: shop.updatedAt,
  };
}
