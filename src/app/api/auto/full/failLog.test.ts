import { describe, expect, it } from "vitest";
import { failLog, issueKind } from "./failLog";

// P-018 (2026-11-28 팀장): 422·오류 한 줄 로그 — 종류·개수만, 사장님 글·읽은 글·가게 이름 같은 값은 넣지 않는다
describe("failLog", () => {
  it("검사 줄은 종류로만 센다 (값은 버림)", () => {
    const line = failLog({
      stage: "text_check",
      uid: "abcdef123456",
      look: "bleed",
      aspect: "3:4",
      revise: false,
      tries: 2,
      checked: true,
      missing: ["솥골식당"],
      extraNumbers: ["3"],
      priceIssues: [
        "판매가 29,000원가 2번 나옴",
        "엉터리 줄: 부록하면 토링히",
        "넣지 않은 정보: 서울 강남구 테헤란로",
      ],
      refunded: true,
      refund: { credits: 0, ticket: true },
    });
    expect(line).toMatchObject({
      stage: "text_check",
      user: "abcdef",
      tries: 2,
      missing: 1,
      extraNumbers: 1,
      issues: { price_repeat: 1, stray_garbled: 1, stray_fact: 1 },
      refunded: true,
      refundTicket: true,
    });
    const text = JSON.stringify(line);
    for (const v of ["솥골식당", "29,000", "부록하면", "테헤란로", "abcdef123456"])
      expect(text).not.toContain(v);
  });

  it("오류는 외부 API 종류 이름과 숫자 상태만", () => {
    class ImageGenError extends Error {
      status = 429;
    }
    const line = failLog({
      stage: "error",
      uid: "u",
      look: "now",
      revise: true,
      err: new ImageGenError("fal 키 sk-secret 로 실패: 솥골식당"),
      refunded: false,
      refund: { credits: 150, ticket: false },
    });
    expect(line).toMatchObject({
      api: "ImageGenError",
      status: 429,
      refunded: false,
      refundCredits: 150,
    });
    expect(JSON.stringify(line)).not.toContain("sk-secret");
  });

  it("종류 이름", () => {
    expect(issueKind("판매가 9,000원에 줄이 그어짐")).toBe("price_struck");
    expect(issueKind("정가 12,000원에 줄이 없음")).toBe("was_no_strike");
    expect(issueKind("오늘만 특가가 3번 나옴")).toBe("repeat");
    expect(issueKind("지어 넣은 문구: 정성 가득")).toBe("stray_filler");
  });
});
