import { describe, expect, it } from "vitest";
import { goneTokens, pushBody, PUSH_TOKEN } from "./pushText";

describe("사장님 앱 알림", () => {
  it("Expo 푸시 토큰만 받는다", () => {
    expect(PUSH_TOKEN.test("ExponentPushToken[abcDEF123_-xyz]")).toBe(true);
    expect(PUSH_TOKEN.test("ExpoPushToken[abcDEF123456]")).toBe(true);
    expect(PUSH_TOKEN.test("https://evil.example/x")).toBe(false);
    expect(PUSH_TOKEN.test("ExponentPushToken[a b]")).toBe(false);
  });
  it("알림 글은 한 줄로 줄인다", () => {
    expect(pushBody("딸기 라떼\n시안이   준비됐어요.")).toBe("딸기 라떼 시안이 준비됐어요.");
    expect(pushBody("가".repeat(100), 10)).toBe(`${"가".repeat(9)}…`);
  });
  it("앱을 지운 휴대폰 주소만 골라낸다", () => {
    expect(
      goneTokens([
        { status: "ok" },
        { status: "error", details: { error: "DeviceNotRegistered" } },
        { status: "error", details: { error: "MessageRateExceeded" } },
      ]),
    ).toEqual([1]);
  });
});

describe("알림 주소 받는 날", () => {
  it("공고한 뒤 시행일(한국 시간 0시)부터", async () => {
    const { pushOpen, PUSH_FROM } = await import("./pushText");
    expect(pushOpen(new Date(`${PUSH_FROM}T00:00:00+09:00`))).toBe(true);
    expect(pushOpen(new Date(Date.parse(`${PUSH_FROM}T00:00:00+09:00`) - 1))).toBe(false);
  });
});
