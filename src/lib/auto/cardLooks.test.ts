import { describe, expect, it } from "vitest";
import { CARD_LOOKS, FULL_LOOK_LABELS, PHOTO_LOOKS } from "@/components/admin/fullDraft";
import { ALL_CUSTOMER_LOOKS } from "@/components/auto-banner/fullEngine";
import { FREE_LOOKS, fullPrompt } from "./fullRender";
import { isCardLook } from "./cardLooks";

/** 카드뉴스 새 엔진 — 정보형 (2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글"), 근거 docs/design/cardnews-refs/README.md 「카드뉴스 짜임 지침」 */
const base = {
  art: "collage" as const,
  industry: "korean restaurant",
  aspect: "4:5" as const,
  subject: "spicy pork stew",
};
const texts = ["국밥 더 맛있게 먹는 법 3가지", "#국밥 #겨울", "온기 식당"];

describe("카드뉴스 새 엔진 짜임 (정보형)", () => {
  it("넷 다 자유 지시문 · 사장님 사진을 받고, 손님 디자인 목록에는 없음 (관리자 시험만)", () => {
    for (const l of CARD_LOOKS) {
      expect(isCardLook(l)).toBe(true);
      expect(FREE_LOOKS).toContain(l);
      expect(PHOTO_LOOKS).toContain(l);
      expect(FULL_LOOK_LABELS[l]).toMatch(/^CN\d+ 카드뉴스/);
      expect(ALL_CUSTOMER_LOOKS as readonly string[]).not.toContain(l);
    }
  });
  it("지침대로: 표지 = 사진 꽉 + 왼쪽 아래 작은 제목(5~6%) · 안쪽 = 번호 소제목 + 작은 설명 + 팁 강조색 · 요약 = 점 목록 · 가게 장만 가게 이름", () => {
    const cover = fullPrompt({ ...base, texts, look: "cncover" });
    expect(cover).toMatch(/editorial Instagram card-news/);
    expect(cover).toMatch(/lower left[\s\S]*about 5-6% of the card height/);
    expect(cover).toMatch(/#국밥 #겨울/);
    expect(cover).toMatch(/No store name, no logo, no page number on this page/);
    const inner = fullPrompt({
      ...base,
      look: "cninner",
      texts: [
        "01. 국물부터 한 숟가락",
        "처음엔 아무것도 넣지 말고",
        "국물 맛을 먼저 봐요",
        "팁: 다대기는 반만",
      ],
    });
    expect(inner).toMatch(/about 4% of the card height/);
    expect(inner).toMatch(/about 2% of the card height/);
    expect(inner).toMatch(/"팁: 다대기는 반만" in one soft accent color/);
    const summary = fullPrompt({
      ...base,
      look: "cnsummary",
      texts: ["한 장 요약", "국물 먼저", "다대기 반만", "저장해 두고 다음에 써 보세요"],
    });
    expect(summary).toMatch(/starting with a small dot/);
    // 시험 1벌: 안쪽 장들이 표지 사진을 그대로 되풀이 → 표지 말고는 장마다 다른 장면
    expect(inner).toMatch(/This page has its own photograph, different from the cover/);
    expect(cover).not.toMatch(/This page has its own photograph/);
    expect(summary).toMatch(/"저장해 두고 다음에 써 보세요" in one soft accent color/);
    expect(
      fullPrompt({ ...base, look: "cnshop", texts: ["온기 식당", "매일 아침 사골을 끓여요"] }),
    ).toMatch(
      /shop name "온기 식당"[\s\S]*appears exactly once[\s\S]*No hashtags[\s\S]*no discount, no coupon/,
    );
  });
  it("홍보 말이 아닌 카드뉴스 첫 줄 · 쿠폰 · 가격표 · 할인 배지 · 이벤트 라벨 금지", () => {
    const p = fullPrompt({ ...base, texts, look: "cncover" });
    expect(p).toMatch(
      /page of a Korean Instagram card-news series \(editorial content people read and save, not an advertisement\)/,
    );
    // 카드뉴스 에이전트는 업종을 묻지 않는다 (대표 "카드뉴스인데 왜 가게를 물어봐") — 업종이 비면 "written by" 없이
    expect(fullPrompt({ ...base, industry: "", texts, look: "cncover" })).not.toMatch(
      /written by a/,
    );
    expect(p).not.toMatch(/Korean promotional image/);
    expect(p).toMatch(/coupons, price tags, discount badges, buttons or .event. labels/);
  });
  it("업종 규칙 · 업종 모델 · 크기 공통 줄 · 가게 이름 서명 없음, 만들지 말 것 · 포장 글자 금지 줄은 있음", () => {
    const p = fullPrompt({ ...base, texts, look: "cncover", industryId: "food" });
    expect(p).not.toMatch(/Color palette for this industry/);
    expect(p).not.toMatch(/once more as a small signature/);
    expect(p).toMatch(/Never: glossy or clay-like 3D objects/);
    expect(p).toMatch(/Products, packages and labels carry no readable words/);
    // 음식 실사 줄 · 주문한 것만 줄은 붙음 (업종 규칙 대신, 카드 시험 CN1: 찌개 표지에 주문에 없는 반찬 · 밥)
    expect(p).toMatch(/real photography/);
    expect(p).toMatch(/Draw only the dish the texts are about/);
    expect(fullPrompt({ ...base, texts, look: "cncover", industryId: "cafe" })).not.toMatch(
      /Draw only the dish the texts are about/,
    );
  });
  // P-031 ① 묶음: 안쪽 장은 표지를 따라 (참고 그림 순서 = 밑그림 → 사장님 사진 → 좋아한 그림 → 표지)
  it("묶음 표지 줄: 색 · 글꼴 · 톤을 맞추고 짜임 · 사진 · 글은 따라 하지 않음, 그림 순서대로 몇 번째인지", () => {
    const series = { image: "data:image/jpeg;base64,AAAA", colors: ["#AA2211", "#F2E8D5"] };
    const p = fullPrompt({ ...base, texts, look: "cninner", series });
    expect(p).toMatch(/The second image is the cover page of this same card-news series/);
    expect(p).toMatch(/Do not copy its layout, its photograph, its texts, numbers or logos/);
    expect(p).toMatch(/Colors of this series \(taken from its cover\): #AA2211, #F2E8D5/);
    expect(fullPrompt({ ...base, texts, look: "cninner", series, heroPhoto: true })).toMatch(
      /The third image is the cover page/,
    );
    const colorsOnly = fullPrompt({
      ...base,
      texts,
      look: "cninner",
      series: { colors: ["#AA2211"] },
    });
    expect(colorsOnly).not.toMatch(/cover page of this same card-news series/);
    expect(colorsOnly).toMatch(/Colors of this series/);
    expect(fullPrompt({ ...base, texts, look: "cninner" })).not.toMatch(/Colors of this series/);
  });
});
