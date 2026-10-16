import { featureOfPrompt, type Effort, type FeatureId, type PromptId } from "@/lib/types";
import { GENERATED_PROMPTS, P0_COMMON } from "./generated";
import { templateVariables } from "./parseSpec";
import { P0_VERSION, PROMPT_VERSIONS } from "./versions";

/**
 * 작업별 프롬프트 설정 (engine-prompts.md 의 `PROMPTS` 설정).
 * 글·스키마·effort·max_tokens 는 문서에서 그대로 뽑은 generated.ts 에서 오고,
 * 버전은 versions.ts 에서 온다. 이 파일에서 글을 고치지 않는다.
 */

export { P0_COMMON };

export type JsonSchema = Record<string, unknown>;

/** user 블록 1 에 들어가는 가게 데이터 태그 이름 */
export type DataTagName = "shop_data" | "shop_data_full";

export interface PromptConfig {
  id: PromptId;
  feature: FeatureId;
  /** system 블록 2 (작업 지시). 변수 없음 → 같은 작업끼리 캐시를 같이 쓴다 */
  task: string;
  /** 사용자 메시지 템플릿 전체 */
  userTemplate: string;
  /** user 블록 1: 가게 데이터 태그 부분 (cache_control) */
  dataTemplate: string;
  /** user 블록 2: <params> 이후 나머지와 마지막 요청 한 줄 */
  restTemplate: string;
  dataTagName: DataTagName;
  /** 템플릿의 {{변수}} 이름 (가게 데이터 태그 제외) */
  restVariables: string[];
  schema: JsonSchema;
  effort: Effort;
  /** 기본 max_tokens (스트리밍 없이 16000, P7 은 64000) */
  maxTokens: number;
  /** 언제나 스트리밍으로 부르는지 */
  stream: boolean;
  /** P1: 칸이 이 수를 넘으면 스트리밍 + largeMaxTokens */
  largeInput: { overSlots: number; maxTokens: number } | null;
  /** 지시문 버전. 예: "P1.v1" */
  version: string;
  schemaVersion: string;
  /**
   * system 블록 1·2 의 캐시 TTL. 기본 5분.
   * 문서: 읽기가 거의 없는 작업이 한 시간에 3회 이상 불리면 블록 1·2 를 같이 "1h" 로 바꾼다.
   */
  systemCacheTtl: "5m" | "1h";
}

/** max_tokens 가 끝까지 안 나왔을 때 다시 시도하는 한도 (스트리밍) */
export const RETRY_MAX_TOKENS = 64000;
/** 이 값을 넘는 max_tokens 는 SDK 의 HTTP 시간 제한 때문에 스트리밍으로 부른다 */
export const NON_STREAMING_MAX_TOKENS = 16000;

const EFFORTS: readonly Effort[] = ["low", "medium", "high", "xhigh", "max"];

function splitTemplate(id: PromptId, template: string): { dataTemplate: string; restTemplate: string; dataTagName: DataTagName } {
  for (const tag of ["shop_data_full", "shop_data"] as const) {
    const open = `<${tag}>\n{{${tag}}}\n</${tag}>`;
    if (template.startsWith(open)) {
      const rest = template.slice(open.length);
      if (!rest.startsWith("\n\n")) throw new Error(`[prompts] ${id} 템플릿의 가게 데이터 태그 뒤에 빈 줄이 없어요.`);
      return { dataTemplate: open, restTemplate: rest.slice(2), dataTagName: tag };
    }
  }
  throw new Error(`[prompts] ${id} 템플릿이 가게 데이터 태그로 시작하지 않아요.`);
}

function buildConfig(id: PromptId): PromptConfig {
  const spec = GENERATED_PROMPTS[id];
  const versions = PROMPT_VERSIONS[id];
  const effort = spec.call.effort as Effort;
  if (!EFFORTS.includes(effort)) throw new Error(`[prompts] ${id} 의 effort 값이 이상해요: ${spec.call.effort}`);
  const { dataTemplate, restTemplate, dataTagName } = splitTemplate(id, spec.userTemplate);
  return {
    id,
    feature: featureOfPrompt(id),
    task: spec.task,
    userTemplate: spec.userTemplate,
    dataTemplate,
    restTemplate,
    dataTagName,
    restVariables: templateVariables(restTemplate),
    schema: spec.schema,
    effort,
    maxTokens: spec.call.maxTokens,
    stream: spec.call.stream,
    largeInput: spec.call.largeInput,
    version: versions.version,
    schemaVersion: versions.schemaVersion,
    systemCacheTtl: "5m",
  };
}

export const PROMPTS: Record<PromptId, PromptConfig> = {
  P1: buildConfig("P1"),
  P2: buildConfig("P2"),
  P3: buildConfig("P3"),
  "P3-1": buildConfig("P3-1"),
  P4: buildConfig("P4"),
  "P5.intro": buildConfig("P5.intro"),
  "P5.news": buildConfig("P5.news"),
  P6: buildConfig("P6"),
  P7: buildConfig("P7"),
  P8: buildConfig("P8"),
  P9: buildConfig("P9"),
  P10: buildConfig("P10"),
};

/** 생성 기록에 남기는 버전. 예: "P0.v1+P1.v1" */
export function promptVersionOf(id: PromptId): string {
  return `${P0_VERSION.version}+${PROMPTS[id].version}`;
}

export function schemaVersionOf(id: PromptId): string {
  return PROMPTS[id].schemaVersion;
}
