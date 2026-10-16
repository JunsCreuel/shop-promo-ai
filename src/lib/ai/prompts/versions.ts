import type { PromptId } from "@/lib/types";

/**
 * 프롬프트 버전 (생성 기록·aiUsage 의 promptVersion, schemaVersion).
 *
 * 문서(docs/design/engine-prompts.md)의 지시문이나 스키마를 고치면:
 *   1. npx tsx scripts/extract-prompts.ts 로 generated.ts 를 다시 만든다.
 *   2. 바뀐 작업의 version(지시문·템플릿) 또는 schemaVersion(스키마)을 올리고,
 *      lock 의 지문을 generated.ts 의 GENERATED_HASHES 값으로 바꾼다.
 *   (prompts.fidelity.test.ts 가 "글은 바뀌었는데 버전은 그대로"인 경우를 잡는다)
 *
 * engine-prompts.md "P0": 고칠 때는 버전을 올리고 샘플 가게로 전후를 비교한다.
 */

export const P0_VERSION = { version: "P0.v1", lock: "a7902741cd25ba97" } as const;

export interface PromptVersionLock {
  /** 지시문·사용자 메시지 템플릿 버전. 예: "P1.v1" */
  version: string;
  /** 출력 스키마 버전. 예: "P1.s1" */
  schemaVersion: string;
  lock: { task: string; userTemplate: string; schema: string };
}

export const PROMPT_VERSIONS: Record<PromptId, PromptVersionLock> = {
  P1: { version: "P1.v1", schemaVersion: "P1.s1", lock: { task: "562a21e2a5fdaa2c", userTemplate: "d6e6c88f6952fe22", schema: "5f3bc828758633d6" } },
  P2: { version: "P2.v1", schemaVersion: "P2.s1", lock: { task: "1701778e44987789", userTemplate: "f195ccc5d67d91ef", schema: "f70ed956f0486cfe" } },
  P3: { version: "P3.v1", schemaVersion: "P3.s1", lock: { task: "a14c6fe21e6c8c35", userTemplate: "c9380b5a1cc34670", schema: "ab86ee6f9e1bbe20" } },
  "P3-1": { version: "P3-1.v1", schemaVersion: "P3-1.s1", lock: { task: "f3da8945137842aa", userTemplate: "e35ba09454c04866", schema: "6fa5449d249c5164" } },
  P4: { version: "P4.v1", schemaVersion: "P4.s1", lock: { task: "4002e30395bbde81", userTemplate: "c273c24256157c39", schema: "9cf75ca8e8839a0c" } },
  // P5 는 지시문 하나를 intro·news 가 같이 쓰고, 스키마와 버전은 따로 둔다 (문서 P5 설명)
  "P5.intro": { version: "P5.intro.v1", schemaVersion: "P5.intro.s1", lock: { task: "8f501caaa74a4828", userTemplate: "e8014cb96950c23d", schema: "75894aa0cbc46dfd" } },
  "P5.news": { version: "P5.news.v1", schemaVersion: "P5.news.s1", lock: { task: "8f501caaa74a4828", userTemplate: "e8014cb96950c23d", schema: "895877eb808444b8" } },
  P6: { version: "P6.v1", schemaVersion: "P6.s1", lock: { task: "1c71f194a55d47c8", userTemplate: "7e006a51815e4221", schema: "c628e489b2f522c0" } },
  P7: { version: "P7.v1", schemaVersion: "P7.s1", lock: { task: "eed8b44982518ba8", userTemplate: "aab4f8a29f846104", schema: "f3bb3423d5859f54" } },
  P8: { version: "P8.v1", schemaVersion: "P8.s1", lock: { task: "8c77d47ba497d37f", userTemplate: "a037c7278c512a3e", schema: "fa5128e18b4465c9" } },
  P9: { version: "P9.v1", schemaVersion: "P9.s1", lock: { task: "2149edbdd96b74bd", userTemplate: "24d957f9f3130f4f", schema: "327bc5c660bfb7c4" } },
  P10: { version: "P10.v1", schemaVersion: "P10.s1", lock: { task: "b3d12df08f38fed6", userTemplate: "171fa543ee999515", schema: "2b22b8c69c32a93c" } },
};
