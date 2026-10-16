/**
 * docs/design/engine-prompts.md 에서 프롬프트 글(지시문·사용자 메시지 템플릿)과 출력 스키마, 호출 설정을 뽑는다.
 *
 * - scripts/extract-prompts.ts 가 이 함수로 src/lib/ai/prompts/generated.ts 를 만든다.
 * - prompts.fidelity.test.ts 가 같은 함수로 문서를 다시 읽어 generated.ts 와 한 글자도 다르지 않은지 확인한다.
 *   (문서를 고치고 generated.ts 를 다시 만들지 않으면 테스트가 실패한다)
 *
 * 순수 함수다 (파일을 읽지 않음). 문서 글을 그대로 받는다.
 */

/** 문서의 "### P<번호>" 제목 */
export const SPEC_SECTION_IDS = ["P0", "P1", "P2", "P3", "P3-1", "P4", "P5", "P6", "P7", "P8", "P9", "P10"] as const;
export type SpecSectionId = (typeof SPEC_SECTION_IDS)[number];

/** 출력 스키마가 따로 있는 프롬프트 id (P5 는 intro·news 두 개) */
export const SPEC_PROMPT_IDS = ["P1", "P2", "P3", "P3-1", "P4", "P5.intro", "P5.news", "P6", "P7", "P8", "P9", "P10"] as const;
export type SpecPromptId = (typeof SPEC_PROMPT_IDS)[number];

export interface SpecCallSetting {
  /** 기본 effort */
  effort: string;
  /** 비교할 effort (참고용) */
  compareEffort: string;
  maxTokens: number;
  /** 언제나 스트리밍으로 부르는지 (P7) */
  stream: boolean;
  /** "칸 N개 초과는 스트리밍 M" (P1) */
  largeInput: { overSlots: number; maxTokens: number } | null;
  /** 표의 max_tokens 칸 원문 */
  maxTokensRaw: string;
}

export interface SpecPrompt {
  /** system 블록 2 (작업 지시) */
  task: string;
  /** 사용자 메시지 템플릿 ({{변수}} 포함) */
  userTemplate: string;
  /** 출력 JSON 스키마 */
  schema: Record<string, unknown>;
  call: SpecCallSetting;
}

export interface ParsedSpec {
  /** P0 공통 시스템 프롬프트 (system 블록 1) */
  p0: string;
  prompts: Record<SpecPromptId, SpecPrompt>;
}

interface CodeBlock {
  lang: string;
  /** 바로 앞의 굵은 글씨 이름표. 예: "작업 지시 (system 블록 2)" */
  label: string;
  body: string;
}

interface Section {
  id: SpecSectionId;
  blocks: CodeBlock[];
}

const SECTION_HEADING = /^### (P\d+(?:-\d+)?)\. /;

