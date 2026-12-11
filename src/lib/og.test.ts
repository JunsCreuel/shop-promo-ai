import { afterEach, describe, expect, it, vi } from "vitest";
import { baseFromHeaders, configuredBase, ogFor } from "./og";

/** 공유 카드: 그림은 전체 주소로만, 주소를 모르면 그림을 빼고, 이상한 Host 는 믿지 않는다 */
describe("공유 미리보기 카드", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("주소가 있으면 og:image 를 전체 주소로", () => {
    const m = ogFor({ title: "PROMO", description: "설명", base: "https://promo.example" });
    expect(m.openGraph).toMatchObject({
      siteName: "PROMO",
      locale: "ko_KR",
      url: "https://promo.example/",
      images: [{ url: "https://promo.example/og.png", width: 1200, height: 630 }],
    });
    expect(m.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["https://promo.example/og.png"],
    });
  });

  it("주소를 모르면 그림 없이 제목·설명만", () => {
    const m = ogFor({ title: "PROMO", description: "설명", base: null });
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.twitter).toMatchObject({ card: "summary" });
  });

  it("APP_URL 이 있으면 그것을 먼저, 끝의 / 는 뗀다", () => {
    vi.stubEnv("APP_URL", "https://promo.example/");
    expect(configuredBase()).toBe("https://promo.example");
    expect(baseFromHeaders(new Headers({ host: "other.example" }))).toBe("https://promo.example");
  });

  it("APP_URL 이 없으면 요청 Host 로 (기본 https, localhost 는 http)", () => {
    vi.stubEnv("APP_URL", "");
    expect(
      baseFromHeaders(
        new Headers({ "x-forwarded-host": "shop.example, proxy", "x-forwarded-proto": "https" }),
      ),
    ).toBe("https://shop.example");
    expect(baseFromHeaders(new Headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
  });

  it("이상한 Host 는 믿지 않는다", () => {
    vi.stubEnv("APP_URL", "");
    expect(baseFromHeaders(new Headers({ host: "evil.example/<script>" }))).toBeNull();
    expect(baseFromHeaders(new Headers({}))).toBeNull();
  });
});
