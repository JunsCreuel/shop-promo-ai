import { describe, expect, it } from "vitest";
import { serviceFacts } from "./agentTalk";
import {
  checkResultPlan,
  checkTarget,
  nearBox,
  nextLines,
  planReply,
  type ResultRaw,
} from "./resultPlan";

const facts = serviceFacts();
const lines = ["온기국밥", "신메뉴 순대국밥", "순대국밥 9,000원", "12월 1일 출시"];
const raw = (o: Partial<ResultRaw>): ResultRaw => ({
  kind: "edit",
  reply: "",
  changes: [],
  add: [],
  instruction: "",
  size: "",
  ...o,
});
const check = (text: string, o: Partial<ResultRaw>, sizes: string[] = ["1:1", "4:5"]) =>
  checkResultPlan(raw(o), { text, lines, sizes, owners: [text], facts });

describe("checkResultPlan — 결과 뒤 대화 검사 (2026-12-03)", () => {
  it("사장님이 말한 가격으로 그 줄만 바꾼다", () => {
    const p = check("가격 9500원으로 바꿔 줘", {
      changes: [{ from: "순대국밥 9,000원", to: "순대국밥 9,500원" }],
      reply: "가격을 9,500원으로 바꿀게요.",
    });
    expect(p.kind).toBe("edit");
    expect(p.changes).toEqual([{ from: "순대국밥 9,000원", to: "순대국밥 9,500원" }]);
    expect(p.reply).toBe("가격을 9,500원으로 바꿀게요.");
  });
  it("지어낸 숫자 · 지어낸 낱말 · 시안에 없는 줄은 버린다", () => {
    expect(
      check("가격 좀 올려 줘", { changes: [{ from: "순대국밥 9,000원", to: "순대국밥 9,900원" }] })
        .changes,
    ).toEqual([]);
    expect(
      check("더 맛있어 보이게", {
        changes: [{ from: "신메뉴 순대국밥", to: "겨울 한정 순대국밥" }],
      }).changes,
    ).toEqual([]);
    expect(check("가격 9500원", { changes: [{ from: "없는 줄", to: "9,500원" }] }).changes).toEqual(
      [],
    );
  });
  it("할 일이 비면 답만 (chat)", () => {
    expect(
      check("가격 좀 올려 줘", { changes: [{ from: "순대국밥 9,000원", to: "순대국밥 9,900원" }] })
        .kind,
    ).toBe("chat");
  });
  it("줄 빼기 · 사장님 말 그대로 더하기 · 모양 지시", () => {
    const p = check("출시 날짜 빼고 주차 가능 넣어 주고 배경 밝게", {
      changes: [{ from: "12월 1일 출시", to: "" }],
      add: ["주차 가능", "맛집 인정"],
      instruction: "배경을 더 밝게",
    });
    expect(p.changes).toEqual([{ from: "12월 1일 출시", to: "" }]);
    expect(p.add).toEqual(["주차 가능"]);
    expect(p.instruction).toBe("배경을 더 밝게");
    expect(nextLines(lines, p)).toEqual([
      "온기국밥",
      "신메뉴 순대국밥",
      "순대국밥 9,000원",
      "주차 가능",
    ]);
  });
  it("모양 지시에 사장님이 안 쓴 숫자가 있으면 지시는 버린다", () => {
    expect(check("가격 글씨 크게", { instruction: "가격 글씨를 3배로" }).instruction).toBe("");
  });
  it("크기는 화면이 준 목록 안에서만", () => {
    expect(check("인스타 크기로도", { kind: "size", size: "1:1" }).size).toBe("1:1");
    expect(check("세로로 길게", { kind: "size", size: "21:9" }).kind).toBe("chat");
  });
  it("질문 · 잡담 · 더 보기는 고칠 값을 비운다", () => {
    const p = check("인쇄용은 뭐가 달라요?", {
      kind: "question",
      changes: [{ from: "온기국밥", to: "x" }],
      reply: "인쇄용은 12,900원이에요.",
    });
    expect(p).toMatchObject({ kind: "question", changes: [], add: [], instruction: "" });
    expect(p.reply).toContain("12,900원");
  });
  it("답이 비면 할 일에 맞는 우리 말", () => {
    expect(
      planReply({ kind: "more", reply: "", changes: [], add: [], instruction: "", size: "" }),
    ).toBe("다른 디자인으로 더 만들게요.");
    expect(
      planReply(
        { kind: "size", reply: "", changes: [], add: [], instruction: "", size: "1:1" },
        "인스타 피드 1:1",
      ),
    ).toBe("인스타 피드 1:1 크기로 다시 그릴게요.");
  });
});

describe("checkTarget (2026-12-07 글자 크기 미리보기)", () => {
  const lines = ["예뻐졌다 웰니스스튜디오", "65,000원"];
  it("시안 줄에 있는 글 · 그림 안 상자만", () => {
    expect(
      checkTarget({ text: "예뻐졌다 웰니스스튜디오", x: 60, y: 2, w: 35, h: 8 }, lines),
    ).toEqual({ text: "예뻐졌다 웰니스스튜디오", box: [60, 2, 35, 8] });
  });
  it("없는 글 · 빈 상자 · 그림 밖 상자는 버림", () => {
    expect(checkTarget({ text: "다른 가게", x: 1, y: 1, w: 10, h: 5 }, lines)).toBeUndefined();
    expect(checkTarget({ text: "", x: 0, y: 0, w: 0, h: 0 }, lines)).toBeUndefined();
    expect(checkTarget({ text: "65,000원", x: 90, y: 10, w: 30, h: 5 }, lines)).toBeUndefined();
  });
});

describe("누른 자리와 찾은 글 상자 (2026-12-07 시안을 누르면 고르는 카드)", () => {
  it("상자 안 · 가까운 곳은 받고, 먼 곳은 버린다 (잘못 찾은 글)", () => {
    expect(nearBox([10, 10, 30, 8], [20, 14])).toBe(true);
    expect(nearBox([10, 10, 30, 8], [44, 20])).toBe(true);
    expect(nearBox([10, 10, 30, 8], [80, 80])).toBe(false);
  });
});
