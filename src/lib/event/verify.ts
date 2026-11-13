import { z } from "zod";
import { channelsFor, type ChannelId, type ChannelSpec, type FieldSpec, type MustRule } from "@/config/channels";
import { bannedFor, inventableFor, storyWordsFor, type EventIndustry } from "@/config/bannedExpressions";
import { feedExamplesFor } from "@/config/feed-examples";
import { containsLoose, extractorFor, type FoundDate } from "@/lib/locale/extract";
import { discountPercent, weekdayOf } from "@/lib/locale/format";
import type { Country } from "@/lib/locale/locales";
import type { EventFacts, EventInput } from "./schema";

/**
 * 세트 기획 결과 검사 (2026-11-13 사용자 지시 "AI 결과 검증"). AI 없이 코드로만 본다.
 *  ① 형식: 정해진 JSON 모양인지 (채널 설정에서 만든 스키마)
 *  ② 길이: 칸마다 글자 수·개수 (config/channels.ts)
 *  ③ 꼭 들어갈 값: 행사가·기간·대상·조건·주의사항·시술 이름·예약 방법·전화 (칸마다 설정된 것)
 *  ④ 지어낸 값: 입력에 없는 가격·할인율·날짜·전화번호, 틀린 요일
 *     할인율 = 정가·행사가가 둘 다 있으면 반올림한 정수 % 와 같아야 함, 정가가 없으면 할인율이 나오면 실패
 *     날짜·전화는 표기 차이로 떨어지지 않게 숫자만 뽑아 비교 (lib/locale/extract.ts)
 *  ⑤ 금지 표현 (config/bannedExpressions.ts, 나라 → 업종)
 *  ⑥ 2.1 (2026-11-13 사용자 승인 D): 입력에 없는 소요 시간·횟수 숫자 / 입력에 없는 관리 순서(근거 칸 careSteps 와 본문의 → 줄) /
 *     지어내기 쉬운 특징 낱말(주차·여성 전용·1인실 등, 입력에 없으면 실패)
 *  ⑦ 소통형 피드 (2026-11-13 사용자 지시): 구분선·댓글 질문·공지체·URL·이모지·최소 길이(feedStyle) / 예시 문장 베끼기(noExampleCopy) /
 *     가게 이름 해시태그(noStoreTag) / 본문 A·B 첫 세 문장이 비슷함(abDiffer) / 손님 이야기·후기 낱말(입력에 없으면 실패)
 * 실패 목록은 다시 만들 때 지시문에 붙인다 (설명 문장은 언어별 지시문 파일이 만든다).
 */

export type PlanOutput = Partial<Record<ChannelId, Record<string, string | string[]>>>;

export type FailureCode =
  | "format"
  | "too_long"
  | "too_many"
  | "too_few"
  | "bad_tag"
  | "missing_name"
  | "missing_price"
  | "missing_date"
  | "missing_target"
  | "missing_notice"
  | "missing_booking"
  | "missing_phone"
  | "missing_area_tag"
  | "wrong_price"
  | "wrong_percent"
  | "wrong_date"
  | "wrong_weekday"
  | "wrong_phone"
  | "banned"
  | "invented_number"
  | "invented_steps"
  | "step_not_in_caption"
  | "invented_feature"
  | "no_divider"
  | "no_closing_question"
  | "formal_tone"
  | "has_url"
  | "too_many_emoji"
  | "too_short"
  | "example_copy"
  | "store_tag"
  | "ab_similar"
  | "invented_story"
  | "image_number"
  | "image_store";

export type Failure = { code: FailureCode; channel?: ChannelId; field?: string; detail?: string };

/** 검사 기준: 저장된 행사 입력 + 표기(facts) + 가게 전화 */
export type CheckBasis = {
  country: Country;
  industry: EventIndustry;
  facts: EventFacts;
  input: EventInput;
  phoneDigits: string;
};

// ── ① 형식 ──

function fieldSchema(f: FieldSpec) {
  return f.kind === "text" ? z.string() : z.array(z.string());
}

/** 채널 설정으로 응답 스키마 (zod) — 칸이 빠지거나 모양이 틀리면 형식 실패 */
export function outputSchema(channels: ChannelSpec[]) {
  return z.object(Object.fromEntries(channels.map((c) => [c.id, z.object(Object.fromEntries(c.fields.map((f) => [f.key, fieldSchema(f)])))])));
}

