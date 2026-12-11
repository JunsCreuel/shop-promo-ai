import { describe, expect, it } from "vitest";
import {
  askOf,
  chatTurns,
  currentTurn,
  exampleRows,
  guessSituation,
  situationChips,
  startExamples,
  refusesSituation,
  type ChatState,
} from "./chatFlow";
import { fillOf, menuExample, untouchedWord } from "../situationExamples";

const base: ChatState = {
  personal: false,
  brief: { industry: "", situation: "", content: "", extra: {} },
  name: "",
  photoCount: 0,
  skipped: new Set(),
};
const at = (s: ChatState) => currentTurn(chatTurns(s), s, null).id;

describe("대화 차례 (P-019)", () => {
  it("처음은 무엇을 알릴까요 → 업종 → 홍보 → 가게 이름 → 확인", () => {
    expect(at(base)).toBe("content");
    const wrote = { ...base, brief: { ...base.brief, content: "해물 순두부찌개 새로 나왔어요" } };
    expect(at(wrote)).toBe("industry");
    const food = { ...wrote, brief: { ...wrote.brief, industry: "food" as const } };
    expect(at(food)).toBe("situation");
    const sit = { ...food, brief: { ...food.brief, situation: "food-new" } };
    expect(at(sit)).toBe("name");
    expect(at({ ...sit, name: "든든 국밥" })).toBe("confirm");
  });

  it("가입 때 고른 업종 · 저장한 가게 이름은 묻지 않고 넘어간다 (이어서 만들기도 멈춘 차례부터)", () => {
    const known = {
      ...base,
      name: "든든 국밥",
      brief: { ...base.brief, industry: "food" as const, content: "점심 정식 8,000원" },
    };
    expect(at(known)).toBe("situation");
  });

  it("꼭 적을 상황 칸이 있으면 그 칸을 하나씩 묻고, 알릴 내용은 선택", () => {
    const s = {
      ...base,
      name: "든든 국밥",
      brief: { ...base.brief, industry: "food" as const, situation: "food-holiday" },
    };
    // 알릴 내용을 "따로 없어요"로 넘기면 쉬는 날을 묻는다
    const skipped = { ...s, skipped: new Set(["content" as const]) };
    expect(at(skipped)).toBe("extra:off");
    expect(askOf(currentTurn(chatTurns(skipped), skipped, null), skipped)).toBe(
      "쉬는 날은 어떻게 표기하길 원하시나요?",
    );
    expect(askOf({ id: "content" }, s)).toBe("추가를 원하시는 내용이 있나요?");
    expect(at({ ...skipped, brief: { ...skipped.brief, extra: { off: "12월 24일" } } })).toBe(
      "confirm",
    );
  });

  it("사람 소개는 사진을 묻는다", () => {
    const s = {
      ...base,
      name: "핏업 짐",
      brief: {
        ...base.brief,
        industry: "fitness" as const,
        situation: "fitness-staff",
        content: "새 트레이너",
      },
    };
    expect(chatTurns(s).map((t) => t.id)).toContain("photo");
    expect(at(s)).not.toBe("confirm");
    expect(at({ ...s, photoCount: 1, brief: { ...s.brief, extra: { name: "김하늘" } } })).toBe(
      "confirm",
    );
  });

  it("개인은 업종 · 홍보 없이 알릴 내용 → 이름 → 확인", () => {
    const p = { ...base, personal: true };
    expect(chatTurns(p).map((t) => t.id)).toEqual(["content", "name", "confirm"]);
    expect(askOf({ id: "name" }, p)).toBe("이름이나 활동명은 어떻게 표기하길 원하시나요?");
  });

  it("할인 · 시즌 홍보는 그리기 전에 혜택 · 기간을 묻고, '해당 없음'이면 넘어간다", () => {
    const s = {
      ...base,
      name: "예쁨 스튜디오",
      brief: {
        ...base.brief,
        industry: "skin" as const,
        situation: "skin-season",
        content: "연말 보습 관리",
      },
    };
    expect(at(s)).toBe("benefit");
    expect(askOf({ id: "benefit" }, s)).toBe("혜택은 어떻게 표기하길 원하시나요?");
    const told = { ...s, offer: { benefit: "20% 할인", period: "" } };
    expect(at(told)).toBe("period");
    expect(at({ ...told, skipped: new Set(["period" as const]) })).toBe("confirm");
    // 신메뉴 · 휴무처럼 혜택이 알맹이가 아닌 홍보는 묻지 않는다
    const fresh = { ...s, brief: { ...s.brief, industry: "food" as const, situation: "food-new" } };
    expect(chatTurns(fresh).map((t) => t.id)).not.toContain("benefit");
  });

  it("고치는 차례(바꾸기)가 있으면 그 차례가 지금 차례", () => {
    const done = {
      ...base,
      name: "든든 국밥",
      brief: {
        ...base.brief,
        industry: "food" as const,
        situation: "food-new",
        content: "해물 순두부찌개",
      },
    };
    expect(currentTurn(chatTurns(done), done, "industry").id).toBe("industry");
  });
});

