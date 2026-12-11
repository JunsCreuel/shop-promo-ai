import { describe, expect, it } from "vitest";
import { rendersLeftOf } from "./rendersLeft";

/**
 * P-008 R3 (2026-11-25 요금제팀 P-003): 쿠폰 칸이 0 이면 실패 칸 "다시 만들기" · "같은 내용으로 다시 만들기" · "다른 시안 2개"가 표시 없이 150씩 빠졌다.
 * 서버가 응답마다 새 홍보물 쿠폰의 남은 칸 수를 실어 화면이 누르기 전에 "1번 사용"을 붙일 수 있게 한다.
 */
const now = 1_000_000;
describe("새 홍보물 쿠폰의 남은 칸 수", () => {
  it("내 쿠폰이고 기한 안이면 남은 칸 수", () => {
    expect(rendersLeftOf({ uid: "u1", rendersLeft: 2, expiresAt: now + 1 }, "u1", now)).toBe(2);
  });
  it("남의 쿠폰 · 기한 지남 · 없음 · 블로그 사진 쿠폰은 0", () => {
    expect(rendersLeftOf({ uid: "u2", rendersLeft: 2, expiresAt: now + 1 }, "u1", now)).toBe(0);
    expect(rendersLeftOf({ uid: "u1", rendersLeft: 2, expiresAt: now - 1 }, "u1", now)).toBe(0);
    expect(rendersLeftOf(undefined, "u1", now)).toBe(0);
    expect(
      rendersLeftOf({ uid: "u1", rendersLeft: 5, use: "blog", expiresAt: now + 1 }, "u1", now),
    ).toBe(0);
  });
  it("음수·숫자 아님은 0", () => {
    expect(rendersLeftOf({ uid: "u1", rendersLeft: -1, expiresAt: now + 1 }, "u1", now)).toBe(0);
    expect(rendersLeftOf({ uid: "u1", expiresAt: now + 1 }, "u1", now)).toBe(0);
  });
});
