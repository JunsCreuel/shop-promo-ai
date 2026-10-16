import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROMPT_IDS } from "@/lib/types";
import { GENERATED_HASHES, GENERATED_PROMPTS, P0_COMMON } from "./generated";
import { P0_COMMON as P0_FROM_INDEX, PROMPTS, promptVersionOf } from "./index";
import { parseEngineSpec, SPEC_PROMPT_IDS } from "./parseSpec";
import { contentHash, renderGenerated } from "./renderGenerated";
import { P0_VERSION, PROMPT_VERSIONS } from "./versions";

/**
 * 프롬프트가 문서(docs/design/engine-prompts.md)와 한 글자도 다르지 않은지 확인한다.
 * 실패하면: npx tsx scripts/extract-prompts.ts 로 generated.ts 를 다시 만들고, versions.ts 의 버전과 lock 을 고친다.
 */

const SPEC_PATH = path.join(process.cwd(), "docs/design/engine-prompts.md");
const GENERATED_PATH = path.join(process.cwd(), "src/lib/ai/prompts/generated.ts");
const markdown = readFileSync(SPEC_PATH, "utf8");
const spec = parseEngineSpec(markdown);

describe("문서 → generated.ts 가 그대로인지", () => {
  it("generated.ts 파일이 지금 문서로 다시 만든 결과와 같다", () => {
    expect(readFileSync(GENERATED_PATH, "utf8")).toBe(renderGenerated(spec));
  });

  it("P0 가 문서의 text 블록과 같다", () => {
    expect(P0_COMMON).toBe(spec.p0);
    expect(P0_FROM_INDEX).toBe(spec.p0);
    expect(P0_COMMON.startsWith("너는 한국의 에스테틱·피부관리 1인~소형 매장을 위한 홍보 글을 쓰는 카피라이터다.")).toBe(true);
    expect(P0_COMMON.endsWith("<params>에 계절이 없거나 비어 있으면 계절과 시기 표현을 쓰지 않는다.")).toBe(true);
  });

  it.each(SPEC_PROMPT_IDS)("%s 의 지시문·템플릿·스키마·호출 설정이 문서와 같다", (id) => {
    expect(GENERATED_PROMPTS[id].task).toBe(spec.prompts[id].task);
    expect(GENERATED_PROMPTS[id].userTemplate).toBe(spec.prompts[id].userTemplate);
    expect(GENERATED_PROMPTS[id].schema).toEqual(spec.prompts[id].schema);
    expect(GENERATED_PROMPTS[id].call).toEqual(spec.prompts[id].call);
    // 실제로 쓰는 설정(PROMPTS)도 같은 글을 쓴다
    expect(PROMPTS[id].task).toBe(spec.prompts[id].task);
    expect(PROMPTS[id].dataTemplate + "\n\n" + PROMPTS[id].restTemplate).toBe(spec.prompts[id].userTemplate);
    expect(PROMPTS[id].schema).toEqual(spec.prompts[id].schema);
  });

  it("모든 PromptId 에 설정이 있다", () => {
    expect([...SPEC_PROMPT_IDS].sort()).toEqual([...PROMPT_IDS].sort());
  });
});

describe("호출 설정 (문서 '호출 설정' 표)", () => {
  it("effort·max_tokens·스트리밍이 표와 같다", () => {
    expect(PROMPTS.P1).toMatchObject({ effort: "medium", maxTokens: 16000, stream: false, largeInput: { overSlots: 30, maxTokens: 64000 } });
    expect(PROMPTS.P2).toMatchObject({ effort: "low", maxTokens: 16000, stream: false });
    expect(PROMPTS.P3).toMatchObject({ effort: "low", maxTokens: 16000 });
    expect(PROMPTS["P3-1"]).toMatchObject({ effort: "medium", maxTokens: 16000 });
    expect(PROMPTS.P4).toMatchObject({ effort: "medium", maxTokens: 16000 });
    expect(PROMPTS["P5.intro"]).toMatchObject({ effort: "medium", maxTokens: 16000 });
    expect(PROMPTS["P5.news"]).toMatchObject({ effort: "medium", maxTokens: 16000 });
    expect(PROMPTS.P6).toMatchObject({ effort: "medium", maxTokens: 16000 });
    expect(PROMPTS.P7).toMatchObject({ effort: "high", maxTokens: 64000, stream: true });
    expect(PROMPTS.P8).toMatchObject({ effort: "medium", maxTokens: 16000 });
    expect(PROMPTS.P9).toMatchObject({ effort: "low", maxTokens: 16000, dataTagName: "shop_data_full" });
    expect(PROMPTS.P10).toMatchObject({ effort: "low", maxTokens: 16000 });
  });

  it("P9 만 shop_data_full 을 쓴다", () => {
    for (const id of SPEC_PROMPT_IDS) {
      expect(PROMPTS[id].dataTagName).toBe(id === "P9" ? "shop_data_full" : "shop_data");
    }
  });

  it("작업 지시(system 블록 2)에는 변수가 없다 (캐시를 같이 쓰려면)", () => {
    for (const id of SPEC_PROMPT_IDS) expect(PROMPTS[id].task).not.toMatch(/\{\{/);
    expect(P0_COMMON).not.toMatch(/\{\{/);
  });

  it("사용자 메시지 템플릿의 변수가 문서 '입력 변수'와 맞다", () => {
    expect(PROMPTS.P1.restVariables).toEqual(["params", "locked_copy", "repair_reasons"]);
    expect(PROMPTS.P2.restVariables).toEqual([
      "params",
      "current_text",
      "nearby_copy",
      "target_event",
      "notice_input",
      "owner_request",
      "repair_reasons",
    ]);
    expect(PROMPTS.P9.restVariables).toEqual(["params", "output", "server_findings"]);
  });
});

describe("버전 (글이 바뀌면 버전도 올려야 함)", () => {
  it("P0 지문이 versions.ts 의 lock 과 같다", () => {
    expect(GENERATED_HASHES.P0).toBe(P0_VERSION.lock);
    expect(contentHash(spec.p0)).toBe(P0_VERSION.lock);
  });

  it.each(SPEC_PROMPT_IDS)("%s 지문이 versions.ts 의 lock 과 같다", (id) => {
    expect(GENERATED_HASHES[id]).toEqual(PROMPT_VERSIONS[id].lock);
  });

  it("promptVersion 모양: P0.v1+P1.v1", () => {
    expect(promptVersionOf("P1")).toBe("P0.v1+P1.v1");
    expect(promptVersionOf("P5.news")).toBe("P0.v1+P5.news.v1");
  });
});
