import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * 배포 후 사이트 점검 (스모크 테스트, 2026-10-30). 실제 사이트에 접속해 화면·API 가 서버 오류 없이 도는지 본다.
 * 실행: SMOKE_URL=https://사이트주소 [SMOKE_TEST_KEY=…] npx playwright test -c tests/smoke/playwright.config.ts
 * AI 는 부르지 않는다 (비용 없음). SMOKE_TEST_KEY 가 있으면 시험 계정으로 로그인한 화면까지 본다.
 * GitHub 에서는 .github/workflows/smoke.yml 이 main 배포 뒤·매일 아침·손으로 돌린다.
 */

function findChromium(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const root = "/opt/pw-browsers";
  if (!fs.existsSync(root)) return undefined;
  for (const dir of fs.readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const c = path.join(root, dir, "chrome-linux", "chrome");
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  expect: { timeout: 20_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.SMOKE_URL,
    ...devices["Desktop Chrome"],
    launchOptions: { executablePath: findChromium() },
  },
});
