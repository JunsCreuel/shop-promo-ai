/**
 * 배너 테스트용 가게·문구 (테스트에서만 씀).
 */
import type { BannerCopyEntry, BannerSize, BannerType, Shop } from "@/lib/types";

const NOW = "2026-10-16T00:00:00.000Z";

export function makeShop(overrides: Partial<Shop> = {}): Shop {
  return {
    id: "s1",
    ownerUid: "u1",
    managerUid: null,
    slug: "s1",
    name: "예시 피부관리실",
    tagline: "성수동 골목 안 조용한 관리실",
    category: "피부관리실",
    region: { city: "서울", district: "성동구", neighborhood: "성수동", station: "성수역", stationExit: "3번 출구", landmark: "", searchNames: [] },
    address: "서울 성동구 (비밀 주소)",
    phone: "02-000-0000",
    intro: "",
    strengths: [],
    firstVisitFacts: { membershipPolicy: "", careBy: "", afterCare: "", amenities: "", menWelcome: "" },
    menus: [
      { id: "m1", name: "수분 진정 관리", description: "", isSignature: true, price: 70000, durationMin: 60, order: 1 },
      { id: "m2", name: "각질 정돈 관리", description: "", isSignature: false, price: 60000, durationMin: 90, order: 2 },
      { id: "m3", name: "등 관리", description: "", isSignature: false, price: null, durationMin: null, order: 3 },
    ],
    events: [
      {
        id: "e1",
        title: "가을 첫 방문 이벤트",
        benefitText: "첫 방문 20% 할인",
        conditions: "1인 1회, 다른 이벤트와 중복 적용 불가",
        conditionsShort: {},
        target: "첫 방문 손님",
        startDate: "2026-10-01",
        endDate: "2026-11-30",
        active: true,
        benefitType: "discount",
        linkedMenuIds: [],
      },
    ],
    photos: [{ id: "p1", kind: "interior", role: "hero", note: "창가", storagePath: "shops/s1/photos/a.jpg", url: "https://firebasestorage.googleapis.com/a.jpg", order: 1 }],
    hours: { text: "평일 10:00~21:00 · 일요일 휴무", summary: "" },
    parking: "",
    booking: { channel: "naverBooking", url: "https://example.com", phone: "" },
    instagram: { handle: "", url: "" },
    mood: "차분한",
    avoidWords: [],
    brandColors: null,
    templateId: "basic",
    status: "published",
    publishedAt: NOW,
    plan: "lite",
    ownerMemo: "원장님 비밀 메모",
    managerMemo: "매니저 비밀 메모",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

/** 크기 → 칸 → 글 로 채택 문구 만들기 */
export function makeEntry(
  bannerType: BannerType,
  targetId: string,
  texts: Partial<Record<BannerSize, Record<string, string>>>,
  extra: Partial<BannerCopyEntry> = {},
): BannerCopyEntry {
  const sizes: BannerCopyEntry["sizes"] = {};
  for (const [size, slots] of Object.entries(texts) as Array<[BannerSize, Record<string, string>]>) {
    sizes[size] = Object.fromEntries(
      Object.entries(slots).map(([slotId, text]) => [slotId, { text, source: "ai" as const, generationId: null, updatedAt: NOW }]),
    );
  }
  return {
    bannerType,
    targetId,
    photoId: "",
    notice: null,
    sizes,
    p9: { status: "none", checkedAt: null, generationId: null, confirmedIssueKeys: [] },
    updatedAt: NOW,
    ...extra,
  };
}
