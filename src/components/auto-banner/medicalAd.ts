/**
 * 의료광고에 쓸 수 없는 표현 (2026-12-04 대표 병원 레퍼런스 세트 지침: 치료 전후 비교 · 환자 치료 경험담 · "부작용 없음" "100%" "최고" 같은 단정 · 효과 보장은 넣지 않는다).
 * 할인 · 유인은 2026-11-20 대표 "법에 걸릴 수 있는 건 다 빼". 화면과 서버가 같이 쓴다 — 만들기 전에 막아 이용 횟수를 쓰지 않는다.
 */
const BANNED: readonly RegExp[] = [
  /(?:치료|시술|수술)?\s*전\s*후\s*(?:사진|비교)|비포\s*(?:앤\s*)?애프터|before\s*(?:&|and|\/)?\s*after/i,
  /(?:치료|시술|수술|환자|고객)\s*(?:후기|경험담|체험담)|체험담|경험담/,
  /부작용(?:이|은|도)?\s*(?:없|제로|0)[가-힣]*/,
  /100\s*%(?!\s*(?:사전\s*)?예약)|백\s*퍼센트/,
  /최고(?!령)[가-힣]*|최초|유일(?:한|하게)?|업계\s*1위|\d*\s*1위/,
  /완치[가-힣]*|완쾌[가-힣]*|재발(?:이)?\s*없[가-힣]*/,
  /(?:효과|결과|치료|성공)(?:를|을)?\s*보장[가-힣]*/,
  /\d+\s*%\s*(?:할인|off)|할인[가-힣]*|반값|1\s*\+\s*1|원\s*플러스\s*원/i,
];
/** 주차 할인은 진료 유인이 아니라 길 안내 */
const PARKING = /주차[^,\n·]{0,14}할인[가-힣]*/g;

/** 글에서 찾은 표현 (적은 그대로, 겹치지 않게) */
export function medicalAdWords(text: string): string[] {
  const t = text.replace(PARKING, " ");
  return [...new Set(BANNED.flatMap((re) => t.match(re)?.[0].trim() ?? []))].filter(Boolean);
}
export const medicalAdNote = (words: readonly string[]) =>
  `의료광고에 사용할 수 없는 표현이 있어요: ${words.join(" · ")}`;
export const medicalAdLeftOut = (words: readonly string[]) =>
  `의료광고에 사용할 수 없는 표현은 제외했어요: ${words.join(" · ")}`;
/** 부작용 안내 줄 (작게, 맨 아래) */
export const CAUTION = /부작용|개인차|개인에 따라|(?:나타날|생길|있을)\s*수\s*있/;
export const CAUTION_LINE = "개인에 따라 부작용이 나타날 수 있음";
/** "이름 | 설명" 줄 → [이름, 설명] (아니면 null) */
export function splitDetail(line: string): [string, string] | null {
  const at = line.indexOf("|");
  const pair: [string, string] = [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  return at > 0 && pair[0] && pair[1] ? pair : null;
}
/** 시술 홍보의 특징 칸 줄 수: 본문 · 항목 셋 · 병원이 적은 줄 · 부작용 안내 */
export const TREATMENT_LINES = 6;
/**
 * 시술 · 진료 홍보의 작은 글 (2026-12-04 대표 "밑에 부가적인 설명부분이 너무 부제목처럼 · 레퍼런스집 다시 확인해서 내용이 어떤형식으로 작게 들어와줘야하는지"):
 * 본문 한 줄 → "이름 | 설명" 셋 → 병원이 적은 나머지 줄 → 부작용 안내. 병원이 적은 부위 · 특징은 같은 이름의 설명 줄이 대신한다.
 * 글 AI 가 쓴 줄은 숫자나 의료광고에 쓸 수 없는 표현이 있으면 뺀다. "이 문구로 제작하시겠습니까?"에서 병원이 보고 고친다.
 */
export function treatmentPoints(
  name: string,
  own: string,
  copy: { subs: readonly string[]; points?: readonly string[] },
): string {
  const ok = (t: string) =>
    Boolean(t) && t.length <= 40 && !/\d/.test(t) && !medicalAdWords(t).length;
  const lines = own
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const flat = (t: string) => t.replace(/\s+/g, "");
  const said = lines.filter((l) => CAUTION.test(l));
  // 의료광고는 부작용 같은 중요한 정보를 빼면 안 되어, 적지 않았으면 일반 안내 한 줄을 넣는다 (진료 · 상담 · 검사는 시술이 아님)
  const caution =
    said.length || /(?:진료|상담|검사|검진|클리닉)$/.test(name.trim()) ? said : [CAUTION_LINE];
  const plain = lines.filter((l) => !said.includes(l));
  const pairs = (copy.points ?? [])
    .map(splitDetail)
    .filter((p): p is [string, string] => p !== null && ok(p.join(" | ")));
  const of = (l: string) => pairs.find(([name]) => flat(name) === flat(l));
  // 병원이 적은 줄에 맞는 설명이 하나도 없으면 글 AI 가 나눈 항목을 남은 자리에 (병원이 적은 줄은 빠지지 않게)
  const more = plain.some(of)
    ? []
    : pairs.slice(0, Math.max(0, Math.min(3, TREATMENT_LINES - 2 - plain.length)));
  const lead = copy.subs.find((t) => ok(t.trim()))?.trim();
  const items = plain.map((l) => of(l)?.join(" | ") ?? l);
  const named = items.filter((l) => splitDetail(l));
  return [
    ...(lead ? [lead] : []),
    ...more.map((p) => p.join(" | ")),
    ...named,
    ...items.filter((l) => !named.includes(l)),
    ...caution,
  ]
    .slice(0, TREATMENT_LINES)
    .join("\n");
}
/** 결과 화면 (대표 지침: 게시 전 사전심의 안내) */
export const MEDICAL_REVIEW_NOTE = "게시 전 의료광고 사전심의 대상인지 확인해 주세요.";
