import { describe, expect, it } from "vitest";
import { CARD_LOOKS, FULL_LOOK_LABELS, PHOTO_LOOKS } from "@/components/admin/fullDraft";
import { ALL_CUSTOMER_LOOKS } from "@/components/auto-banner/fullEngine";
import { FREE_LOOKS, fullPrompt } from "./fullRender";
import { isCardLook } from "./cardLooks";

/** P-030 2단계 (2026-12-01 대표 레퍼런스 세트 카드뉴스 203장): 인스타 카드배너 새 엔진 짜임, 근거 docs/design/cardnews-refs/README.md */
const base = { art: "collage" as const, industry: "korean restaurant", aspect: "4:5" as const, subject: "spicy pork stew" };
const texts = ["신메뉴 출시", "얼큰 돼지김치찌개", "12월 5일부터", "온기 식당"];

describe("인스타 카드배너 새 엔진 짜임", () => {
  it("넷 다 자유 지시문 · 사장님 사진을 받고, 손님 디자인 목록에는 없음 (관리자 시험만)", () => {
    for (const l of CARD_LOOKS) {
      expect(isCardLook(l)).toBe(true);
      expect(FREE_LOOKS).toContain(l);
      expect(PHOTO_LOOKS).toContain(l);
      expect(FULL_LOOK_LABELS[l]).toMatch(/^CN\d 카드/);
      expect(ALL_CUSTOMER_LOOKS as readonly string[]).not.toContain(l);
    }
  });
  it("짜임마다 레퍼런스 분포의 자리: 표지 = 사진 꽉 + 왼쪽 아래 흰 제목 · 단색 + 상품 = 위 가운데 제목 · 혜택 = 흰 둥근 카드 세로 · 안쪽 = 왼쪽 정렬 목록", () => {
    const want: Record<string, RegExp> = {
      cncover: /fills the whole card edge to edge.*lower 35-40% darkens/,
      cnproduct: /Top center: the label text small as a kicker/,
      cnbenefit: /on its own white rounded card, stacked vertically/,
      cninner: /inner page[\s\S]*Left-aligned/,
    };
    for (const [look, re] of Object.entries(want)) expect(fullPrompt({ ...base, texts, look: look as "cncover" }), look).toMatch(re);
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
    expect(fullPrompt({ ...base, texts, look: "cncover", industryId: "cafe" })).not.toMatch(/Draw only the dish the texts are about/);
  });
  it("안쪽 장 번호는 넣을 글에 있을 때만 (글자 검사 새 숫자)", () => {
    expect(fullPrompt({ ...base, texts, look: "cninner" })).toMatch(/use a number only if it is in the given text/);
  });
  // P-031 ① 묶음: 안쪽 장은 표지를 따라 (참고 그림 순서 = 밑그림 → 사장님 사진 → 좋아한 그림 → 표지)
  it("묶음 표지 줄: 색 · 글꼴 · 톤을 맞추고 짜임 · 사진 · 글은 따라 하지 않음, 그림 순서대로 몇 번째인지", () => {
    const series = { image: "data:image/jpeg;base64,AAAA", colors: ["#AA2211", "#F2E8D5"] };
    const p = fullPrompt({ ...base, texts, look: "cninner", series });
    expect(p).toMatch(/The second image is the cover page of this same card-news series/);
    expect(p).toMatch(/Do not copy its layout, its photograph, its texts, numbers or logos/);
    expect(p).toMatch(/Colors of this series \(taken from its cover\): #AA2211, #F2E8D5/);
    expect(fullPrompt({ ...base, texts, look: "cninner", series, heroPhoto: true })).toMatch(/The third image is the cover page/);
    const colorsOnly = fullPrompt({ ...base, texts, look: "cninner", series: { colors: ["#AA2211"] } });
    expect(colorsOnly).not.toMatch(/cover page of this same card-news series/);
    expect(colorsOnly).toMatch(/Colors of this series/);
    expect(fullPrompt({ ...base, texts, look: "cninner" })).not.toMatch(/Colors of this series/);
  });
});

