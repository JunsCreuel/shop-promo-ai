import { describe, expect, it } from "vitest";
import { regionSchema } from "@/lib/types";
import {
  INSTAGRAM_CAPTION_MAX,
  buildInstagramCaption,
  buildPlaceNewsBody,
  charCount,
  formatHashtags,
  normalizeForPaste,
  parseHashtagInput,
} from "./captions";
import type { ContentShop } from "./types";

const shop: ContentShop = {
  id: "s1",
  name: "예시 피부관리실",
  category: "피부관리실",
  region: regionSchema.parse({ neighborhood: "성수동", station: "성수역", stationExit: "3번 출구" }),
  booking: { channel: "naverBooking", url: "https://example.com/booking", phone: "" },
  phone: "02-000-0000",
  hasSpaceInfo: true,
  menus: [],
  photos: [],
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
    },
  ],
};

describe("해시태그", () => {
  it("'#'·공백·문장부호를 빼고 중복 없이 이어 붙인다", () => {
    expect(formatHashtags(["#성수피부관리", "성수 피부관리", "수분관리!", "성수피부관리", ""])).toBe("#성수피부관리 #수분관리");
  });
  it("원장님이 쓴 글에서 해시태그 목록을 뽑는다", () => {
    expect(parseHashtagInput("#성수동피부관리실 #수분관리,가을피부관리  #수분관리")).toEqual(["성수동피부관리실", "수분관리", "가을피부관리"]);
  });
});

describe("normalizeForPaste", () => {
  it("줄바꿈 통일, 보이지 않는 글자 제거, 빈 줄은 하나까지", () => {
    expect(normalizeForPaste("첫 줄  \r\n\r\n\r\n\r\n둘째\u200B 줄\u202E\t끝 ")).toBe("첫 줄\n\n둘째 줄 끝");
  });
});

describe("buildInstagramCaption (모듈 A 의 블록 조립과 같은 모양)", () => {
  const draft = {
    topic: "eventPromo" as const,
    eventId: "e1",
    hook: "가을 피부, 요즘 어떠세요?  ",
    body: "건조한 계절이에요.\r\n천천히 쉬어 가세요.",
    bookingGuide: "예약은 프로필 링크의 네이버 예약에서 하실 수 있어요.",
    hashtags: ["예시피부관리실", "#성수 피부관리"],
  };

  it("hook → body → 이벤트 안내 → 예약 안내 → 가게 정보 → 해시태그 순서, 문단 사이는 빈 줄 하나", () => {
    const caption = buildInstagramCaption(shop, draft);
    const parts = caption.split("\n\n");
    expect(parts[0]).toBe("가을 피부, 요즘 어떠세요?");
    expect(parts[1]).toBe("건조한 계절이에요.\n천천히 쉬어 가세요.");
    expect(parts[2]).toContain("첫 방문 20% 할인");
    expect(parts[2]).toContain("1인 1회");
    expect(parts[3]).toBe("예약은 프로필 링크의 네이버 예약에서 하실 수 있어요.");
    expect(parts[4]).toContain("예시 피부관리실");
    expect(parts[4]).not.toContain("https://");
    expect(parts[5]).toBe("#예시피부관리실 #성수피부관리");
    expect(caption).not.toMatch(/ \n|\r/);
    expect(charCount(caption)).toBeLessThan(INSTAGRAM_CAPTION_MAX);
  });

  it("이벤트 주제가 아니면 혜택 블록을 붙이지 않는다", () => {
    const caption = buildInstagramCaption(shop, { ...draft, topic: "seasonalTip" });
    expect(caption).not.toContain("20%");
  });

  it("가게 데이터가 바뀌면 다시 조립한 캡션도 최신 값", () => {
    const changed = { ...shop, events: [{ ...shop.events[0], benefitText: "첫 방문 30% 할인" }] };
    expect(buildInstagramCaption(changed, draft)).toContain("첫 방문 30% 할인");
  });

  it("없는 이벤트 id 면 블록 없이", () => {
    expect(buildInstagramCaption(shop, { ...draft, eventId: "nope" })).not.toContain("20%");
  });

  it("공지 주제는 공지 날짜를 붙인다", () => {
    const caption = buildInstagramCaption(shop, {
      ...draft,
      topic: "notice",
      notice: { kind: "휴무", text: "쉬어 가요", startDate: "2026-10-26", endDate: null },
    });
    expect(caption).toContain("10월 26일");
  });
});

describe("buildPlaceNewsBody", () => {
  it("본문 아래에 이벤트 안내를 붙인다", () => {
    const body = buildPlaceNewsBody(shop, { body: "첫 방문 손님을 위한 소식이에요.", newsTopic: "event", eventId: "e1" });
    expect(body.startsWith("첫 방문 손님을 위한 소식이에요.\n\n")).toBe(true);
    expect(body).toContain("첫 방문 20% 할인");
  });
  it("공지는 날짜 블록을 붙인다", () => {
    const body = buildPlaceNewsBody(shop, {
      body: "이번 달 마지막 주 월요일은 쉬어 가요.",
      newsTopic: "notice",
      notice: { kind: "휴무", text: "쉬어 가요", startDate: "2026-10-26", endDate: null },
    });
    expect(body).toContain("10월 26일");
  });
});
