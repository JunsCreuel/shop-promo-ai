import { describe, expect, it } from "vitest";
import type { Shop } from "@/lib/types";
import { shopSchema } from "@/lib/types";
import { missingCountBySection, missingInfoHints } from "./completeness";
import { toShopEditorData } from "./editorData";
import { euro, withJosa } from "./korean";
import { findMedicalTerms, replaceMedicalTerm } from "./medicalTerms";
import { menusSectionSchema, eventsSectionSchema, photosSectionSchema } from "./schemas";
import { buildSectionPatch } from "./sectionPatch";
import { numberedSlug, romanizeHangul, suggestSlugs } from "./slugSuggest";

function makeShop(overrides: Partial<Shop> = {}): Shop {
  return shopSchema.parse({
    id: "s1",
    ownerUid: "u1",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  });
}

describe("주소 추천", () => {
  it("한글을 로마자로 바꾼다", () => {
    expect(romanizeHangul("성수")).toBe("seongsu");
    expect(romanizeHangul("예시")).toBe("yesi");
    expect(romanizeHangul("abc 1")).toBe("abc 1");
  });
  it("업종 말은 짧은 영어로, 동네를 붙인 후보도 만든다", () => {
    expect(suggestSlugs({ name: "예시 피부관리실", neighborhood: "성수동" })).toEqual([
      "yesi-skin",
      "yesi-pibugwanrisil",
      "seongsu-yesi-skin",
      "yesi-skin-seongsu",
    ]);
  });
  it("규칙에 안 맞는 후보는 뺀다", () => {
    expect(suggestSlugs({ name: "" })).toEqual([]);
    expect(suggestSlugs({ name: "관리자 admin" }).every((s) => !s.includes("admin"))).toBe(true);
  });
  it("숫자 붙인 후보는 40자를 넘지 않는다", () => {
    expect(numberedSlug("a".repeat(40), 2)).toBe(`${"a".repeat(38)}-2`);
  });
});

describe("의료 표현 안내", () => {
  it("메뉴명·소개의 의료 표현과 바꿀 말을 찾는다", () => {
    const found = findMedicalTerms("여드름 치료 + 고주파 시술");
    expect(found.map((f) => f.term)).toEqual(["여드름 치료", "고주파", "시술"]);
    expect(found[0].replacement).toBe("트러블 피부 관리");
  });
  it("띄어쓰기가 달라도 찾고, 바꿀 말로 바꾼다", () => {
    const [finding] = findMedicalTerms("붓기제거 관리");
    expect(finding.matched).toBe("붓기제거");
    expect(replaceMedicalTerm("붓기제거 관리", finding)).toBe("가볍게 풀어 주는 느낌 관리");
  });
  it("'관리하는 동안' 같은 보통 말은 걸리지 않는다", () => {
    expect(findMedicalTerms("관리하는 동안 편안하게 쉬어 가세요")).toEqual([]);
    expect(findMedicalTerms("동안 피부 관리").map((f) => f.term)).toEqual(["동안 피부"]);
  });
});

