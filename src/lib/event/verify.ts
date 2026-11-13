import { z } from "zod";
import { channelsFor, type ChannelId, type ChannelSpec, type FieldSpec, type MustRule } from "@/config/channels";
import { bannedFor, type EventIndustry } from "@/config/bannedExpressions";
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
  | "banned";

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

/** 입력한 글(시술 이름·대상·소개·주의사항) 자체에 들어 있는 값은 지어낸 것이 아니다 */
function inputTexts(b: CheckBasis): string {
  return [...b.input.treatments.map((t) => t.name), b.input.target, b.input.intro, b.input.notice].join("\n");
}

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

  function checkMust(rule: MustRule, text: string, channel: ChannelId, field?: string, tags?: string[]) {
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
      // ③ 칸마다 꼭 들어갈 값
      for (const rule of f.must ?? []) checkMust(rule, textOf(v), c.id, f.key, f.kind === "tags" ? items : undefined);
      allTexts.push({ channel: c.id, field: f.key, text: textOf(v) });
    }
    // ③ 채널 전체에 꼭 들어갈 값
    const joined = c.fields.map((f) => textOf(ch[f.key])).join("\n");
    for (const rule of c.must ?? []) checkMust(rule, joined, c.id);
  }

  // ④ 지어낸 값 · ⑤ 금지 표현 (모든 칸)
  const banned = bannedFor(b.country, b.industry);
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
