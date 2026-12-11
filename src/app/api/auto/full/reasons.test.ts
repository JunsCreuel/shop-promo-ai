import { describe, expect, it } from "vitest";
import { failReasons } from "./reasons";

// P-018 B10 (2026-11-28 팀장 점검): 실패한 시안에 손님도 짧은 까닭 종류를 본다
describe("failReasons", () => {
  const base = { checked: true, missing: [], extraNumbers: [], priceIssues: [] };

  it("점검 사례: 가게 이름이 다르게 그려짐 + 가격 두 번", () => {
    expect(
      failReasons(
        { ...base, missing: ["솥골식당"], priceIssues: ["판매가 29,000원가 2번 나옴"] },
        { shop: "솥골식당", price: "29,000원" },
      ),
    ).toEqual(["가게 이름 글자가 다르게 나왔어요", "가격이 두 번 나왔어요"]);
  });

  it("두 개까지, 같은 종류는 한 번", () => {
    const r = failReasons(
      {
        ...base,
        missing: ["2인 기준", "한 냄비"],
        extraNumbers: ["3"],
        priceIssues: ["지어 넣은 문구: 정성 가득"],
      },
      { shop: "솥골식당" },
    );
    expect(r).toEqual(["적은 글 일부가 빠졌어요", "적지 않은 문구가 들어갔어요"]);
  });

  it("글자를 못 읽었으면 그 까닭 하나", () => {
    expect(failReasons({ ...base, checked: false }, {})).toEqual(["글자를 확인하지 못했어요"]);
  });

  it("검사 줄 원문(읽은 글)은 내보내지 않는다", () => {
    const r = failReasons({ ...base, priceIssues: ["엉터리 줄: 부록하면 토링히"] }, {});
    expect(r.join("")).not.toContain("부록하면");
  });
});
