import { describe, expect, it } from "vitest";
import { plan0 } from "@/lib/event/__fixtures__/plans";
import { CAPTION_MAX, firstLine, showcaseText } from "./card";

/** 첫 화면 예시 카드 글: 저장된 세트 기획 결과에서 그대로 꺼낸다 (새로 만들지 않음) */
describe("예시 카드 글", () => {
  it("피드 본문 A 의 첫 문장 + 네이버 상품명 + 이미지 큰 문구", () => {
    const p = plan0() as unknown as Record<string, Record<string, unknown>>;
    const t = showcaseText(p);
    expect(t).toEqual({ caption: "요즘 세안하고 나면 얼굴이 금방 당기지 않으세요?", productName: p.naver_booking.productName, headline: "건조한 날엔 수분부터" });
  });

  it("구분선 아래 정보 블록은 쓰지 않고, 길면 줄임표로 자른다", () => {
    expect(firstLine("짧은 첫 줄이에요. 둘째 문장\n\n━━━━━━━━━━\n가격 39,000원")).toBe("짧은 첫 줄이에요.");
    const long = firstLine("가".repeat(100));
    expect(Array.from(long)).toHaveLength(CAPTION_MAX);
    expect(long.endsWith("…")).toBe(true);
  });

  it("예전 세트(본문 하나 caption)도 쓰고, 큰 문구나 본문이 없으면 올리지 않는다", () => {
    expect(showcaseText({ ig_feed: { caption: "예전 본문이에요.", imageHeadline: "보습부터" } })?.caption).toBe("예전 본문이에요.");
    expect(showcaseText({ ig_feed: { captionA: "본문이에요." } })).toBeNull();
    expect(showcaseText({ ig_feed: { imageHeadline: "보습부터" } })).toBeNull();
    expect(showcaseText(undefined)).toBeNull();
  });
});
