import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    // eslint-config-next 기본 제외 목록
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 테스트 결과·에뮬레이터 파일
    "test-results/**",
    "playwright-report/**",
    "blob-report/**",
    "coverage/**",
    "emulator-data/**",
  ]),
]);

export default eslintConfig;
