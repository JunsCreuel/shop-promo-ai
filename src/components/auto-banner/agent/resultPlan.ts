import { checkReply } from "./agentTalk";
import { numbersIn, wordIn } from "./understandCheck";

/**
 * 결과 뒤 대화 (대화 에이전트 2단계, 2026-12-03 대표 "에이전트 고도화 작업 진행" — 2단계 = 결과 뒤 대화: 말로 수정 · 다른 크기 · 추가 세트).
 * 시안 아래 "디테일 수정"에 적은 말을 PROMO 가 읽고 할 일 하나를 고른다 → 화면은 무엇을 할지 카드로 보이고, 손님이 버튼을 눌러야 그린다(비용은 버튼에).
 * 이 파일은 서버(/api/auto/result-talk) · 화면이 같이 쓰는 순수 부분: 글 AI 결과 검사 · 고칠 글 만들기.
 */

/** edit = 글자 · 모양 고치기 / more = 다른 시안 더 / redo = 같은 내용으로 다시 / size = 다른 크기 / print = 인쇄용 고화질 받기 / question · chat = 답만 */
export type ResultKind = "edit" | "more" | "redo" | "size" | "print" | "question" | "chat";
export const RESULT_KINDS: readonly ResultKind[] = [
  "edit",
  "more",
  "redo",
  "size",
  "print",
  "question",
  "chat",
];
/** 서버 그리기 글 칸 규칙 (/api/auto/full revise.texts): 한 줄 40자 · 18줄 */
export const LINE_MAX = 40;
export const LINES_MAX = 18;

export type LineChange = { from: string; to: string };
/**
 * 글씨 크기를 바꿀 글과 그림 속 자리 (2026-12-07 대표 "폰트 크기를 정해서 몇 폰트를 쓰면 화면에 이 정도로 적용된다를 미리보기로"):
 * text = 지금 시안 줄 그대로, box = [x, y, w, h] (그림 너비 · 높이에 대한 0~100 비율)
 */
export type SizeTarget = { text: string; box: [number, number, number, number] };
export type ResultRaw = {
  kind: string;
  reply: string;
  changes: { from: string; to: string }[];
  add: string[];
  instruction: string;
  size: string;
  target?: { text: string; x: number; y: number; w: number; h: number };
};
export type ResultPlan = {
  kind: ResultKind;
  reply: string;
  changes: LineChange[];
  add: string[];
  instruction: string;
  size: string;
  target?: SizeTarget;
};

