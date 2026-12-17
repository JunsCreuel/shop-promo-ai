import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(process.cwd(), "desktop/src");
/** 문장으로 써도 되는 글: 오류와 할 일 · 묻는 말 · 로그인 안내 · 사장님께 보낼 메시지 */
const OK = /필요$|못했어요|주세요|[까세]요\?|로그인하면|만들 수 있어요|아니에요|없는 영상이에요|보내드려요\.$|확인 부탁드려요\.$/;
const lines = readdirSync(DIR)
  .filter((f) => /\.tsx?$/.test(f))
  .flatMap((f) =>
    readFileSync(join(DIR, f), "utf8")
      .replace(/\/\*[^]*?\*\//g, "")
      .split("\n")
      .map((l) => ({ f, l: l.replace(/(^|\s)\/\/.*$/, "") })),
  );

describe("프로그램 화면 글", () => {
  it("이름표 · 상태 · 목록은 문장으로 끝내지 않는다", () => {
    const bad = lines.flatMap(({ f, l }) => [...l.matchAll(/[^"`<>{}]*[가-힣](?:요|니다)[.?]?(?=\s*["`<{]|\s*$)/g)].map((m) => m[0].trim()).filter((t) => !OK.test(t)).map((t) => `${f}: ${t}`));
    expect(bad).toEqual([]);
  });
  it("쓰지 않기로 한 낱말이 없다", () => {
    expect(lines.filter(({ l }) => /까닭|살펴보|AI/.test(l.replace(/import .*/, ""))).map(({ f, l }) => `${f}: ${l.trim()}`)).toEqual([]);
  });
});
