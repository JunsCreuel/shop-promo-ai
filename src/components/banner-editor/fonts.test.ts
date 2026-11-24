import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FONT_LABELS, fontFamilyOf } from "./fonts";

// 2026-11-24 사용자가 고른 글꼴 세트 (상업 사용·결과물 판매 가능, 한글 11,172자 모두 그려진 것만)
describe("홍보물 글꼴 세트", () => {
  const pub = (p: string) => join(process.cwd(), "public", p);
  it("편집기에서 마루 부리 · 나눔스퀘어 네오 · 손글씨 펜을 고를 수 있다", () => {
    expect(fontFamilyOf("maru", "")).toContain("MaruBuri");
    expect(fontFamilyOf("neo", "")).toContain("NanumSquareNeo");
    expect(fontFamilyOf("pen", "")).toContain("NanumPen");
    expect(FONT_LABELS.maru).toBe("마루 부리");
  });
  it("@font-face 가 가리키는 파일이 모두 있고, 라이선스 파일이 글꼴과 같이 있다", () => {
    const css = readFileSync(join(process.cwd(), "src", "app", "globals.css"), "utf8");
    const urls = [...css.matchAll(/url\("\/(fonts\/[^"]+)"\)/g)].map((m) => m[1]);
    expect(urls.length).toBe(11);
    for (const u of urls) expect(existsSync(pub(u)), u).toBe(true);
    for (const l of ["NAVER-font-license.txt", "NanumPen-OFL.txt", "Pretendard-OFL.txt", "GmarketSans-OFL.txt"]) expect(existsSync(pub(`fonts/licenses/${l}`)), l).toBe(true);
  });
});