/** 크기 바꿀 글 검사: 시안 줄에 있는 글 · 그림 안 상자만 */
export function checkTarget(
  t: ResultRaw["target"],
  lines: readonly string[],
): SizeTarget | undefined {
  if (!t) return undefined;
  // 0~1 비율로 준 상자도 받는다 (글 AI 가 섞어 씀)
  if ([t.x, t.y, t.w, t.h].every((n) => Number.isFinite(n) && n <= 1))
    t = { ...t, x: t.x * 100, y: t.y * 100, w: t.w * 100, h: t.h * 100 };
  const text = norm(t.text).replace(/^["'“”‘’]+|["'“”‘’]+$/g, "");
  if (!text || !lines.some((l) => norm(l).includes(text) || text.includes(norm(l))))
    return undefined;
  const c = (n: number) => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
  const box: SizeTarget["box"] = [c(t.x), c(t.y), c(t.w), c(t.h)];
  if (box[2] < 1 || box[3] < 0.5 || box[0] + box[2] > 101 || box[1] + box[3] > 101)
    return undefined;
  return { text, box };
}

/** 누른 자리가 상자 안이거나 상자에서 가까운가 (그림의 8% 안) */
export function nearBox(box: SizeTarget["box"], at: [number, number]): boolean {
  const [bx, by, bw, bh] = box;
  const dx = Math.max(bx - at[0], 0, at[0] - (bx + bw));
  const dy = Math.max(by - at[1], 0, at[1] - (by + bh));
  return Math.hypot(dx, dy) <= 8;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** 바꾼 줄의 새 낱말이 사장님 글에 있나 (원래 줄에 있던 낱말 · 숫자 낱말은 빼고 봄 — 숫자는 numbersIn 이 봄) */
function wordsFromOwner(to: string, from: string, text: string): boolean {
  const had = new Set(from.split(" "));
  return to
    .split(" ")
    .filter((w) => w && !had.has(w) && !/\d/.test(w))
    .every((w) => wordIn(w, text));
}

/**
 * 글 AI 결과 검사 (지어내지 않게):
 * - 바꿀 줄(from)은 지금 시안의 줄 그대로만, 바꾼 줄(to)의 숫자는 사장님 글 · 원래 줄에 있는 것만, 새 낱말은 사장님 글에 있는 것만
 * - 더할 줄은 사장님 글에 그대로 있는 말만, 모양 지시의 숫자도 사장님 글에 있는 것만
 * - 크기는 화면이 준 목록 안에서만. 할 일이 비면 답만 (chat)
 */
export function checkResultPlan(
  raw: ResultRaw,
  q: {
    text: string;
    lines: readonly string[];
    sizes: readonly string[];
    owners: readonly string[];
    facts: string;
  },
): ResultPlan {
  const lines = q.lines.map(norm);
  // 사장님이 이 대화에서 한 말 전부 (앞 말에서 알려 준 가격을 "그걸로 바꿔 줘"로 받을 수 있게)
  const said = [q.text, ...q.owners].join(" ");
  const changes: LineChange[] = [];
  for (const c of raw.changes) {
    const from = norm(c.from);
    const to = norm(c.to).slice(0, LINE_MAX);
    if (!lines.includes(from) || from === to || changes.some((x) => x.from === from)) continue;
    if (to && (!numbersIn(to, `${said} ${from}`) || !wordsFromOwner(to, from, said))) continue;
    changes.push({ from, to });
  }
  const add = raw.add
    .map(norm)
    .filter(
      (a, i, all) =>
        a && a.length <= LINE_MAX && wordIn(a, said) && !lines.includes(a) && all.indexOf(a) === i,
    )
    .slice(0, 3);
  let instruction = norm(raw.instruction).slice(0, 200);
  if (instruction && !numbersIn(instruction, said)) instruction = "";
  const size = q.sizes.includes(raw.size) ? raw.size : "";
  let kind: ResultKind = (RESULT_KINDS as readonly string[]).includes(raw.kind)
    ? (raw.kind as ResultKind)
    : "chat";
  if (kind === "edit" && !changes.length && !add.length && !instruction) kind = "chat";
  if (kind === "size" && !size) kind = "chat";
  const reply = checkReply(raw.reply, [...q.owners, ...lines], q.facts);
  if (kind === "edit") {
    const target = checkTarget(raw.target, lines);
    return { kind, reply, changes, add, instruction, size: "", ...(target ? { target } : {}) };
  }
  // 다시 · 더 만들 때 원하는 디자인을 말했으면 그것도 (2026-12-04 대표 "요청한 디자인이 출력되게")
  return {
    kind,
    reply,
    changes: [],
    add: [],
    instruction: kind === "redo" || kind === "more" ? instruction : "",
    size: kind === "size" ? size : "",
  };
}

/** 고쳐 그릴 글: 지금 줄에서 바꾼 줄은 새 줄로 · 뺀 줄은 빼고 · 더한 줄은 끝에 (서버 18줄까지) */
export function nextLines(
  lines: readonly string[],
  plan: Pick<ResultPlan, "changes" | "add">,
): string[] {
  const out: string[] = [];
  for (const l of lines) {
    const c = plan.changes.find((x) => x.from === norm(l));
    if (!c) out.push(l);
    else if (c.to) out.push(c.to);
  }
  return [...out, ...plan.add].slice(0, LINES_MAX);
}

/** 손님이 버튼으로 할 일이 있는 결과인가 (질문 · 잡담은 답만) */
export const actionable = (p: ResultPlan) => p.kind !== "question" && p.kind !== "chat";

/** 글 AI 답이 비었을 때 우리 말 (실제로 할 일만, 비용은 버튼이 말함) */
export function planReply(p: ResultPlan, sizeName?: string): string {
  if (p.reply) return p.reply;
  switch (p.kind) {
    case "edit":
      return "이렇게 고칠게요.";
    case "more":
      return "다른 디자인으로 더 만들게요.";
    case "redo":
      return "같은 내용으로 다시 그릴게요.";
    case "size":
      return `${sizeName ?? "그"} 크기로 다시 그릴게요.`;
    case "print":
      return "인쇄용 고화질로 준비할게요.";
    case "question":
      return "그건 정확히 말씀드리기 어려워요.";
    case "chat":
      return "네, 말씀 들었어요.";
  }
}