/** 같은 내용을 AI 에게 줄 JSON 스키마로 (structured output) */
export function outputJsonSchema(channels: ChannelSpec[]): Record<string, unknown> {
  const field = (f: FieldSpec) => (f.kind === "text" ? { type: "string" } : { type: "array", items: { type: "string" } });
  return {
    type: "object",
    additionalProperties: false,
    required: channels.map((c) => c.id),
    properties: Object.fromEntries(
      channels.map((c) => [
        c.id,
        { type: "object", additionalProperties: false, required: c.fields.map((f) => f.key), properties: Object.fromEntries(c.fields.map((f) => [f.key, field(f)])) },
      ]),
    ),
  };
}

export function parseOutput(raw: unknown, channels: ChannelSpec[]): { ok: true; plan: PlanOutput } | { ok: false; failures: Failure[] } {
  const r = outputSchema(channels).safeParse(raw);
  if (!r.success) {
    const where = r.error.issues
      .slice(0, 3)
      .map((i) => i.path.join("."))
      .join(", ");
    return { ok: false, failures: [{ code: "format", detail: where || "JSON" }] };
  }
  const plan = r.data as PlanOutput;
  // 앞뒤 공백 정리, 해시태그는 # 하나로 시작
  for (const c of channels) {
    const ch = plan[c.id]!;
    for (const f of c.fields) {
      const v = ch[f.key];
      if (typeof v === "string") ch[f.key] = v.trim();
      else if (Array.isArray(v)) ch[f.key] = v.map((x) => x.trim()).filter(Boolean).map((x) => (f.kind === "tags" ? `#${x.replace(/^#+/, "").replace(/\s+/g, "")}` : x));
    }
  }
  return { ok: true, plan };
}

// ── ②~⑤ ──

const chars = (s: string) => Array.from(s).length;
const textOf = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join("\n") : (v ?? ""));
const sameDay = (a: { m: number; d: number }, b: { m: number; d: number }) => a.m === b.m && a.d === b.d;
const md = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
};

/** 사장님이 입력한 글 자체에 들어 있는 값은 지어낸 것이 아니다 (시술 이름·관리 순서·추천 대상·대상·소개·주의사항·가게 특징·가게 이름·주소) */
function inputTexts(b: CheckBasis): string {
  return [
    ...b.input.treatments.flatMap((t) => [t.name, ...(t.steps ?? []), t.recommend ?? ""]),
    b.input.target,
    b.input.intro,
    b.input.notice,
    b.input.ownerNote ?? "",
    ...(b.facts.features ?? []),
    b.facts.storeName,
    b.facts.address ?? "",
  ].join("\n");
}

/** 관리 순서 비교용: 띄어쓰기·문장부호·이모지·화살표를 빼고 */
const stepKey = (s: string) => s.normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
const splitArrow = (s: string) => s.split(/→|->|⟶|➡️?|>/).map((x) => x.trim()).filter(Boolean);
/** 낱말 끝 토씨 (관리 순서 낱말을 본문에서 찾을 때 뗀다: "스팀으로" → "스팀", "데우기" → "데우") */
const WORD_END = /(으로|로|을|를|은|는|이|가|와|과|랑|만|기)$/u;
/**
 * 관리 순서 한 줄이 본문에 말로 풀어 들어갔는지 (2026-11-13 사용자 예시: "고보습 앰플 2회" → "고보습 앰플을 두 번에 나눠 충분히 바르고").
 * 줄을 낱말로 나눠(숫자 낱말·한 글자 낱말은 빼고, 끝 토씨는 떼고) 절반 이상이 본문에 있으면 들어간 것으로 본다.
 * 입력에 없는 단계를 지어냈는지는 careSteps 줄과 화살표 줄로 따로 본다 (이 함수는 "썼는지"만).
 */
export function stepMentioned(step: string, text: string): boolean {
  const body = stepKey(text);
  if (stepKey(step) && body.includes(stepKey(step))) return true;
  const words = step
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !/\d/.test(w))
    .map((w) => {
      let x = w;
      for (let i = 0; i < 2 && x.length > 2 && WORD_END.test(x); i++) x = x.replace(WORD_END, "");
      return stepKey(x);
    })
    .filter((w) => w.length >= 2);
  if (!words.length) return false;
  const hit = words.filter((w) => body.includes(w) || (w.length >= 3 && body.includes(w.slice(0, -1)))).length;
  return hit * 2 >= words.length;
}

