/**
 * 테스트용 가게·문구 만들기 도우미 (테스트 파일에서만 import).
 */
import {
  landingContentSchema,
  shopSchema,
  type AdoptedText,
  type LandingContent,
  type Shop,
  type ShopInput,
} from "@/lib/types";

export const TEST_TODAY = "2026-10-16";

export function makeShop(overrides: Partial<ShopInput> = {}): Shop {
  return shopSchema.parse({
    id: "s1",
    ownerUid: "owner-1",
    name: "시험 피부관리실",
    tagline: "망원동 작은 관리실",
    region: { neighborhood: "망원동", station: "망원역", stationExit: "2번 출구" },
    address: "서울 마포구 망원동 1-1",
    phone: "02-111-2222",
    menus: [
      { id: "m1", name: "보습 관리", price: 80000, durationMin: 90, isSignature: true, order: 1 },
      { id: "m2", name: "등 관리", price: null, durationMin: null, order: 2 },
    ],
    events: [
      {
        id: "e1",
        title: "가을 이벤트",
        benefitText: "첫 방문 20% 할인",
        conditions: "1인 1회",
        target: "첫 방문 손님",
        startDate: "2026-10-01",
        endDate: "2026-10-31",
      },
      { id: "e2", title: "끝난 이벤트", startDate: "2026-01-01", endDate: "2026-01-31" },
    ],
    hours: { text: "평일 10:00~20:00", summary: "평일 저녁까지" },
    parking: "건물 뒤 주차",
    booking: { channel: "naverBooking", url: "https://booking.naver.com/x", phone: "" },
    templateId: "calm",
    ownerMemo: "SECRET-OWNER-MEMO",
    managerMemo: "SECRET-MANAGER-MEMO",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  });
}

export function adopted(
  text: string,
  source: "ai" | "owner" = "ai",
  updatedAt = "2026-10-16T01:00:00.000Z",
): AdoptedText {
  return { text, source, generationId: source === "ai" ? "g1" : null, updatedAt };
}

/** 모든 칸이 채워진 랜딩 문구 */
export function fullSlots(): Record<string, AdoptedText> {
  const texts: Record<string, string> = {
    "hero.headline": "망원동 골목의 조용한 쉼",
    "hero.subcopy": "원장이 처음부터 끝까지 직접 관리해요",
    "hero.ctaLabel": "네이버 예약하기",
    "benefit1.title": "원장 직접 관리",
    "benefit1.desc": "상담부터 마무리까지 원장이 직접 해요.",
    "benefit2.title": "권유 없는 상담",
    "benefit2.desc": "회원권 권유 없이 편하게 상담받으세요.",
    "benefit3.title": "개별 관리실",
    "benefit3.desc": "따로 나뉜 공간이라 조용해요.",
    recommend1: "조용히 쉬고 싶은 분",
    recommend2: "회원권이 부담스러운 분",
    recommend3: "관리 후 일정이 있는 분",
    "menu.m1.intro": "건조한 날 찾기 좋은 관리예요. 편히 쉬어 가세요.",
    "menu.m2.intro": "등이 무거운 분께 맞는 관리예요.",
    "event.e1.intro": "처음 오시는 분을 위한 이벤트예요",
    "faq1.question": "회원권을 꼭 끊어야 하나요?",
    "faq1.answer": "아니요, 원하시는 관리만 받으셔도 돼요.",
    "faq2.question": "원장님이 직접 하시나요?",
    "faq2.answer": "네, 원장이 직접 해요.",
    "faq3.question": "주차할 수 있나요?",
    "faq3.answer": "건물 뒤에 주차하실 수 있어요.",
    "location.guide": "망원역 2번 출구에서 가까워요",
    "closing.line": "편하게 들러 주세요",
  };
  return Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, adopted(v)]));
}

export function makeLanding(slots: Record<string, AdoptedText>): LandingContent {
  return landingContentSchema.parse({
    templateId: "calm",
    slots,
    updatedAt: "2026-10-16T01:00:00.000Z",
  });
}
