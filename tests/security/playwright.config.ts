import { defineConfig } from "@playwright/test";
import base from "../../playwright.config";

/**
 * 보안 테스트 (모듈 S). 기본 설정(playwright.config.ts)에 테스트 폴더만 바꾼다.
 * 실행 (이미 켜진 서버에 붙을 때): E2E_PORT=3000 npx playwright test -c tests/security/playwright.config.ts
 */
export default defineConfig({ ...base, testDir: "." });