// ── 소통형 피드 도구 ──
const DIVIDER = /^\s*[━─—=_\-~]{5,}\s*$/m;
/** 구분선 위(대화) · 아래(정보 블록). 구분선이 없으면 null */
export function splitFeed(text: string): { talk: string; info: string } | null {
  const m = DIVIDER.exec(text);
  if (!m) return null;
  return { talk: text.slice(0, m.index).trim(), info: text.slice(m.index + m[0].length).trim() };
}
const paragraphs = (s: string) => s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
/** 첫 세 문장 */
export function firstSentences(text: string, n = 3): string {
  return text
    .split(/(?<=[.?!…])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, n)
    .join(" ");
}
/** 글자 두 개씩 묶어 비교한 닮은 정도 (0~1, Dice) */
export function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const k = stepKey(s);
    const out = new Map<string, number>();
    for (let i = 0; i < k.length - 1; i++) out.set(k.slice(i, i + 2), (out.get(k.slice(i, i + 2)) ?? 0) + 1);
    return out;
  };
  const ga = grams(a);
  const gb = grams(b);
  let inter = 0;
  let na = 0;
  let nb = 0;
  for (const v of ga.values()) na += v;
  for (const v of gb.values()) nb += v;
  for (const [g, v] of ga) inter += Math.min(v, gb.get(g) ?? 0);
  return na + nb === 0 ? 0 : (2 * inter) / (na + nb);
}
/** 두 글에서 똑같이 이어지는 가장 긴 구간 (띄어쓰기는 한 칸으로 맞춤) */
export function longestCommon(a: string, b: string): string {
  const x = squash(a);
  const y = squash(b);
  let best = 0;
  let end = 0;
  let prev = new Array<number>(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const cur = new Array<number>(y.length + 1).fill(0);
    for (let j = 1; j <= y.length; j++) {
      if (x[i - 1] === y[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > best) {
          best = cur[j];
          end = i;
        }
      }
    }
    prev = cur;
  }
  return x.slice(end - best, end);
}
const EMOJI = /\p{Extended_Pictographic}/gu;
const URL_RE = /https?:\/\/|www\.|naver\.me|\.(?:com|kr|net|co)\b/i;
const FORMAL_RE = /(?:습니다|합니다|입니다|됩니다)/;
/** 예시 베끼기 판정 길이 (사용자 지시: 12자 이상 똑같이 이어지면 실패, 띄어쓰기·문장 부호 빼고 셈) */
export const COPY_RUN = 12;
/** 본문 A·B 첫 세 문장 닮은 정도가 이 값 이상이면 실패 */
export const AB_SIMILAR = 0.5;
/** 시술 설명을 입력했을 때 본문 최소 글자 수 (사용자 지시) */
export const MIN_RICH_CHARS = 350;

