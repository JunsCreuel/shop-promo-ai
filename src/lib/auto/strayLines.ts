import "server-only";
import { AUTO_MODEL, getClient } from "./analyze";
import { meterClaude } from "./costMeter";

/**
 * 사장님이 적지 않은 줄 검사 (2026-11-25 사용자 "엉터리·지어낸 정보만 탈락").
 * 넣은 글·숫자 대조만으로는 숫자 없는 엉터리 줄("부록하면 토링히")·지어낸 주소("서울 강남구 테헤란로")가 통과했다 (2026-11-24 헬스 시험).
 * 감성 문구·구역 이름은 지시문이 허용하므로, 사장님이 적지 않은 줄만 골라 글 AI 가 말이 되는지·적지 않은 가게 정보인지 판단한다.
 */

/** 비교 열쇠: 한글·영문·숫자만 (띄어쓰기·체크 기호·쉼표·물결은 그림마다 달라짐) */
const key = (t: string) => t.normalize("NFC").replace(/[^가-힣A-Za-z0-9]/g, "");

/**
 * 그림에서 읽은 줄 가운데 사장님이 적지 않은 줄 (순수 계산, 읽은 순서 그대로).
 * 넣은 글의 조각(두 줄로 꺾인 제목 등)이거나, 넣은 글을 빼고 한글·영문이 두 자 안 남으면 사장님 글.
 * 못 읽은 글자(?)가 있는 줄은 뺀다 (넣은 글이 깨졌으면 "빠진 글"로 이미 잡힘).
 */
export function strayLines(given: string[], seen: string[]): string[] {
  const keys = given.map(key).filter(Boolean);
  const joined = keys.join("");
  const longFirst = [...new Set(keys)].sort((a, b) => b.length - a.length);
  const out: string[] = [];
  for (const raw of seen) {
    const line = raw.replace(/^\s*~+/, "").trim();
    const k = key(line);
    if (!k || line.includes("?") || joined.includes(k) || out.includes(line)) continue;
    const rest = longFirst.reduce((r, g) => r.split(g).join(""), k);
    if ((rest.match(/[가-힣A-Za-z]/g) ?? []).length < 2) continue;
    out.push(line);
  }
  return out;
}

const JUDGE = (given: string[], lines: string[]) =>
  [
    "홍보물 그림에서 읽은 글 가운데 사장님이 적어 준 글이 아닌 줄들이에요. 그림을 그린 쪽이 지어 넣은 줄이라, 아래 두 가지에 해당하는 줄을 찾아 주세요.",
    "- garbled: 한국어로 뜻이 통하지 않는 줄. 없는 낱말, 글자가 깨지거나 뒤섞인 말, 철자가 틀린 낱말 (띄어쓰기는 보지 않아요).",
    "- fact: 사장님이 적지 않은 가게 정보나 사실. 주소·지역·건물 이름, 전화, 누리집·SNS 계정, 영업·운영 시간, 날짜, 가격·할인, 인원·수량 제한.",
    "고르지 않을 것: 짧은 감성 문구(예: 따뜻한 한 끼, 겨울을 담은 한 잔), 숫자 없는 구역 이름(예: 가격 안내, 이벤트 혜택, 상담 문의), 영어 장식 낱말, 사장님이 적은 정보를 줄이거나 조금 다르게 쓴 것.",
    "한 문구가 두 줄로 나뉘어 있을 수 있으니 앞뒤 줄과 이어서 읽어 보고 판단해요.",
    "",
    "사장님이 적은 글:",
    ...given.map((t) => `- ${t}`),
    "",
    "사장님이 적지 않은 줄:",
    ...lines.map((t, i) => `${i + 1}. ${t}`),
    "",
    "해당하는 줄의 번호(line)와 종류(kind)만 주세요. 없으면 빈 목록.",
  ].join("\n");

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["bad"],
  properties: {
    bad: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["line", "kind"], properties: { line: { type: "integer" }, kind: { type: "string", enum: ["garbled", "fact"] } } },
    },
  },
} as const;

const FAILED = "적지 않은 줄을 검사하지 못함";

/**
 * 적지 않은 줄 판단 (글 AI 한 번, 그림은 보내지 않음). 문제 줄마다 "엉터리 줄: …" · "넣지 않은 정보: …".
 * 판단하지 못하면 통과시키지 않는다 (2026-11-19 사용자 "검사 있이 통과").
 */
export async function strayProblems(given: string[], lines: string[]): Promise<string[]> {
  if (lines.length === 0) return [];
  try {
    const res = await getClient().messages.create({
      model: AUTO_MODEL,
      max_tokens: 400,
      messages: [{ role: "user", content: JUDGE(given, lines) }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    });
    meterClaude(AUTO_MODEL, res.usage);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    const raw = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const bad = (JSON.parse(raw) as { bad?: unknown }).bad;
    if (!Array.isArray(bad)) throw new Error("no bad");
    const out: string[] = [];
    for (const b of bad as { line?: unknown; kind?: unknown }[]) {
      const line = typeof b.line === "number" ? lines[b.line - 1] : undefined;
      if (!line) continue;
      const msg = `${b.kind === "garbled" ? "엉터리 줄" : "넣지 않은 정보"}: ${line}`;
      if (!out.includes(msg)) out.push(msg);
    }
    return out;
  } catch (e) {
    console.warn("[strayLines] 적지 않은 줄 판단 실패", e instanceof Error ? e.message.slice(0, 120) : e);
    return [FAILED];
  }
}
