import { describe, expect, it } from "vitest";
import { resolveActs, workLines } from "./acts";

const one = [{ label: "시안1", id: "pA", title: "딸기 라떼 포스터" }];
const two = [...one, { label: "시안2", id: "pB", title: "케이크 예약 안내" }];

describe("owner acts", () => {
  it("short yes with one pending proof approves it", () => {
    const r = resolveActs([{ kind: "approve", proof: "", detail: "" }], one);
    expect(r).toEqual([{ kind: "approve", detail: "", proof: one[0] }]);
    expect(workLines(r)).toEqual(["확정: 딸기 라떼 포스터"]);
  });
  it("uses the proof label, or the card the owner answered", () => {
    expect(
      resolveActs([{ kind: "revise", proof: "시안 2", detail: "글씨 크게" }], two)[0].proof?.id,
    ).toBe("pB");
    expect(resolveActs([{ kind: "approve", proof: "", detail: "" }], two, "pA")[0].proof?.id).toBe(
      "pA",
    );
  });
  it("unknown proof among several becomes a question, not an approval", () => {
    expect(resolveActs([{ kind: "approve", proof: "", detail: "" }], two)).toEqual([
      { kind: "question", detail: "" },
    ]);
    expect(resolveActs([{ kind: "approve", proof: "", detail: "" }], [])).toEqual([
      { kind: "question", detail: "" },
    ]);
  });
  it("keeps several acts from one message", () => {
    const r = resolveActs(
      [
        { kind: "approve", proof: "시안1", detail: "" },
        { kind: "request", proof: "", detail: "같은 시안 인스타 정사각 크기" },
      ],
      one,
    );
    expect(workLines(r)).toEqual(["확정: 딸기 라떼 포스터", "제작: 같은 시안 인스타 정사각 크기"]);
  });
});