describe("예시 줄 · 상황 칩", () => {
  it("업종을 알면 그 업종 예시만, 이번 달 추천부터, 예시 글이 있는 상황만", () => {
    const rows = exampleRows("food", 11);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.situation.industry === "food" && r.text)).toBe(true);
  });
  it("업종을 모르면 열린 업종 예시 (누르면 업종도 골라짐)", () => {
    const rows = exampleRows("", 11);
    expect(new Set(rows.map((r) => r.situation.industry)).size).toBe(rows.length);
  });
  it("상황 칩은 이번 달 추천이 앞", () => {
    const chips = situationChips("food", 12);
    expect(chips[0].why).toBeTruthy();
  });
  it("적은 글로 상황을 짐작만 한다", () => {
    expect(guessSituation("food", "12월 24일~26일 쉬어요")).toBe("food-holiday");
    expect(guessSituation("food", "회식 20명 예약 받아요")).toBe("food-group");
    expect(guessSituation("cafe", "크리스마스 케이크 예약")).toBe("cafe-order");
    expect(guessSituation("food", "")).toBeNull();
    expect(guessSituation("", "쉬어요")).toBeNull();
  });
});

describe("빈칸 채우기 (P-018 D1 · D2 · D3)", () => {
  it("신메뉴 예시 음식 = 상품 칸 견본 그림과 같은 해물 순두부찌개", () => {
    expect(fillOf("food-new").text).toContain("해물 순두부찌개");
  });
  it("메뉴 칸 자리 글은 고른 상황 예시, 없으면 업종 공통", () => {
    expect(menuExample("food-new", "food", "event")).toEqual({
      name: "해물 순두부찌개",
      price: "9000",
    });
    expect(menuExample("food-season", "food", "event").name).toBe("굴국밥");
    expect(menuExample(undefined, "food", "event").name).toBe("돼지국밥");
  });
  it("예시 낱말을 하나도 안 고쳤으면 첫 낱말을 짚고, 고쳤으면 넘어간다", () => {
    expect(untouchedWord("food-new", "해물 순두부찌개 새로 나왔어요")).toBe("해물 순두부찌개");
    expect(untouchedWord("food-new", "감자 닭볶음탕 새로 나왔어요")).toBeNull();
    expect(untouchedWord("food-lunch", "평일 점심 정식 9,000원 → 7,500원")).toBeNull();
    expect(untouchedWord("food-delivery", "배달 돼요")).toBeNull();
  });
});

describe("만들기 첫 화면 예시 문장 카드 (P-020 A)", () => {
  it("업종을 모르면 음식점 · 카페 · 헬스가 번갈아 6개", () => {
    const rows = startExamples("", 12);
    expect(rows).toHaveLength(6);
    expect(rows.slice(0, 3).map((r) => r.situation.industry)).toEqual(["food", "cafe", "fitness"]);
    expect(new Set(rows.map((r) => r.situation.id)).size).toBe(6);
  });
  it("업종을 알면 그 업종만, 예시 글이 있는 상황만", () => {
    const rows = startExamples("cafe", 12);
    expect(rows.length).toBeGreaterThanOrEqual(4);
    expect(rows.every((r) => r.situation.industry === "cafe" && r.text.length > 0)).toBe(true);
  });
});

