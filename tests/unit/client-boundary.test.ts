import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 회귀 테스트 (2026-10-30): 서버 화면이 "use client" 파일의 함수·상수를 불러 쓰면 그 화면이 통째로 깨진다
 * ("내 디자인" 화면 오류 This page couldn't load 의 원인). 브라우저 전용 파일에서 가져와도 되는 것은 화면 부품(대문자로 시작)과 타입뿐.
 */

const ROOT = path.resolve(__dirname, "../../src");

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [p] : [];
  });
}

const files = walk(ROOT);
const isClient = (p: string) =>
  /^\s*["']use client["']/.test(fs.readFileSync(p, "utf8").slice(0, 400));
const clientFiles = new Set(files.filter(isClient).map((p) => p.replace(/\.(ts|tsx)$/, "")));

function resolve(spec: string, from: string): string | null {
  const base = spec.startsWith("@/")
    ? path.join(ROOT, spec.slice(2))
    : spec.startsWith(".")
      ? path.resolve(path.dirname(from), spec)
      : null;
  if (!base) return null;
  if (clientFiles.has(base)) return base;
  if (clientFiles.has(path.join(base, "index"))) return path.join(base, "index");
  return null;
}

describe("서버 파일이 브라우저 전용 파일의 함수·상수를 쓰지 않는다", () => {
  it("모든 서버 파일 확인", () => {
    const bad: string[] = [];
    for (const f of files) {
      if (isClient(f)) continue;
      const src = fs.readFileSync(f, "utf8");
      for (const m of src.matchAll(/import\s+(?!type\b)\{([^}]*)\}\s+from\s+["']([^"']+)["']/g)) {
        if (!resolve(m[2], f)) continue;
        const names = m[1]
          .split(",")
          .map((n) => n.trim())
          .filter((n) => n && !n.startsWith("type "))
          .map((n) => n.split(/\s+as\s+/)[0]);
        // 화면 부품(PascalCase)만 괜찮다. 함수(camelCase)·상수(UPPER_CASE)는 서버에서 부르면 깨진다
        const wrong = names.filter((n) => !/^[A-Z][a-z0-9]/.test(n) || /^[A-Z0-9_]+$/.test(n));
        if (wrong.length) bad.push(`${path.relative(ROOT, f)} ← ${m[2]}: ${wrong.join(", ")}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
