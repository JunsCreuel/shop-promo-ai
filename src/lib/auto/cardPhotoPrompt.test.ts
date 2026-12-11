import { describe, expect, it } from "vitest";
import { buildPrompt } from "./imageGen";
import { CARD_IMAGE_IDS } from "@/components/auto-banner/presets";

/**
 * P-006 2차 (2026-11-25 서비스기획팀 실제 세트 "온기 국밥집"): 표지 사진 맨 위 간판에 뜻 없는 큰 한글("잘욱 아감")과 가짜 간판 글자가
 * 그려져 배경으로 6장 모두에 보였다 → 카드뉴스 사진에는 간판·메뉴판·포스터·라벨 등 어떤 글자도 넣지 말라고 분명히 쓴다.
 */
const vars = {
  subject: "spicy Korean beef soup with rice",
  palette: ["warm beige"],
  mood: "warm",
  industry: "Korean restaurant",
};

describe("카드뉴스 사진 지시문: 글자·간판 금지", () => {
  it.each(CARD_IMAGE_IDS)("%s", (id) => {
    const p = buildPrompt(id, "portrait", vars);
    expect(p).toMatch(/no signboards/i);
    expect(p).toMatch(/no menu boards/i);
    expect(p).toMatch(/no letters or numbers in any language/i);
    // 2차 세트: 사진 속 X배너 거치대에 가짜 영문("SBAUIDE Sentlaut")
    expect(p).toMatch(/no banner stands/i);
  });

  it("카드뉴스가 아닌 배경 사진은 그대로 (이 문장을 넣지 않음)", () => {
    expect(buildPrompt("directors_cut", "portrait", vars)).not.toMatch(/no signboards/i);
  });
});
