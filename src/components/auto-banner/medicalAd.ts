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
export const medicalAdNote = (words: readonly string[]) => `의료광고에 사용할 수 없는 표현이 있어요: ${words.join(" · ")}`;
export const medicalAdLeftOut = (words: readonly string[]) => `의료광고에 사용할 수 없는 표현은 제외했어요: ${words.join(" · ")}`;
/** 결과 화면 (대표 지침: 게시 전 사전심의 안내) */
export const MEDICAL_REVIEW_NOTE = "게시 전 의료광고 사전심의 대상인지 확인해 주세요.";
