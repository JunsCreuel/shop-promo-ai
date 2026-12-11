import "server-only";
import { AUTO_MODEL, getClient } from "./analyze";
import { meterClaude } from "./costMeter";

/**
 * 사장님이 적지 않은 줄 검사 (2026-11-25 사용자 "엉터리·지어낸 정보만 탈락").
 * 넣은 글·숫자 대조만으로는 숫자 없는 엉터리 줄("부록하면 토링히")·지어낸 주소("서울 강남구 테헤란로")가 통과했다 (2026-11-24 헬스 시험).
 * 사장님이 적지 않은 줄만 골라 글 AI 가 말이 되는지 · 적지 않은 가게 정보인지 · 어느 가게에나 붙는 칭찬·분위기 줄인지 판단한다.
 * 칭찬·분위기 줄과 원산지·만드는 방식·시설 주장은 2026-11-28 P-017 부터 떨어뜨린다 (카피·디자인 기준집 3장 "가게 고유 정보 없음" · 5장).
 * 사장님이 직접 쓴 글은 감성 문구여도 strayLines 가 먼저 빼므로 판단에 가지 않는다. 숫자 없는 구역 이름은 상업 레이아웃 지시문이 허용한다.
 * 지어 넣은 낱말 · 상품 이름도 떨어뜨린다 (P-031 ②, 2026-12-01: 웹배너 B3 제목 옆 빈칸에 "세럼" — 세 종류 어디에도 안 들어 통과했음).
 * 사장님 상품 사진 속 원래 라벨 글은 fullRender 가 사진을 읽어 사장님 글에 더해 미리 뺀다.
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

/** 문제 줄 종류: 엉터리 줄 · 적지 않은 정보 · 어느 가게에나 붙는 칭찬·분위기 줄 (P-017) · 지어 넣은 낱말 (P-031) */
const KINDS = ["garbled", "fact", "filler", "added"] as const;
const KIND_LABEL: Record<(typeof KINDS)[number], string> = {
  garbled: "엉터리 줄",
  fact: "넣지 않은 정보",
  filler: "지어 넣은 문구",
  added: "지어 넣은 낱말",
};

const JUDGE = (given: string[], lines: string[]) =>
  [
    "홍보물 그림에서 읽은 글 가운데 사장님이 적어 준 글이 아닌 줄들이에요. 그림을 그린 쪽이 지어 넣은 줄이라, 아래 세 가지에 해당하는 줄을 찾아 주세요.",
    "- garbled: 한국어로 뜻이 통하지 않는 줄. 없는 낱말, 글자가 깨지거나 뒤섞인 말, 철자가 틀린 낱말 (띄어쓰기는 보지 않아요).",
    "- fact: 사장님이 적지 않은 가게 정보나 사실. 주소·지역·건물 이름, 전화, 누리집·SNS 계정, 영업·운영 시간, 날짜, 가격·할인, 인원·수량 제한, 원산지·재료·만드는 방식(예: 국내산, 직접 만든, 매일 끓이는), 시설·품질 주장(예: 최고급 시설, 최고의 맛).",
    "- filler: 가게 이름이나 메뉴를 바꿔도 뜻이 같은 칭찬·분위기 줄 (예: 따뜻한 한 끼, 입안 가득 상큼함, 오늘부터 달라지는 나, 마음을 울리는 깊은 맛).",
    "- added: 사장님 글에 없는 한국어 낱말을 새로 넣은 줄. 상품·메뉴·재료 이름, 종류·구성 낱말을 따로 한 줄로 넣었거나 사장님 문구 옆에 덧붙인 것 (예: 사장님 제목이 '피부에 닿는 첫 비타민'인데 따로 보이는 '세럼', '신메뉴 출시' 옆의 '한정판', '딸기 라떼' 아래의 '시즌 음료').",
    "고르지 않을 것: 숫자 없는 구역 이름(예: 가격 안내, 이벤트 혜택, 상담 문의), 영어 장식 낱말, 사장님이 적은 정보를 줄이거나 조금 다르게 쓴 것, 사장님 글의 낱말을 띄어쓰기만 다르게 쓴 것.",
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
      items: {
        type: "object",
        additionalProperties: false,
        required: ["line", "kind"],
        properties: { line: { type: "integer" }, kind: { type: "string", enum: KINDS } },
      },
    },
  },
} as const;

const FAILED = "적지 않은 줄을 검사하지 못함";

/**
 * 적지 않은 줄 판단 (글 AI 한 번, 그림은 보내지 않음). 문제 줄마다 "엉터리 줄: …" · "넣지 않은 정보: …" · "지어 넣은 문구: …".
 * 판단하지 못하면 통과시키지 않는다 (2026-11-19 사용자 "검사 있이 통과").
 */
export async function strayProblems(given: string[], lines: string[]): Promise<string[]> {
  if (lines.length === 0) return [];
  try {
    const res = await getClient().messages.create({
      model: AUTO_MODEL,
      // sonnet 5.5 는 effort low 여도 생각 토큰이 max_tokens 에 든다 — 400 이면 JSON 이 잘려 "판단 못함 = 탈락"(그림 다시 그리기)이 될 수 있음 (2026-12-03)
      max_tokens: 2000,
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
      const kind = KINDS.find((k) => k === b.kind);
      if (!line || !kind) continue;
      const msg = `${KIND_LABEL[kind]}: ${line}`;
      if (!out.includes(msg)) out.push(msg);
    }
    return out;
  } catch (e) {
    console.warn(
      "[strayLines] 적지 않은 줄 판단 실패",
      e instanceof Error ? e.message.slice(0, 120) : e,
    );
    return [FAILED];
  }
}