/** "### P1." 같은 제목으로 문서를 나누고, 각 부분의 코드 블록을 이름표와 함께 모은다. */
function readSections(markdown: string): Section[] {
  const lines = markdown.split("\n");
  const sections: Section[] = [];
  let current: Section | null = null;
  let label = "";
  let inBlock: { lang: string; label: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (inBlock) {
      if (line === "```") {
        current?.blocks.push({ lang: inBlock.lang, label: inBlock.label, body: inBlock.lines.join("\n") });
        inBlock = null;
      } else {
        inBlock.lines.push(line);
      }
      continue;
    }
    if (line.startsWith("## ") || line.startsWith("### ")) {
      const match = SECTION_HEADING.exec(line);
      const id = match?.[1] as SpecSectionId | undefined;
      current = id && (SPEC_SECTION_IDS as readonly string[]).includes(id) ? { id, blocks: [] } : null;
      if (current) sections.push(current);
      label = "";
      continue;
    }
    const bold = /^\*\*(.+)\*\*$/.exec(line.trim());
    if (bold) {
      label = bold[1];
      continue;
    }
    const fence = /^```(\w*)$/.exec(line);
    if (fence) {
      inBlock = { lang: fence[1], label, lines: [] };
    }
  }
  if (inBlock) throw new Error("[parseSpec] 닫히지 않은 코드 블록이 있어요.");
  return sections;
}

/** "### 호출 설정" 표를 읽는다. */
function readCallSettings(markdown: string): Record<string, SpecCallSetting> {
  const start = markdown.indexOf("### 호출 설정");
  if (start < 0) throw new Error("[parseSpec] '호출 설정' 표를 찾지 못했어요.");
  const rows = markdown.slice(start).split("\n").slice(1);
  const settings: Record<string, SpecCallSetting> = {};
  for (const row of rows) {
    if (row.startsWith("### ") || row.startsWith("## ")) break;
    const cells = row.split("|").map((c) => c.trim());
    // | P1 | medium | low | 16000(...) | 메모 |  → ["", "P1", "medium", "low", "16000(...)", "메모", ""]
    if (cells.length < 6 || !/^P\d+(-\d+)?$/.test(cells[1])) continue;
    const [, id, effort, compareEffort, maxTokensRaw] = cells;
    const stream = maxTokensRaw.startsWith("스트리밍");
    const firstNumber = /(\d+)/.exec(maxTokensRaw);
    if (!firstNumber) throw new Error(`[parseSpec] ${id} 의 max_tokens 를 읽지 못했어요: ${maxTokensRaw}`);
    const large = /칸 (\d+)개 초과는 스트리밍 (\d+)/.exec(maxTokensRaw);
    settings[id] = {
      effort,
      compareEffort,
      maxTokens: Number(firstNumber[1]),
      stream,
      largeInput: large ? { overSlots: Number(large[1]), maxTokens: Number(large[2]) } : null,
      maxTokensRaw,
    };
  }
  return settings;
}

function onlyBlock(section: Section, predicate: (b: CodeBlock) => boolean, what: string): CodeBlock {
  const found = section.blocks.filter(predicate);
  if (found.length !== 1) {
    throw new Error(`[parseSpec] ${section.id} 의 ${what} 블록이 ${found.length}개예요 (1개여야 함).`);
  }
  return found[0];
}

function parseSchema(block: CodeBlock, where: string): Record<string, unknown> {
  try {
    return JSON.parse(block.body) as Record<string, unknown>;
  } catch (err) {
    throw new Error(`[parseSpec] ${where} 스키마가 JSON 이 아니에요: ${(err as Error).message}`);
  }
}

export function parseEngineSpec(markdown: string): ParsedSpec {
  const sections = readSections(markdown.replace(/\r\n/g, "\n"));
  const byId = new Map(sections.map((s) => [s.id, s]));
  for (const id of SPEC_SECTION_IDS) {
    if (!byId.has(id)) throw new Error(`[parseSpec] '### ${id}.' 제목을 찾지 못했어요.`);
  }
  const calls = readCallSettings(markdown);

  const p0Section = byId.get("P0")!;
  const p0 = onlyBlock(p0Section, (b) => b.lang === "text", "P0 text").body;

  const prompts = {} as Record<SpecPromptId, SpecPrompt>;
  for (const id of SPEC_SECTION_IDS) {
    if (id === "P0") continue;
    const section = byId.get(id)!;
    const task = onlyBlock(section, (b) => b.lang === "text" && b.label.startsWith("작업 지시"), "작업 지시").body;
    const userTemplate = onlyBlock(
      section,
      (b) => b.lang === "text" && b.label.startsWith("사용자 메시지 템플릿"),
      "사용자 메시지 템플릿",
    ).body;
    const call = calls[id];
    if (!call) throw new Error(`[parseSpec] 호출 설정 표에 ${id} 가 없어요.`);

    if (id === "P5") {
      for (const sub of ["P5.intro", "P5.news"] as const) {
        const schemaBlock = onlyBlock(
          section,
          (b) => b.lang === "json" && b.label.startsWith("출력 JSON 스키마") && b.label.includes(`(${sub})`),
          `출력 JSON 스키마 (${sub})`,
        );
        prompts[sub] = { task, userTemplate, schema: parseSchema(schemaBlock, sub), call };
      }
      continue;
    }
    const schemaBlock = onlyBlock(
      section,
      (b) => b.lang === "json" && b.label.startsWith("출력 JSON 스키마"),
      "출력 JSON 스키마",
    );
    prompts[id as SpecPromptId] = { task, userTemplate, schema: parseSchema(schemaBlock, id), call };
  }
  return { p0, prompts };
}

/** 템플릿 안의 {{변수}} 이름 목록 (나온 순서, 중복 없음) */
export function templateVariables(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{\{([a-z_]+)\}\}/g)) {
    if (!names.includes(match[1])) names.push(match[1]);
  }
  return names;
}
