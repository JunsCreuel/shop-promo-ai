import { expect, it } from "vitest";
import { dropRetired } from "./retired";

it("예전 기본값과 같은 저장 글만 비우고, 사람이 고친 글은 그대로 둔다", () => {
  expect(dropRetired({ "home5.hero.line1": "내 가게 맞춤 마케팅 비서", "home5.hero.line2": " 프로모 ", "alley.sub": "홍보할 때가 되면 먼저 여쭤보고, 인스타부터 포스터까지 대신 올려드릴게요.", "alley.consult": "상담은 여기로", "faq.0.q": "프로모" })).toEqual({ "alley.consult": "상담은 여기로", "faq.0.q": "프로모" });
});
