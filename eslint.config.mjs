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
    // Claude 세션 작업 폴더(.claude/worktrees)·스킬 — 저장소 코드의 복사본이라 같이 검사하면 문제 수천 개로 부풀어 보인다
    ".claude/**",
    // 프로그램(desktop)이 만든 파일
    "desktop/dist/**",
    "desktop/release/**",
    "desktop/*.cjs",
  ]),
]);

export default eslintConfig;