/** P-029 A (2026-12-01 손님 시험) */
describe("가게 이름 · 원래 가격 (P-029 A)", () => {
  const ready = {
    ...base,
    brief: {
      ...base.brief,
      industry: "food" as const,
      situation: "food-new",
      content: "쯔유 오뎅탕",
    },
  };
  // 2026-12-04 "한 줄이면 끝까지": 저장한 이름은 묻지 않고 아는 정보 줄 · 확인 카드에 보여 준다
  it("저장한 가게 이름은 다시 묻지 않는다", () => {
    expect(at({ ...ready, name: "든든 국밥" })).toBe("confirm");
    expect(at({ ...ready, name: "" })).toBe("name");
  });
  it("할인 홍보인데 메뉴 가격이 비면 원래 가격을 묻는다", () => {
    const s = {
      ...ready,
      name: "든든 국밥",
      brief: { ...ready.brief, situation: "food-sale" },
      offer: { benefit: "3,000원 할인", period: "12월 한 달" },
      menu: { name: "김치찌개", price: "" },
    };
    expect(at(s)).toBe("price");
    expect(askOf({ id: "price" }, s)).toBe("김치찌개 원래 가격은 어떻게 표기하길 원하시나요?");
    expect(at({ ...s, menu: { name: "김치찌개", price: "9000" } })).toBe("confirm");
    // 할인이 아니면 묻지 않음
    expect(at({ ...s, offer: { benefit: "음료 증정", period: "12월 한 달" } })).toBe("confirm");
  });
});

describe("할인 짐작 (P-029 A 후속)", () => {
  it("글에 할인이 없으면 PT 할인을 골라 두지 않는다", () => {
    expect(guessSituation("fitness", "신규 등록하면 PT 2회 무료")).not.toBe("fitness-pt");
    expect(guessSituation("fitness", "PT 10회 30% 할인")).toBe("fitness-pt");
  });
});

describe("글과 맞지 않는 홍보는 받지 않는다 (2026-12-07 에스테틱 '두피관리 할인 안내 … 연말 할인 50%')", () => {
  const said = "두피관리 할인 안내. 기존가 13만원, 연말 할인 이벤트로 50% 할인해 65,000원";
  it("첫 방문 말이 없으면 첫 방문 할인이 아니고, 할인 글은 정보 안내가 아니다", () => {
    expect(refusesSituation("skin-welcome", said)).toBe(true);
    expect(refusesSituation("skin-tip", said)).toBe(true);
    expect(refusesSituation("skin-welcome", "첫 방문 고객 30% 할인")).toBe(false);
    expect(refusesSituation("cafe-tip", "원두 보관법: 밀폐 용기에")).toBe(false);
  });
  // 2026-12-08 에스테틱에 "관리 할인"이 생겨 할인 글은 시즌 관리보다 할인으로 (대표 "버튼 대신 문답")
  it("연말 할인은 관리 할인으로 짐작한다", () => {
    expect(guessSituation("skin", said)).toBe("skin-sale");
  });
});

describe('홍보는 문답으로 (2026-12-08 대표 "버튼 대신 문답")', () => {
  it("할인만 말한 글은 신규 출시 · 기념일 이벤트로 받지 않음", async () => {
    const { refusesSituation } = await import("./chatFlow");
    const said = "에스테틱 얼굴 관리 정가 8만원에서 64,000원으로 할인 포스터 만들어 줘";
    expect(refusesSituation("skin-new", said)).toBe(true);
    expect(refusesSituation("skin-anniversary", said)).toBe(true);
    expect(refusesSituation("skin-sale", said)).toBe(false);
    expect(refusesSituation("skin-new", "신규 수분 관리 출시")).toBe(false);
    expect(refusesSituation("food-new", "신메뉴 쯔유 오뎅탕")).toBe(false);
    expect(refusesSituation("skin-anniversary", "오픈 3주년 기념 할인")).toBe(false);
    expect(refusesSituation("skin-tip", "단골 고객 감사 마스크팩 증정")).toBe(true);
    expect(refusesSituation("skin-tip", "겨울철 피부 보습 관리 방법")).toBe(false);
  });
  it("에스테틱에 그냥 할인이 있음", async () => {
    const { situationById } = await import("../situations");
    expect(situationById("skin-sale")?.label).toBe("관리 할인");
  });
});
