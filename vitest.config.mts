import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * 단위 테스트 설정 (npm test).
 * - 에뮬레이터 없이 도는 순수 함수 테스트만 둔다. (Firestore 를 쓰는 테스트는 e2e 로)
 * - 테스트 파일은 고치는 코드 옆에 둔다. 예: src/lib/db/slugs.test.ts
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" 는 Next.js 밖(테스트)에서 import 하면 오류를 내므로 빈 파일로 바꾼다.
      "server-only": fileURLToPath(new URL("./tests/unit/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
  },
});
