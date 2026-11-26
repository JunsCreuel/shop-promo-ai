import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

import { countPickOnUse } from "./FullResults";

// 결과 화면 6-3 (P-013 ⑤): 칸을 누르지 않아도 첫 완성 칸이 크게 보여 바로 받을 수 있다 → 그때 퍼널 "고름"이 비지 않게 (팀장)
describe("다운로드·수정 때 퍼널 고름 세기", () => {
  it("직접 고른 칸이 없고 크게 보이던 칸이 완성이면 센다, 이미 골랐거나 떨어진 칸은 세지 않는다", () => {
    expect(countPickOnUse(null, "done")).toBe(true);
    expect(countPickOnUse(0, "done")).toBe(false);
    expect(countPickOnUse(null, "error")).toBe(false);
  });
});
