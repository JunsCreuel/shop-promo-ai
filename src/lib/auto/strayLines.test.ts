import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("./analyze", () => ({ AUTO_MODEL: "test", getClient: () => ({ messages: { create } }) }));
vi.mock("./costMeter", () => ({ meterClaude: () => undefined }));

import { strayLines, strayProblems } from "./strayLines";

/** 2026-11-24 헬스 체크·가격 줄 · 헬스 인스타: 숫자 없는 엉터리 줄 · 지어낸 주소가 글자 검사를 통과했음 */
const GYM = ["회원권 할인", "회원권 3개월", "159,000원", "회원권 6개월", "279,000원", "등록하면 PT 1회 무료", "1월 2일 ~ 1월 31일", "단단 피트니스", "02-000-0000"];

describe("사장님이 적지 않은 줄 고르기", () => {
  it("엉터리 줄 · 지어낸 주소 · 구역 이름은 고르고, 사장님 글은 고르지 않는다", () => {
    const seen = ["회원권 할인", "✓ 부록하면 토링히", "회원권 3개월 159,000원", "회원권 6개월 279,000원", "이벤트 혜택", "단단 피트니스", "서울 강남구 테헤란로", "02-000-0000"];
    expect(strayLines(GYM, seen)).toEqual(["✓ 부록하면 토링히", "이벤트 혜택", "서울 강남구 테헤란로"]);
  });

  it("두 줄로 꺾인 글 · 띄어쓰기가 다른 글 · 기호만 붙은 글 · 취소선 표시는 사장님 글", () => {
    const seen = ["✓ 등록하면 PT", "1회 무료", "1월 2일~1월 31일", "단단피트니스", "~279,000원", "☎ 02-000-0000"];
    expect(strayLines(GYM, seen)).toEqual([]);
  });

  it("사장님 글에 낱말을 덧붙인 줄은 고른다", () => {
    expect(strayLines(GYM, ["등록하면 PT 1회 무료 이벤트 진행중"])).toEqual(["등록하면 PT 1회 무료 이벤트 진행중"]);
  });

  it("못 읽은 글자(?)가 있는 줄 · 숫자만 남는 줄 · 같은 줄 두 번은 고르지 않는다", () => {
    expect(strayLines(GYM, ["??? ??", "회원권 1?개월", "3개월 159,000원", "이벤트 혜택", "이벤트 혜택"])).toEqual(["이벤트 혜택"]);
  });
});

describe("적지 않은 줄 판단", () => {
  beforeEach(() => create.mockReset());
  const reply = (bad: { line: number; kind: string }[]) => ({ content: [{ type: "text", text: JSON.stringify({ bad }) }], stop_reason: "end_turn", usage: null });

  it("고를 줄이 없으면 글 AI 를 부르지 않는다", async () => {
    expect(await strayProblems(GYM, [])).toEqual([]);
    expect(create).not.toHaveBeenCalled();
  });

  it("엉터리 줄 · 넣지 않은 정보를 문제로 돌려준다", async () => {
    create.mockResolvedValue(reply([{ line: 1, kind: "garbled" }, { line: 3, kind: "fact" }]));
    expect(await strayProblems(GYM, ["✓ 부록하면 토링히", "이벤트 혜택", "서울 강남구 테헤란로"])).toEqual(["엉터리 줄: ✓ 부록하면 토링히", "넣지 않은 정보: 서울 강남구 테헤란로"]);
  });

  it("감성 문구 · 구역 이름뿐이면 통과", async () => {
    create.mockResolvedValue(reply([]));
    expect(await strayProblems(GYM, ["새해엔 단단하게", "이벤트 혜택"])).toEqual([]);
  });

  it("판단하지 못하면 통과시키지 않는다 (글자 검사 없이 통과 금지)", async () => {
    create.mockRejectedValue(new Error("network"));
    expect(await strayProblems(GYM, ["이벤트 혜택"])).toEqual(["적지 않은 줄을 검사하지 못함"]);
    create.mockResolvedValue({ content: [{ type: "text", text: "not json" }], stop_reason: "end_turn", usage: null });
    expect(await strayProblems(GYM, ["이벤트 혜택"])).toEqual(["적지 않은 줄을 검사하지 못함"]);
  });
});