export function verifyPlan(plan: PlanOutput, b: CheckBasis, channels: ChannelSpec[] = channelsFor(b.country)): Failure[] {
  const ex = extractorFor(b.country);
  const failures: Failure[] = [];
  const add = (f: Failure) => {
    if (!failures.some((x) => x.code === f.code && x.channel === f.channel && x.field === f.field && x.detail === f.detail)) failures.push(f);
  };

  const fromInput = inputTexts(b);
  const t = b.input.treatments;
  const allowedPrices = new Set<number>([...t.map((x) => x.eventPrice), ...t.flatMap((x) => (x.regularPrice !== null ? [x.regularPrice] : [])), ...ex.prices(fromInput)]);
  const allowedPercents = new Set<number>([...t.flatMap((x) => {
    const p = discountPercent(x.regularPrice, x.eventPrice);
    return p !== null ? [p] : [];
  }), ...ex.percents(fromInput)]);
  const start = b.input.startDate ? md(b.input.startDate) : null;
  const end = md(b.input.endDate);
  const known: { y: number | null; m: number; d: number; iso: string | null }[] = [
    ...(start && b.input.startDate ? [{ ...start, iso: b.input.startDate }] : []),
    { ...end, iso: b.input.endDate },
    ...ex.dates(fromInput).map((x) => ({ ...x, iso: null })),
  ];
  const needsPhone = b.input.booking === "phone" || b.input.booking === "both";
  const needsNaver = b.input.booking === "naver" || b.input.booking === "both";

  const inputSteps = t.flatMap((x) => x.steps ?? []);
  const stepMatches = (seg: string) => {
    const k = stepKey(seg);
    return k.length > 0 && inputSteps.some((st) => {
      const sk = stepKey(st);
      return sk === k || (sk.length >= 2 && k.includes(sk)) || (k.length >= 2 && sk.includes(k));
    });
  };

  const hasDescription = t.some((x) => Boolean(x.durationMin) || (x.steps ?? []).length > 0 || Boolean(x.recommend));
  const examples = feedExamplesFor(b.country, b.industry).map((e) => splitFeed(e.body)?.talk ?? e.body);
  /** 입력에서 온 글은 예시와 겹쳐도 베낀 게 아니므로 비교 전에 가린다 */
  const inputBits = [
    ...t.flatMap((x) => [x.name, ...(x.steps ?? []), x.recommend ?? ""]),
    b.input.target,
    b.input.notice,
    b.input.intro,
    b.input.ownerNote ?? "",
    ...(b.facts.features ?? []),
    b.facts.storeName,
    b.facts.area,
  ]
    .map((x) => x.trim())
    .filter((x) => x.length >= 2)
    .sort((p, q) => q.length - p.length);
  const maskInput = (s: string) => inputBits.reduce((acc, bit) => acc.split(bit).join("\u0000"), s);

  function checkMust(rule: MustRule, text: string, channel: ChannelId, field?: string, tags?: string[], sibling = "", items: string[] = []) {
    const prices = ex.prices(text);
    const dates = ex.dates(text);
    const hasPrice = (won: number) => (won === 0 ? ex.freeWords.some((w) => text.includes(w)) || prices.includes(0) : prices.includes(won));
    switch (rule) {
      case "treatmentNames":
        for (const x of t) if (!containsLoose(text, x.name)) add({ code: "missing_name", channel, field, detail: x.name });
        break;
      case "allPrices":
        t.forEach((x, i) => {
          if (!hasPrice(x.eventPrice)) add({ code: "missing_price", channel, field, detail: b.facts.treatments[i]?.eventPrice });
        });
        break;
      case "anyPrice":
        if (!t.some((x) => hasPrice(x.eventPrice))) add({ code: "missing_price", channel, field, detail: b.facts.treatments[0]?.eventPrice });
        break;
      case "period":
        if (start && !dates.some((x) => sameDay(x, start))) add({ code: "missing_date", channel, field, detail: b.input.startDate! });
        if (!dates.some((x) => sameDay(x, end))) add({ code: "missing_date", channel, field, detail: b.input.endDate });
        break;
      case "endDate":
        if (!dates.some((x) => sameDay(x, end))) add({ code: "missing_date", channel, field, detail: b.input.endDate });
        break;
      case "target":
        if (!containsLoose(text, b.facts.target)) add({ code: "missing_target", channel, field, detail: b.facts.target });
        break;
      case "notice":
        if (b.facts.notice && !containsLoose(text, b.facts.notice)) add({ code: "missing_notice", channel, field, detail: b.facts.notice });
        break;
      case "booking": {
        const naverOk = !needsNaver || ex.bookingWords.naver.some((w) => text.includes(w));
        const phoneOk = !needsPhone || ex.bookingWords.phone.some((w) => text.includes(w)) || ex.phones(text).includes(b.phoneDigits);
        if (!naverOk || !phoneOk) add({ code: "missing_booking", channel, field, detail: b.facts.booking });
        break;
      }
      case "phoneIfPhoneBooking":
        if (needsPhone && !ex.phones(text).includes(b.phoneDigits)) add({ code: "missing_phone", channel, field, detail: b.facts.phone });
        break;
      case "areaTag":
        if (!(tags ?? []).some((tag) => containsLoose(tag, b.facts.area))) add({ code: "missing_area_tag", channel, field, detail: b.facts.area });
        break;
      case "feedStyle": {
        const parts = splitFeed(text);
        if (!parts) {
          add({ code: "no_divider", channel, field });
          break;
        }
        const paras = paragraphs(parts.talk);
        const last = paras[paras.length - 1] ?? "";
        if (!/[?？]/.test(last) && !ex.commentWords.some((w) => last.includes(w))) add({ code: "no_closing_question", channel, field });
        const formal = FORMAL_RE.exec(parts.talk);
        if (formal) add({ code: "formal_tone", channel, field, detail: formal[0] });
        paras.forEach((p, i) => {
          const n = (p.match(EMOJI) ?? []).length;
          if (n > 1) add({ code: "too_many_emoji", channel, field, detail: `${i + 1}번째 문단 ${n}개` });
        });
        if (URL_RE.test(text)) add({ code: "has_url", channel, field });
        if (hasDescription && Array.from(text).length < MIN_RICH_CHARS) add({ code: "too_short", channel, field, detail: `${Array.from(text).length}/${MIN_RICH_CHARS}` });
        break;
      }
      case "noExampleCopy": {
        const talk = maskInput(splitFeed(text)?.talk ?? text);
        for (const ex of examples) {
          const run = longestCommon(talk, ex).replace(/\u0000/g, "");
          // 띄어쓰기·문장 부호는 세지 않는다 ("해 보시라고 준비했어요." 같은 흔한 말끝이 걸리지 않게)
          if (Array.from(run.replace(/[\s\p{P}\p{S}]/gu, "")).length >= COPY_RUN) {
            add({ code: "example_copy", channel, field, detail: run });
            break;
          }
        }
        break;
      }
      case "noStoreTag": {
        const key = stepKey(b.facts.storeName);
        for (const tag of tags ?? []) if (key.length >= 2 && stepKey(tag).includes(key)) add({ code: "store_tag", channel, field, detail: tag });
        break;
      }
      case "imagePlain":
        // 이미지 큰 문구에는 숫자(가격·날짜·할인율)와 가게 이름을 넣지 않는다 — 코드가 입력값 그대로 따로 그린다
        if (/\d/.test(text)) add({ code: "image_number", channel, field, detail: text });
        if (containsLoose(text, b.facts.storeName)) add({ code: "image_store", channel, field, detail: b.facts.storeName });
        break;
      case "careEvidence":
        // 근거 칸의 줄은 입력한 관리 순서 그대로여야 하고, 본문에 (말로 풀어서라도) 들어가 있어야 한다
        for (const it of items) {
          for (const seg of splitArrow(it)) {
            if (!stepMatches(seg)) add({ code: "invented_steps", channel, field, detail: seg });
            else if (!stepMentioned(seg, sibling)) add({ code: "step_not_in_caption", channel, field, detail: seg });
          }
        }
        break;
    }
  }

  const allTexts: { channel: ChannelId; field: string; text: string }[] = [];
  for (const c of channels) {
    const ch = plan[c.id] ?? {};
    for (const f of c.fields) {
      const v = ch[f.key];
      const items = Array.isArray(v) ? v : [];
      // ② 길이·개수
      if (f.kind === "text") {
        if (chars(textOf(v)) > f.maxChars) add({ code: "too_long", channel: c.id, field: f.key, detail: `${chars(textOf(v))}/${f.maxChars}` });
      } else {
        if (f.maxItems !== undefined && items.length > f.maxItems) add({ code: "too_many", channel: c.id, field: f.key, detail: `${items.length}/${f.maxItems}` });
        if (f.minItems !== undefined && items.length < f.minItems) add({ code: "too_few", channel: c.id, field: f.key, detail: `${items.length}/${f.minItems}` });
        for (const it of items) {
          if (chars(it) > f.maxChars) add({ code: "too_long", channel: c.id, field: f.key, detail: `${it} (${chars(it)}/${f.maxChars})` });
          if (f.kind === "tags" && !/^#[^\s#]+$/.test(it)) add({ code: "bad_tag", channel: c.id, field: f.key, detail: it });
        }
      }
      // ③ 칸마다 꼭 들어갈 값 (근거 칸은 같은 채널의 다른 칸 글과 비교)
      // 근거 칸은 본문(feedStyle 칸)의 구분선 위 대화(관리 이야기)에서만 찾고, 시술 이름은 가린다 (정보 블록의 "수분 진정 관리" 때문에 "쿨링 진정 팩"이 들어간 것으로 보이지 않게)
      const bodies = c.fields.filter((x) => x.key !== f.key && x.kind === "text");
      const sibling = (bodies.some((x) => x.must?.includes("feedStyle")) ? bodies.filter((x) => x.must?.includes("feedStyle")) : bodies)
        .map((x) => t.reduce((acc, tr) => acc.split(tr.name).join(" "), splitFeed(textOf(ch[x.key]))?.talk ?? textOf(ch[x.key])))
        .join("\n");
      for (const rule of f.must ?? []) checkMust(rule, textOf(v), c.id, f.key, f.kind === "tags" ? items : undefined, sibling, items);
      allTexts.push({ channel: c.id, field: f.key, text: textOf(v) });
    }
    // ③ 채널 전체에 꼭 들어갈 값
    const joined = c.fields.map((f) => textOf(ch[f.key])).join("\n");
    for (const rule of c.must ?? []) {
      if (rule === "abDiffer") {
        // 본문 A·B (feedStyle 이 붙은 칸) 의 첫 세 문장이 비슷하면 실패
        const bodies = c.fields.filter((f) => f.must?.includes("feedStyle")).map((f) => splitFeed(textOf(ch[f.key]))?.talk ?? textOf(ch[f.key]));
        for (let i = 0; i < bodies.length; i++)
          for (let j = i + 1; j < bodies.length; j++) {
            const a = firstSentences(bodies[i]);
            const z = firstSentences(bodies[j]);
            const sim = similarity(a, z);
            const sameStart = stepKey(a).slice(0, 8) !== "" && stepKey(a).slice(0, 8) === stepKey(z).slice(0, 8);
            if (sim >= AB_SIMILAR || sameStart) add({ code: "ab_similar", channel: c.id, detail: `${Math.round(sim * 100)}%` });
          }
      } else checkMust(rule, joined, c.id);
    }
  }

  // ④ 지어낸 값 · ⑤ 금지 표현 · ⑥ 지어낸 시간·횟수·관리 순서·특징 (모든 칸)
  const banned = bannedFor(b.country, b.industry);
  const inventable = inventableFor(b.country, b.industry);
  const storyWords = storyWordsFor(b.country, b.industry);
  const allowedDurations = new Set<number>([...t.flatMap((x) => (x.durationMin ? [x.durationMin] : [])), ...ex.durations(fromInput)]);
  const allowedCounts = new Set<number>([...ex.counts(fromInput), ...t.map((x) => (x.steps ?? []).length).filter((n) => n > 0), t.length]);
  for (const { channel, field, text } of allTexts) {
    for (const d of ex.durations(text)) if (!allowedDurations.has(d)) add({ code: "invented_number", channel, field, detail: `${d}분` });
    for (const n of ex.counts(text)) if (!allowedCounts.has(n)) add({ code: "invented_number", channel, field, detail: `${n}` });
    for (const word of inventable) if (containsLoose(text, word) && !containsLoose(fromInput, word)) add({ code: "invented_feature", channel, field, detail: word });
    for (const word of storyWords) if (containsLoose(text, word) && !containsLoose(fromInput, word)) add({ code: "invented_story", channel, field, detail: word });
    // 본문의 화살표 줄(관리 순서처럼 보이는 줄)은 입력한 관리 순서여야 한다. 가격 줄(정가 → 행사가)은 빼고
    for (const ln of text.split("\n")) {
      if (!/→|->/.test(ln) || ex.prices(ln).length || /\d+\s*%/.test(ln)) continue;
      for (const seg of splitArrow(ln.replace(/^[^\p{L}\p{N}]+/u, ""))) if (!stepMatches(seg)) add({ code: "invented_steps", channel, field, detail: seg });
    }
  }
  for (const { channel, field, text } of allTexts) {
    for (const p of ex.prices(text)) if (!allowedPrices.has(p)) add({ code: "wrong_price", channel, field, detail: `${p}` });
    for (const p of ex.percents(text)) if (!allowedPercents.has(p)) add({ code: "wrong_percent", channel, field, detail: `${p}%` });
    for (const d of ex.dates(text)) checkDate(d, channel, field);
    for (const ph of ex.phones(text)) if (ph !== b.phoneDigits) add({ code: "wrong_phone", channel, field, detail: ph });
    for (const word of banned) if (containsLoose(text, word)) add({ code: "banned", channel, field, detail: word });
  }

  function checkDate(d: FoundDate, channel: ChannelId, field: string) {
    const hit = known.find((k) => sameDay(k, d) && (d.y === null || k.y === null || k.y === d.y));
    if (!hit) return add({ code: "wrong_date", channel, field, detail: `${d.m}/${d.d}` });
    if (d.weekday !== null && hit.iso && weekdayOf(hit.iso) !== d.weekday) add({ code: "wrong_weekday", channel, field, detail: hit.iso });
  }

  return failures;
}
