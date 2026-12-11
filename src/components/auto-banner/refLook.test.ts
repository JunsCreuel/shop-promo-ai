import { describe, expect, it } from "vitest";
import { checkRefLook, refWish } from "./refLook";

describe("참고 디자인 느낌", () => {
  it("느낌 말만 남기고 디자인 요청 한 줄로", () => {
    const look = checkRefLook({
      background: "어두운 단색 바탕",
      colors: "검정에 금색 포인트",
      lettering: "굵은 고딕 큰 제목",
      layout: "",
      mood: "고급스럽고 차분함",
    });
    expect(look).not.toBeNull();
    expect(refWish(look!)).toBe(
      "참고 디자인 느낌: 어두운 단색 바탕 · 검정에 금색 포인트 · 굵은 고딕 큰 제목 · 고급스럽고 차분함",
    );
  });

  it("그림 속 글 · 숫자 · 영문 · 상표를 옮긴 말은 버린다", () => {
    const look = checkRefLook({
      background: "밝은 바탕",
      colors: "빨강 한 가지",
      lettering: "'SALE' 큰 글씨",
      layout: "50% 숫자 크게",
      mood: "스타벅스 로고 느낌",
    });
    expect(look).toEqual({
      background: "밝은 바탕",
      colors: "빨강 한 가지",
      lettering: "",
      layout: "",
      mood: "",
    });
  });

  it("읽은 것이 둘 미만이면 없음", () => {
    expect(
      checkRefLook({ background: "밝은 바탕", colors: "", lettering: "", layout: "", mood: "" }),
    ).toBeNull();
    expect(checkRefLook(null)).toBeNull();
  });
});
