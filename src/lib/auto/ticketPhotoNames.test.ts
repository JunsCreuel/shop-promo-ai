import { describe, expect, it } from "vitest";
import { ticketPhotoPath, usableTicket } from "./ticketPhotoNames";

/** P-008 R2: 사진 먼저 사진을 쿠폰에 저장하는 자리와, 다시 줄 수 있는 쿠폰인지 */
describe("쿠폰 사진 저장 자리", () => {
  it("사람·쿠폰·순서로 나뉜 자리", () => {
    expect(ticketPhotoPath("u1", "abcdefghijklmnop", 0)).toBe(
      "tickets/u1/abcdefghijklmnop/photo-0.jpg",
    );
  });
  it("이상한 쿠폰 id 는 거절", () => {
    expect(() => ticketPhotoPath("u1", "../x", 0)).toThrow();
  });
  it("내 쿠폰 · 기한 안 · 새 홍보물 쿠폰만", () => {
    const now = 1000;
    expect(usableTicket({ uid: "u1", expiresAt: 2000 }, "u1", now)).toBe(true);
    expect(usableTicket({ uid: "u2", expiresAt: 2000 }, "u1", now)).toBe(false);
    expect(usableTicket({ uid: "u1", expiresAt: 500 }, "u1", now)).toBe(false);
    expect(usableTicket({ uid: "u1", expiresAt: 2000, use: "blog" }, "u1", now)).toBe(false);
    expect(usableTicket(undefined, "u1", now)).toBe(false);
  });
});
