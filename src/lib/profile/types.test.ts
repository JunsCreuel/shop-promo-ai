import { describe, expect, it } from "vitest";
import { mergedProfile } from "./types";

// P-018 B11 (2026-11-28 팀장 점검): 만들기에서 적은 가게 이름이 마이페이지 가게 정보에 남지 않았다
describe("mergedProfile", () => {
  it("적은 칸은 덮어쓰고 빈 칸은 있던 값 그대로", () => {
    expect(
      mergedProfile(
        { name: "", phone: "051-000-0000", address: "부산" },
        { name: "솥골식당", phone: "", address: "" },
      ),
    ).toEqual({ name: "솥골식당", phone: "051-000-0000", address: "부산" });
  });
});
