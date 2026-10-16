import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { keepCoveredChars, readFontCoverage } from "./fontCoverage";

const font = readFileSync(path.join(process.cwd(), "node_modules/pretendard/dist/public/static/Pretendard-Bold.otf"));
const coverage = readFontCoverage(font);

describe("Pretendard 에 들어 있는 글자", () => {
  it("한글·숫자·영문·자주 쓰는 기호는 있다", () => {
    for (const ch of ["가", "힣", "똠", "1", "A", "%", "~", "·", "※", "₩"]) expect(coverage.has(ch.codePointAt(0)!)).toBe(true);
  });
  it("이모지·한자는 없다 → 그리기 전에 뺀다 (구글 글꼴로 글이 새지 않게)", () => {
    expect(coverage.has("😀".codePointAt(0)!)).toBe(false);
    expect(coverage.has("美".codePointAt(0)!)).toBe(false);
    expect(keepCoveredChars("첫 방문 😀 이벤트 美", coverage)).toBe("첫 방문 이벤트");
  });
});
