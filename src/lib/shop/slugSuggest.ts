import { normalizeSlug } from "@/lib/db/slugs";
import { checkSlugRules } from "./fields";

/**
 * 가게 주소(slug) 추천 (순수 함수).
 * 한글 가게 이름을 영어 소리로 바꿔서(로마자 표기) 주소 후보를 만든다.
 * 예: "예시 피부관리실" → ["yesi-skin", "yesi-pibugwanrisil", "seongsu-yesi-skin"]
 *
 * 표기는 국어의 로마자 표기법의 글자 대응만 쓴다(소리 바뀜 규칙은 빼서 단순하게).
 */

const INITIALS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const MEDIALS = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const FINALS = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];

/** 한글 음절을 로마자로. 한글이 아닌 글자는 그대로 둔다. 예: "성수" → "seongsu" */
export function romanizeHangul(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const index = code - 0xac00;
      const initial = Math.floor(index / (21 * 28));
      const medial = Math.floor((index % (21 * 28)) / 28);
      const final = index % 28;
      out += INITIALS[initial] + MEDIALS[medial] + FINALS[final];
    } else {
      out += ch;
    }
  }
  return out;
}

/** 업종을 뜻하는 말은 짧은 영어로 (주소가 너무 길어지지 않게) */
const WORD_MAP: Array<[RegExp, string]> = [
  [/피부\s*관리\s*실/g, " skin "],
  [/피부\s*관리/g, " skin "],
  [/에스테틱/g, " esthetic "],
  [/바디\s*관리\s*실?/g, " body "],
  [/관리\s*실/g, " care "],
  [/스파/g, " spa "],
  [/왁싱/g, " waxing "],
  [/뷰티/g, " beauty "],
  [/살롱/g, " salon "],
  [/스튜디오/g, " studio "],
];

function toSlugPart(text: string, useWordMap: boolean): string {
  let value = text;
  if (useWordMap) for (const [pattern, word] of WORD_MAP) value = value.replace(pattern, word);
  return normalizeSlug(romanizeHangul(value));
}

/** 동네 이름에서 "동"·"읍"·"면" 을 뗀다. 예: "성수동" → "성수" */
function stripAreaSuffix(neighborhood: string): string {
  return neighborhood.trim().replace(/(동|읍|면|리)$/, "");
}

/**
 * 주소 후보 목록 (규칙에 맞는 것만, 중복 없이, 최대 4개).
 * 서버(/api/shop/slug)가 이 중 쓰지 않은 주소만 골라 보여 준다.
 */
export function suggestSlugs(input: { name: string; neighborhood?: string }): string[] {
  const short = toSlugPart(input.name, true);
  const full = toSlugPart(input.name, false);
  const area = input.neighborhood ? toSlugPart(stripAreaSuffix(input.neighborhood), false) : "";

  const candidates = [short, full];
  if (area) candidates.push(`${area}-${short || full}`);
  if (short || full) candidates.push(`${short || full}-${area || "shop"}`);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of candidates) {
    const slug = normalizeSlug(raw);
    if (!slug || seen.has(slug) || !checkSlugRules(slug).ok) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out.slice(0, 4);
}

/** 후보가 모두 쓰이고 있을 때 뒤에 숫자를 붙인 후보 */
export function numberedSlug(base: string, n: number): string {
  const suffix = `-${n}`;
  return normalizeSlug(`${base.slice(0, 40 - suffix.length)}${suffix}`);
}
