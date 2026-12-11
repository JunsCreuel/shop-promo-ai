import { describe, expect, it } from "vitest";
import { fetchPageText, htmlToText, isBlockedIp, isNaverPlace } from "./fetchPage";

describe("가게 주소 읽기 보안", () => {
  it("내부·사설·예약 IP 는 막는다", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.16.0.1",
      "172.31.255.1",
      "192.168.0.10",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
    ]) {
      expect(isBlockedIp(ip), ip).toBe(true);
    }
  });
  it("공개 IP 는 통과", () => {
    for (const ip of ["8.8.8.8", "211.231.99.80", "172.32.0.1", "2001:4860:4860::8888"])
      expect(isBlockedIp(ip), ip).toBe(false);
  });
  it("이상한 주소는 열지 않는다", async () => {
    for (const u of [
      "file:///etc/passwd",
      "http://localhost/",
      "http://127.0.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "https://example.com:8080/",
      "http://user:pw@example.com/",
      "http://[::1]/",
    ]) {
      const r = await fetchPageText(u);
      expect(r.ok, u).toBe(false);
    }
  });
  it("네이버 플레이스는 열지 않는다", async () => {
    expect(isNaverPlace("https://m.place.naver.com/place/123")).toBe(true);
    expect(isNaverPlace("https://naver.me/abc")).toBe(true);
    expect(isNaverPlace("https://myshop.co.kr")).toBe(false);
    expect((await fetchPageText("https://naver.me/abc")).ok).toBe(false);
  });
  it("HTML 에서 글만 남긴다", () => {
    const { title, text } = htmlToText(
      '<html><head><title>라온 에스테틱</title><meta name="description" content="서면 1인 관리실"><script>alert(1)</script></head><body><p>수분관리 70,000원</p><style>p{}</style></body></html>',
    );
    expect(title).toBe("라온 에스테틱");
    expect(text).toContain("서면 1인 관리실");
    expect(text).toContain("수분관리 70,000원");
    expect(text).not.toContain("alert");
  });
});
