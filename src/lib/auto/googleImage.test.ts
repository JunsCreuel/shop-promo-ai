import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/app", () => ({ applicationDefault: () => ({ getAccessToken: async () => ({ access_token: "t", expires_in: 3600 }) }) }));

const { googleImageBody, googleImageCostUsd, pickGoogleImage } = await import("./googleImage");

describe("구글 직접 연결 (나노 바나나 프로 = gemini-3-pro-image)", () => {
  it("요청: 그림들 먼저, 지시문 마지막, 그림만 받기, 비율·2K", () => {
    const b = googleImageBody("그려 줘", ["data:image/jpeg;base64,QUJD", "data:image/png;base64,REVG"], "3:4");
    expect(b.contents[0].parts).toEqual([{ inlineData: { mimeType: "image/jpeg", data: "QUJD" } }, { inlineData: { mimeType: "image/png", data: "REVG" } }, { text: "그려 줘" }]);
    expect(b.generationConfig).toMatchObject({ responseModalities: ["TEXT", "IMAGE"], candidateCount: 1, imageConfig: { aspectRatio: "3:4", imageSize: "2K" } });
  });
  it("data URL 이 아닌 그림은 받지 않는다", () => {
    expect(() => googleImageBody("x", ["https://example.com/a.jpg"], "1:1")).toThrow();
  });
  it("응답: 생각 중 그림은 건너뛰고 마지막 그림", () => {
    const res = {
      candidates: [
        {
          finishReason: "STOP",
          content: {
            parts: [
              { thought: true, inlineData: { mimeType: "image/png", data: "VEhJTks=" } },
              { text: "여기 있어요" },
              { inlineData: { mimeType: "image/png", data: "RklOQUw=" } },
            ],
          },
        },
      ],
    };
    expect(pickGoogleImage(res)?.toString()).toBe("FINAL");
  });
  it("그림이 없으면 null (안전 필터 등)", () => {
    expect(pickGoogleImage({ candidates: [{ finishReason: "IMAGE_SAFETY", content: { parts: [] } }] })).toBeNull();
    expect(pickGoogleImage({})).toBeNull();
  });
  it("원가: 입력 $2 · 글·생각 출력 $12 · 그림 출력 $120 (100만 토큰당), 2K 한 장 1120 토큰 = $0.134", () => {
    const usd = googleImageCostUsd({ promptTokenCount: 2000, candidatesTokenCount: 1120, thoughtsTokenCount: 300, candidatesTokensDetails: [{ modality: "IMAGE", tokenCount: 1120 }] });
    expect(usd).toBeCloseTo(0.004 + 0.1344 + 0.0036, 5);
    // 자세한 내역이 없으면 출력은 모두 그림으로 본다 (비싼 쪽)
    expect(googleImageCostUsd({ promptTokenCount: 0, candidatesTokenCount: 1120 })).toBeCloseTo(0.1344, 5);
  });
});
