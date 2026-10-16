import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * 화면 테스트(E2E) 설정. 실행: npm run test:e2e
 * (에뮬레이터 켜기 → 예시 데이터 넣기 → 개발 서버 켜기 → 테스트를 한 번에 함)
 *
 * 브라우저: 이 컴퓨터에는 /opt/pw-browsers 에 Chromium 이 미리 설치되어 있다.
 * Playwright 버전이 기대하는 빌드와 달라도 쓸 수 있게 실행 파일 경로를 직접 찾아 넘긴다.
 * ("playwright install" 은 하지 않는다.)
 */

const PORT = Number(process.env.E2E_PORT ?? 3100);

function findChromium(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? "/opt/pw-browsers";
  if (!fs.existsSync(root)) return undefined; // 없으면 Playwright 기본값
  const dirs = fs
    .readdirSync(root)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const dir of dirs) {
    const candidate = path.join(root, dir, "chrome-linux", "chrome");
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // 원장님은 주로 휴대폰으로 쓰므로 휴대폰 화면으로 테스트한다.
    ...devices["Pixel 7"],
    launchOptions: { executablePath: findChromium() },
  },
  webServer: {
    // 에뮬레이터 주소는 .env.development 와 firebase emulators:exec 가 넣어 준다.
    command: `npx next dev --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      // 시험용 매니저 이메일 2개를 더한다 (tests/e2e/auth.spec.ts: 이메일 인증 전/후 역할 확인).
      // seed 에는 없는 주소라서 테스트가 직접 가입한다.
      MANAGER_EMAILS: "manager@example.com,e2e-unverified-manager@example.com,e2e-verified-manager@example.com",
    },
  },
});
