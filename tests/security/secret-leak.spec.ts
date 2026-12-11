import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

/**
 * 비밀값이 브라우저 코드로 새지 않는지 (서버 없이 파일만 읽음).
 *
 * 1. 브라우저로 가는 코드("use client" 파일, src/components/** 전부)에서 process.env.XXX 를 쓰면
 *    XXX 는 NEXT_PUBLIC_ 로 시작해야 한다. (NODE_ENV 는 Next 가 바꿔 넣는 공개 값이라 허용)
 * 2. NEXT_PUBLIC_ 이름에 비밀처럼 보이는 단어(SECRET, PRIVATE, SERVICE_ACCOUNT, ANTHROPIC)가 있으면 안 된다.
 * 3. 서버 전용 모듈(firebase/admin, lib/env, lib/db, lib/security 의 서버 파일)을 "use client" 파일이 import 하면 안 된다.
 */

const SRC = path.join(process.cwd(), "src");

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name))
      out.push(full);
  }
  return out;
}

function isClientFile(file: string, source: string): boolean {
  if (file.startsWith(path.join(SRC, "components") + path.sep)) {
    // components 아래 서버 전용 파일(import "server-only")은 브라우저로 가지 않는다
    return !/^\s*import\s+["']server-only["']/m.test(source);
  }
  return /^\s*["']use client["']/m.test(source);
}

const ALLOWED_PUBLIC_ENV = new Set(["NODE_ENV"]);
const SECRET_WORDS = /SECRET|PRIVATE|SERVICE_ACCOUNT|ANTHROPIC|PASSWORD|TOKEN/;
const SERVER_ONLY_PACKAGES = [/["']firebase-admin/, /["']server-only["']/, /["']node:/];

/** "@/lib/x" → 그 파일의 내용 (없으면 null) */
function readAlias(spec: string): string | null {
  const base = path.join(SRC, spec.slice(2));
  for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
    if (fs.existsSync(candidate)) return fs.readFileSync(candidate, "utf8");
  }
  return null;
}

/** import 한 줄이 서버 전용 모듈을 부르는지: 패키지 이름이거나, 대상 파일 맨 위에 import "server-only" 가 있으면 */
function importsServerOnly(line: string): boolean {
  if (SERVER_ONLY_PACKAGES.some((re) => re.test(line))) return true;
  const spec = line.match(/from\s+["'](@\/[^"']+)["']/)?.[1];
  if (!spec) return false;
  const target = readAlias(spec);
  return target !== null && /^\s*import\s+["']server-only["']/m.test(target);
}

const files = listFiles(SRC).map((file) => ({ file, source: fs.readFileSync(file, "utf8") }));
const clientFiles = files.filter(({ file, source }) => isClientFile(file, source));

test("브라우저 코드는 NEXT_PUBLIC_ 환경 변수만 쓴다", () => {
  const problems: string[] = [];
  for (const { file, source } of clientFiles) {
    for (const match of source.matchAll(
      /process\.env\.([A-Z0-9_]+)|process\.env\[["']([A-Z0-9_]+)["']\]/g,
    )) {
      const name = match[1] ?? match[2];
      if (!name.startsWith("NEXT_PUBLIC_") && !ALLOWED_PUBLIC_ENV.has(name))
        problems.push(`${path.relative(process.cwd(), file)}: ${name}`);
    }
    if (/process\.env\s*\[(?!["'])/.test(source) || /\{\s*\.\.\.process\.env/.test(source)) {
      problems.push(
        `${path.relative(process.cwd(), file)}: process.env 를 통째로/변수 이름으로 읽음`,
      );
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
  expect(clientFiles.length).toBeGreaterThan(5);
});

test("NEXT_PUBLIC_ 이름에 비밀 같은 단어가 없다", () => {
  const problems: string[] = [];
  for (const { file, source } of files) {
    for (const match of source.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) {
      if (SECRET_WORDS.test(match[0]))
        problems.push(`${path.relative(process.cwd(), file)}: ${match[0]}`);
    }
  }
  for (const envFile of [".env.example", ".env.development"]) {
    const full = path.join(process.cwd(), envFile);
    if (!fs.existsSync(full)) continue;
    for (const match of fs.readFileSync(full, "utf8").matchAll(/^NEXT_PUBLIC_[A-Z0-9_]+/gm)) {
      if (SECRET_WORDS.test(match[0])) problems.push(`${envFile}: ${match[0]}`);
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test('"use client" 파일은 서버 전용 모듈을 import 하지 않는다', () => {
  const problems: string[] = [];
  for (const { file, source } of clientFiles) {
    // 여러 줄로 나뉜 import 도 잡는다 (import type 은 브라우저로 가지 않으므로 뺀다)
    for (const match of source.matchAll(/^\s*import\s+(?!type\b)[^;]*?["']([^"']+)["']/gm)) {
      const line = `from "${match[1]}"`;
      if (importsServerOnly(line))
        problems.push(`${path.relative(process.cwd(), file)}: ${match[1]}`);
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("dangerouslySetInnerHTML 을 쓰지 않는다 (사용자·AI 글은 글자로만)", () => {
  const problems = files
    .filter(({ source }) => /dangerouslySetInnerHTML/.test(source))
    .map(({ file }) => path.relative(process.cwd(), file));
  expect(problems, problems.join("\n")).toEqual([]);
});
