/**
 * docs/design/engine-prompts.md 에서 프롬프트 글과 출력 스키마를 그대로 뽑아
 * src/lib/ai/prompts/generated.ts 를 만든다.
 *
 * 실행 (프로젝트 폴더에서): npx tsx scripts/extract-prompts.ts
 *   --check : 파일을 쓰지 않고, 지금 generated.ts 가 문서와 같은지만 확인한다 (다르면 종료 코드 1)
 *
 * 문서를 고쳤으면 이 스크립트를 다시 돌리고, src/lib/ai/prompts/versions.ts 의 버전을 올린다.
 * (src/lib/ai/prompts/prompts.fidelity.test.ts 가 둘 다 확인한다)
 */

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseEngineSpec, SPEC_PROMPT_IDS } from "../src/lib/ai/prompts/parseSpec";
import { renderGenerated } from "../src/lib/ai/prompts/renderGenerated";

function main() {
  const ROOT = process.cwd();
  const SPEC_PATH = path.join(ROOT, "docs/design/engine-prompts.md");
  const OUT_PATH = path.join(ROOT, "src/lib/ai/prompts/generated.ts");
  const spec = parseEngineSpec(readFileSync(SPEC_PATH, "utf8"));
  const output = renderGenerated(spec);
  if (process.argv.includes("--check")) {
    const current = readFileSync(OUT_PATH, "utf8");
    if (current !== output) {
      console.error("[extract-prompts] generated.ts 가 문서와 달라요. npx tsx scripts/extract-prompts.ts 로 다시 만드세요.");
      process.exit(1);
    }
    console.log("[extract-prompts] generated.ts 가 문서와 같아요.");
    return;
  }
  writeFileSync(OUT_PATH, output, "utf8");
  console.log(`[extract-prompts] ${path.relative(ROOT, OUT_PATH)} 를 만들었어요 (프롬프트 ${SPEC_PROMPT_IDS.length}개 + P0).`);
}

main();