describe("구역 저장 값 만들기 (buildSectionPatch)", () => {
  const current = makeShop({
    menus: [
      { id: "m1", name: "A", description: "", isSignature: false, price: 1000, durationMin: 30, order: 1 },
      { id: "m2", name: "B", description: "", isSignature: false, price: null, durationMin: null, order: 2 },
    ],
    events: [
      {
        id: "e1",
        title: "이벤트",
        benefitText: "",
        conditions: "1인 1회",
        conditionsShort: { square: "1인 1회" },
        target: "",
        startDate: null,
        endDate: null,
        active: true,
        benefitType: "other",
        linkedMenuIds: ["m1", "m2"],
      },
    ],
    photos: [
      { id: "p1", kind: "interior", role: "hero", note: "", storagePath: "shops/s1/photos/p1.jpg", url: "u1", order: 1 },
      { id: "p2", kind: "care", role: "other", note: "", storagePath: "shops/s1/photos/p2.jpg", url: "u2", order: 2 },
    ],
  });
  let n = 0;
  const fakeId = (prefix: string) => `${prefix}_new${++n}`;

  it("메뉴: 있는 id 는 그대로, 처음 보는 id 는 새로, 순서는 목록 순서", () => {
    const data = menusSectionSchema.parse({
      menus: [
        { id: "m2", name: "B", description: "", isSignature: true, price: 2000, durationMin: null },
        { id: "zzz", name: "C", description: "", isSignature: false, price: null, durationMin: null },
      ],
    });
    const patch = buildSectionPatch(current, "menus", data, fakeId);
    expect(patch.menus?.map((m) => [m.id, m.order])).toEqual([
      ["m2", 1],
      ["m_new1", 2],
    ]);
    // 지운 메뉴(m1)를 가리키던 이벤트 연결도 지운다. 조건 줄은 그대로.
    expect(patch.events?.[0].linkedMenuIds).toEqual(["m2"]);
    expect(patch.events?.[0].conditionsShort).toEqual({ square: "1인 1회" });
  });

  it("메뉴: 다른 구역 필드나 보호 필드는 만들지 않는다", () => {
    const data = menusSectionSchema.parse({ menus: [{ id: "m1", name: "A", description: "", isSignature: false, price: 1, durationMin: 1 }, { id: "m2", name: "B", description: "", isSignature: false, price: 1, durationMin: 1 }] });
    const patch = buildSectionPatch(current, "menus", data, fakeId);
    expect(Object.keys(patch)).toEqual(["menus"]);
  });

  it("이벤트: 조건 줄 보존, 없는 메뉴 연결은 버림", () => {
    const data = eventsSectionSchema.parse({
      events: [{ id: "e1", title: "이벤트", benefitText: "", conditions: "1인 1회", target: "", startDate: null, endDate: null, active: false, linkedMenuIds: ["m1", "ghost"] }],
    });
    const patch = buildSectionPatch(current, "events", data, fakeId);
    expect(patch.events?.[0]).toMatchObject({ id: "e1", active: false, linkedMenuIds: ["m1"], conditionsShort: { square: "1인 1회" } });
  });

  it("사진: 설명·순서만 바꾸고, 요청에 없는 사진은 지우지 않으며 모르는 id 는 무시", () => {
    const data = photosSectionSchema.parse({
      photos: [
        { id: "p2", kind: "care", role: "hero", note: "관리 장면" },
        { id: "ghost", kind: "care", role: "other", note: "" },
      ],
    });
    const patch = buildSectionPatch(current, "photos", data, fakeId);
    expect(patch.photos?.map((p) => [p.id, p.role, p.order, p.storagePath])).toEqual([
      ["p2", "hero", 1, "shops/s1/photos/p2.jpg"],
      ["p1", "other", 2, "shops/s1/photos/p1.jpg"],
    ]);
  });
});

describe("빠진 정보 안내", () => {
  it("빈 가게는 중요한 정보가 많이 빠졌다고 알려 준다", () => {
    const hints = missingInfoHints(toShopEditorData(makeShop()));
    const ids = hints.map((h) => h.id);
    expect(ids).toEqual(expect.arrayContaining(["name", "region", "intro", "menus", "photos", "contact", "firstVisit"]));
    expect(missingCountBySection(hints).basic).toBeGreaterThan(0);
  });
  it("가격이 없는 메뉴 수를 알려 준다", () => {
    const shop = makeShop({ menus: [{ id: "m1", name: "A", description: "설명", isSignature: true, price: null, durationMin: null, order: 1 }] });
    const hint = missingInfoHints(toShopEditorData(shop)).find((h) => h.id === "menuPrice");
    expect(hint?.label).toBe("가격이 없는 메뉴 1개");
  });
});

describe("화면에 보내는 값 (toShopEditorData)", () => {
  it("매니저 메모·주인 uid·저장 경로·조건 줄은 보내지 않는다", () => {
    const shop = makeShop({
      managerMemo: "매니저만",
      ownerMemo: "원장님 메모",
      managerUid: "m1",
      photos: [{ id: "p1", kind: "interior", role: "hero", note: "", storagePath: "shops/s1/photos/p1.jpg", url: "u", order: 1 }],
    });
    const json = JSON.stringify(toShopEditorData(shop));
    expect(json).not.toContain("매니저만");
    expect(json).not.toContain("ownerUid");
    expect(json).not.toContain("managerUid");
    expect(json).not.toContain("storagePath");
    expect(json).not.toContain("conditionsShort");
    expect(json).toContain("원장님 메모");
  });
});

describe("조사", () => {
  it("받침에 맞춰 붙인다", () => {
    expect(withJosa("가게 이름", "을/를")).toBe("가게 이름을");
    expect(withJosa("주소", "을/를")).toBe("주소를");
    expect(withJosa("메모", "은/는")).toBe("메모는");
    expect(euro("케어")).toBe("로");
    expect(euro("상담")).toBe("으로");
    expect(euro("트러블 피부 관리")).toBe("로");
    expect(euro("바디 관리실")).toBe("로");
  });
});
