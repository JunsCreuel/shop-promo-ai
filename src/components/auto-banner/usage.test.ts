import { describe, expect, it } from "vitest";
import { sizeLabel } from "./options";
import { accountOf, makeUseLabel, remainLabel, usedTail } from "./usage";

/** 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, P-003 7장 대안 A) */
describe("이용 횟수 표시", () => {
  it("계정 가르기: 관리자 · 무료 체험 · 등급", () => {
    expect(accountOf({ plan: "pro", unlimited: true })).toBe("admin");
    expect(accountOf({ plan: "free", unlimited: false })).toBe("trial");
    expect(accountOf({ plan: "starter", unlimited: false })).toBe("paid");
    expect(accountOf(null)).toBeNull();
  });
  it("남은 양: 체험은 1건 / 다 씀, 등급은 새 홍보물 n건, 관리자는 없음", () => {
    expect(remainLabel("trial", 300)).toBe("무료 체험 1건");
    expect(remainLabel("trial", 0)).toBe("무료 체험 사용 완료");
    expect(remainLabel("paid", 1400)).toBe("새 홍보물 2건");
    expect(remainLabel("admin", 0)).toBeNull();
  });
  it("만들기 옆·버튼 꼬리에 크레딧 숫자가 없다", () => {
    expect(makeUseLabel("paid")).toBe("새 홍보물 1건 사용");
    expect(makeUseLabel("trial")).toBe("무료 체험 1건 사용");
    expect(makeUseLabel("paid", true)).toBe("새 홍보물 1건 + 시장 조사 1회 사용");
    expect(makeUseLabel("admin")).toBeNull();
    expect(usedTail("paid", "수정 1회")).toBe(" · 수정 1회 사용");
    expect(usedTail("admin", "수정 1회")).toBe("");
    for (const s of [
      makeUseLabel("paid", true),
      usedTail("trial", "1회"),
      remainLabel("paid", 650),
    ])
      expect(s).not.toMatch(/크레딧|\d{3}/);
  });
});

/** 2026-11-25 P-001 #28: 내 디자인에서 고친 디자인이 무엇을 고친 것인지 */
describe("고친 디자인 이름", () => {
  it("원본 비율로 상품 이름 + 고친 것", () => {
    expect(sizeLabel("px-1536x2048")).toBe("포스터 · 고친 것");
    expect(sizeLabel("px-2048x2048")).toBe("인스타 피드 · 고친 것");
    expect(sizeLabel("px-2048x1152")).toBe("웹 광고배너 · 고친 것");
    expect(sizeLabel("px-1000x300")).toBe("고친 디자인");
    expect(sizeLabel("a2")).toBe("포스터");
  });
});

/** P-008: 하루 상한으로 체험을 못 받은 계정(trial "waiting")은 "다 씀"이 아니라 마감으로 */
describe("체험 대기 표시", () => {
  it("대기 계정은 '오늘 무료 체험 마감', 받은 계정은 그대로", () => {
    expect(remainLabel("trial", 0, "waiting")).toBe("오늘 무료 체험 마감");
    expect(remainLabel("trial", 0, "granted")).toBe("무료 체험 사용 완료");
    expect(remainLabel("trial", 300, "granted")).toBe("무료 체험 1건");
    expect(remainLabel("paid", 1400, "waiting")).toBe("새 홍보물 2건");
  });
});
