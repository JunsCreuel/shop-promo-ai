import { shopSchema, type Shop, type ShopInput } from "@/lib/types";

/**
 * 테스트용 가게 (scripts/seed.ts 의 "예시 피부관리실"과 같은 내용).
 * 단위 테스트만 쓴다. 실제 데이터가 아니다.
 */
export function exampleShop(overrides: Partial<ShopInput> = {}): Shop {
  return shopSchema.parse({
    id: "moda-example",
    ownerUid: "moda-owner",
    name: "예시 피부관리실",
    tagline: "성수동 골목 안 조용한 관리실",
    category: "피부관리실",
    region: {
      city: "서울",
      district: "성동구",
      neighborhood: "성수동",
      station: "성수역",
      stationExit: "3번 출구",
      landmark: "성수역에서 가까운 골목 안 건물",
      searchNames: ["서울숲"],
    },
    address: "서울 성동구 성수동 (예시 주소)",
    phone: "02-000-0000",
    intro:
      "성수동 골목 안에 있는 작은 피부관리실입니다. 원장이 상담부터 관리까지 직접 진행하고, 관리실마다 개별 공간이라 조용히 쉬어 가실 수 있어요.",
    strengths: ["원장 1인이 처음부터 끝까지 관리", "관리 전 꼼꼼한 상담", "관리실마다 개별 공간"],
    firstVisitFacts: {
      membershipPolicy: "회원권 권유 없음",
      careBy: "원장 직접 관리",
      afterCare: "관리 후 바로 메이크업 가능",
      amenities: "세안대, 파우더룸",
      menWelcome: "",
    },
    menus: [
      {
        id: "m1",
        name: "수분 진정 관리",
        description: "건조하고 예민해진 피부를 편안하게 가라앉히고 수분을 채워 주는 관리예요.",
        isSignature: true,
        price: 70000,
        durationMin: 60,
        order: 1,
      },
      { id: "m2", name: "각질 정돈 관리", description: "묵은 각질을 부드럽게 정돈하고 피부결을 매끄럽게 가꿔요.", price: 60000, durationMin: 50, order: 2 },
      { id: "m4", name: "원데이 클래식 관리", price: 50000, order: 4 },
    ],
    events: [
      {
        id: "e1",
        title: "가을 첫 방문 이벤트",
        benefitText: "첫 방문 20% 할인",
        conditions: "1인 1회, 다른 이벤트와 중복 적용 불가",
        target: "첫 방문 손님",
        startDate: "2026-10-01",
        endDate: "2026-11-30",
        active: true,
        benefitType: "discount",
        linkedMenuIds: ["m1"],
      },
    ],
    photos: [
      { id: "p1", kind: "interior", role: "hero", note: "창가 쪽 관리 베드", storagePath: "shops/x/photos/a.jpg", url: "https://example.com/a.jpg", order: 1 },
    ],
    hours: { text: "평일 10:00~21:00 · 일요일 휴무", summary: "평일 저녁까지 운영, 일요일 휴무" },
    parking: "건물 뒤 주차 가능",
    booking: { channel: "naverBooking", url: "https://example.com/booking", phone: "" },
    instagram: { handle: "example_skin", url: "" },
    mood: "차분한",
    avoidWords: ["저렴", "싸게"],
    brandColors: { primary: "#3A6757", accent: "#C9A27E" },
    templateId: "basic",
    plan: "lite",
    ownerMemo: "원장님 내부 메모 — 절대 프롬프트에 넣지 않음",
    managerMemo: "매니저 메모 — 절대 프롬프트에 넣지 않음",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  });
}

/** 정보가 거의 없는 가게 (정보 부족 시험용) */
export function emptyShop(overrides: Partial<ShopInput> = {}): Shop {
  return shopSchema.parse({
    id: "moda-empty",
    ownerUid: "moda-owner2",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  });
}
