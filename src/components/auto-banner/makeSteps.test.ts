import { describe, expect, it } from "vitest";
import { elapsedLabel, makeStages, makeSteps, type MakeInput } from "./makeSteps";

/**
 * 만드는 과정 보여 주기 (2026-11-19 사용자 "사진을 생성하는 과정이 직관적으로 보였으면, 소비자를 남게 하는 요소"):
 * 정해진 시간에 넘어가는 가짜 체크가 아니라 실제로 끝난 단계만 체크한다 — 입력이 같으면 단계도 같다.
 */
const base: MakeInput = {
  photos: 0,
  research: null,
  analyzing: true,
  analyzed: false,
  slots: null,
};
const states = (s: ReturnType<typeof makeSteps>) => s.map((x) => `${x.state}:${x.label}`);

describe("만드는 과정 단계", () => {
  it("만들기를 누른 직후: 받음 → 문구·배치 정하는 중 → 그리기 대기", () => {
    expect(states(makeSteps(base))).toEqual([
      "done:주문서 확인",
      "doing:문구와 배치를 정하는 중",
      "wait:디자인 작업",
    ]);
  });

  it("사진을 넣었으면 받은 장수를 같이, 시세 조사를 하면 그 단계가 끼어든다", () => {
    const s = makeSteps({ ...base, photos: 1, research: "loading", analyzing: false });
    expect(states(s)).toEqual([
      "done:주문서와 사진 1장 확인",
      "doing:주변 시세를 찾는 중",
      "wait:문구와 배치 정하기",
      "wait:디자인 작업",
    ]);
  });

  // P-013 기다림: 사진 먼저는 분석 → 사진 2장을 같은 패널에서 이어 보인다 (병렬 없이)
  it("사진 먼저: 문구·배치 다음에 사진 2장 단계가 이어진다", () => {
    const at = (photoSet: MakeInput["photoSet"]) =>
      states(makeSteps({ ...base, analyzing: false, analyzed: true, photoSet }));
    expect(at("loading")).toEqual([
      "done:주문서 확인",
      "done:문구와 배치를 정했어요",
      "doing:사진 2장 만드는 중",
      "wait:디자인 작업",
    ]);
    expect(at("done")).toEqual([
      "done:주문서 확인",
      "done:문구와 배치를 정했어요",
      "done:사진 2장 완성",
      "wait:디자인 작업",
    ]);
    expect(at("error")[2]).toBe("fail:사진을 만들지 못했어요");
    expect(at(null)).toEqual([
      "done:주문서 확인",
      "done:문구와 배치를 정했어요",
      "wait:디자인 작업",
    ]);
  });

  // P-018 B9: 손님이 사진·글을 고르는 동안은 "고르는 중" 차례 (시계는 MakeProgress 가 멈춰 둔다)
  it("고르는 중: 사진 다음에 손님 차례가 보이고, 그리기는 대기", () => {
    const s = states(
      makeSteps({ ...base, analyzing: false, analyzed: true, photoSet: "done", picking: "photo" }),
    );
    expect(s).toEqual([
      "done:주문서 확인",
      "done:문구와 배치를 정했어요",
      "done:사진 2장 완성",
      "ask:사진과 글 고르는 중",
      "wait:디자인 작업",
    ]);
    expect(
      states(makeSteps({ ...base, analyzing: false, analyzed: true, picking: "copy" }))[2],
    ).toBe("ask:들어갈 글 고르는 중");
  });

  it("그리는 중에는 장마다 상태와 진행 수", () => {
    const s = makeSteps({
      ...base,
      analyzing: false,
      analyzed: true,
      slots: [
        { name: "매거진 커버", state: "done" },
        { name: "감성 사진", state: "loading" },
        { name: "콜라주", state: "error" },
        { name: "사진 콜라주", state: "loading" },
      ],
    });
    expect(states(s)).toEqual([
      "done:주문서 확인",
      "done:문구와 배치를 정했어요",
      "doing:디자인 4가지 작업 중 (1/4)",
    ]);
    expect(states(s[2].sub ?? [])).toEqual([
      "done:매거진 커버 · 완성 · 가격·글자 확인",
      "doing:감성 사진 · 작업 중",
      "fail:콜라주 · 완성하지 못했어요",
      "doing:사진 콜라주 · 작업 중",
    ]);
  });

  it("다 끝나면 그리기도 끝, 전부 실패면 실패", () => {
    const done = makeSteps({
      ...base,
      analyzing: false,
      analyzed: true,
      slots: [
        { name: "a", state: "done" },
        { name: "b", state: "error" },
      ],
    });
    expect(done[2].state).toBe("done");
    expect(done[2].label).toBe("디자인 2가지 중 1가지 완성");
    const fail = makeSteps({
      ...base,
      analyzing: false,
      analyzed: true,
      slots: [{ name: "a", state: "error" }],
    });
    expect(fail[2].state).toBe("fail");
  });

  it("시세 조사가 잠겼거나 실패해도 만들기는 계속 (실패는 표시, 잠금은 숨김)", () => {
    expect(states(makeSteps({ ...base, research: "locked" }))).not.toContain(
      "fail:주변 시세를 찾지 못했어요",
    );
    expect(states(makeSteps({ ...base, research: "error" }))[1]).toBe(
      "fail:주변 시세를 찾지 못했어요",
    );
  });

  it("문구·배치를 정하지 못하면 그 단계가 실패로 보인다", () => {
    expect(states(makeSteps({ ...base, analyzing: false, planFailed: true }))[1]).toBe(
      "fail:문구와 배치를 정하지 못했어요",
    );
  });

  it("문구·배치를 정하지 못하면 디자인도 대기가 아니라 실패로 끝난다 (멈춘 것처럼 보이지 않게)", () => {
    expect(states(makeSteps({ ...base, analyzing: false, planFailed: true })).at(-1)).toBe(
      "fail:디자인을 시작하지 못했어요",
    );
  });

  it("걸린 시간 표시", () => {
    expect(elapsedLabel(0)).toBe("0:00");
    expect(elapsedLabel(12_400)).toBe("0:12");
    expect(elapsedLabel(65_000)).toBe("1:05");
  });
});

