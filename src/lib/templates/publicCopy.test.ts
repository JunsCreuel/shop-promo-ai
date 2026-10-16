import { describe, expect, it } from "vitest";
import { landingCheckCopy } from "./checkCopy";
import { resolvePublicCopy } from "./publicCopy";
import { publishReadiness } from "./readiness";
import { adopted, fullSlots, makeLanding, makeShop, TEST_TODAY } from "./testFixtures";
import { buildLandingView, landingSlotsForShop } from "./view";

const shop = makeShop();
const slotDefs = landingSlotsForShop(shop, TEST_TODAY);

describe("공개 문구 고르기 (engine-prompts.md P1 공개 규칙)", () => {
  it("모두 채워져 있으면 모두 보이고 막는 칸이 없다", () => {
    const result = resolvePublicCopy(slotDefs, fullSlots());
    expect(result.blockers).toEqual([]);
    expect(result.hiddenBlocks).toEqual([]);
    expect(result.texts["faq1.question"]).toBe("회원권을 꼭 끊어야 하나요?");
    expect(result.items.map((i) => i.path)).toContain("event.e1.intro");
  });

  it("FAQ·장점 카드는 짝 중 하나라도 (확인 필요)면 짝째로 숨긴다", () => {
    const slots = { ...fullSlots(), "faq2.answer": adopted("(확인 필요)"), "benefit1.desc": adopted(" ( 확인  필요 ) ") };
    const result = resolvePublicCopy(slotDefs, slots);
    expect(result.texts["faq2.question"]).toBeUndefined();
    expect(result.texts["faq2.answer"]).toBeUndefined();
    expect(result.texts["benefit1.title"]).toBeUndefined();
    expect(result.texts["faq1.question"]).toBeDefined();
    expect(result.blockers).toEqual([]);
    expect(result.hiddenSlotIds).toEqual(expect.arrayContaining(["faq2.question", "faq2.answer", "benefit1.title", "benefit1.desc"]));
  });

  it("짝 중 하나가 비어 있어도 짝째로 숨긴다", () => {
    const slots = fullSlots();
    delete slots["faq3.answer"];
    const result = resolvePublicCopy(slotDefs, slots);
    expect(result.texts["faq3.question"]).toBeUndefined();
  });

  it("남은 FAQ 가 2쌍 미만이면 FAQ 블록 전체를 숨긴다", () => {
    const slots = { ...fullSlots(), "faq2.question": adopted("(확인 필요)"), "faq3.question": adopted("(확인 필요)") };
    const result = resolvePublicCopy(slotDefs, slots);
    expect(result.hiddenBlocks).toContain("faq");
    expect(result.texts["faq1.question"]).toBeUndefined();
  });

  it("추천 대상은 칸 하나씩 숨기고, 2개 미만이면 블록을 숨긴다", () => {
    const one = resolvePublicCopy(slotDefs, { ...fullSlots(), recommend3: adopted("(확인 필요)") });
    expect(one.texts.recommend1).toBeDefined();
    expect(one.texts.recommend3).toBeUndefined();
    const two = resolvePublicCopy(slotDefs, { ...fullSlots(), recommend2: adopted("(확인 필요)"), recommend3: adopted("") });
    expect(two.hiddenBlocks).toContain("recommend");
    expect(two.texts.recommend1).toBeUndefined();
  });

  it("숨길 수 없는 칸(첫 화면·메뉴 소개 등)이 (확인 필요)면 공개를 막고, 그 칸은 보이지 않는다", () => {
    const result = resolvePublicCopy(slotDefs, { ...fullSlots(), "hero.subcopy": adopted("(확인 필요)"), "menu.m2.intro": adopted("(확인 필요)") });
    expect(result.blockers.map((b) => b.slotId)).toEqual(["hero.subcopy", "menu.m2.intro"]);
    expect(result.texts["hero.subcopy"]).toBeUndefined();
  });

  it("지금 칸 목록에 없는 문구(지운 메뉴, 끝난 이벤트)는 쓰지 않는다", () => {
    const result = resolvePublicCopy(slotDefs, { ...fullSlots(), "menu.gone.intro": adopted("지운 메뉴"), "event.e2.intro": adopted("끝난 이벤트") });
    expect(result.texts["menu.gone.intro"]).toBeUndefined();
    expect(result.texts["event.e2.intro"]).toBeUndefined();
  });

  it("검사(P9)용 목록은 공개될 문구와 같다", () => {
    const slots = { ...fullSlots(), "faq2.answer": adopted("(확인 필요)") };
    const copy = landingCheckCopy(shop, makeLanding(slots), TEST_TODAY);
    expect(copy.map((c) => c.path)).not.toContain("faq2.question");
    expect(copy.find((c) => c.path === "hero.headline")).toEqual({ path: "hero.headline", text: "망원동 골목의 조용한 쉼", source: "ai" });
    expect(copy.every((c) => !("updatedAt" in c))).toBe(true);
  });
});

describe("공개 준비 (readiness)", () => {
  it("구독·이름·주소·(확인 필요) 칸은 공개를 막는다", () => {
    const noSlug = makeShop({ name: "" });
    const { view, publicCopy } = buildLandingView(noSlug, makeLanding({ ...fullSlots(), "hero.subcopy": adopted("(확인 필요)") }), { today: TEST_TODAY });
    const r = publishReadiness({ shop: noSlug, subscriptionUsable: false, publicCopy, view });
    expect(r.blockers.map((b) => b.id)).toEqual(["subscription", "name", "slug", "slot:hero.subcopy"]);
  });

  it("문제가 없으면 막는 것이 없고, 사진이 없으면 알려 준다", () => {
    const ready = { ...makeShop(), slug: "test-skin" };
    const { view, publicCopy } = buildLandingView(ready, makeLanding(fullSlots()), { today: TEST_TODAY });
    const r = publishReadiness({ shop: ready, subscriptionUsable: true, publicCopy, view });
    expect(r.blockers).toEqual([]);
    expect(r.warnings.map((w) => w.id)).toEqual(["photos"]);
  });
});