/** P-020 B: 기다리는 화면 위 세 칸 = 아래 단계를 셋으로 묶은 것 (따로 시간을 재지 않음) */
describe("기다리는 화면 세 칸 (글 쓰기 → 그림 그리기 → 가격·글자 검사)", () => {
  const stages = (i: MakeInput) => makeStages(makeSteps(i)).map((x) => `${x.state}:${x.label}`);
  it("누른 직후 = 글 쓰는 중, 나머지 대기", () => {
    expect(stages(base)).toEqual(["doing:글 쓰는 중", "wait:그림 그리기", "wait:가격·글자 검사"]);
  });
  it("사진 먼저: 사진 만드는 동안 그림 그리는 중, 고를 차례면 그 칸이 ask", () => {
    const a = { ...base, analyzing: false, analyzed: true };
    expect(stages({ ...a, photoSet: "loading" })[1]).toBe("doing:그림 그리는 중");
    expect(stages({ ...a, photoSet: "done", picking: "photo" })[1]).toBe("ask:사진 고르는 중");
    expect(stages({ ...a, picking: "copy" })[0]).toBe("ask:글 고르는 중");
  });
  it("그리는 동안: 첫 장이 검사를 통과해 오기 전엔 검사 대기, 오면 검사 중, 다 오면 검사 통과", () => {
    const a = { ...base, analyzing: false, analyzed: true };
    expect(
      stages({
        ...a,
        slots: [
          { name: "A", state: "loading" },
          { name: "B", state: "loading" },
        ],
      }),
    ).toEqual(["done:글 완성", "doing:그림 그리는 중", "wait:가격·글자 검사"]);
    expect(
      stages({
        ...a,
        slots: [
          { name: "A", state: "done" },
          { name: "B", state: "loading" },
        ],
      })[2],
    ).toBe("doing:검사 중");
    expect(
      stages({
        ...a,
        slots: [
          { name: "A", state: "done" },
          { name: "B", state: "error" },
        ],
      }),
    ).toEqual(["done:글 완성", "done:그림 완성", "done:검사 통과"]);
    expect(
      stages({
        ...a,
        slots: [
          { name: "A", state: "error" },
          { name: "B", state: "error" },
        ],
      }).map((x) => x.split(":")[0]),
    ).toEqual(["done", "fail", "fail"]);
  });
  it("글을 정하지 못하면 글 칸 실패, 뒤 칸은 시작하지 못함", () => {
    expect(
      stages({ ...base, analyzing: false, planFailed: true }).map((x) => x.split(":")[0]),
    ).toEqual(["fail", "fail", "fail"]);
  });
});
