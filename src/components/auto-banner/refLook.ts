/**
 * 참고 디자인: 사장님이 올린 참고 그림을 PROMO 가 읽고 느낌을 말로 보여 준다 → 사장님이 "이 느낌으로"를 누르면 디자인 요청(wish)에 더한다.
 * 그림 속 글 · 숫자 · 로고 · 상표 · 그림 · 배치는 가져오지 않고, 배경 · 색 · 글씨 · 짜임 · 분위기만. 화면 · 서버가 같이 쓰는 순수 값.
 */
export const REF_PARTS = [
  ["background", "배경"],
  ["colors", "색"],
  ["lettering", "글씨"],
  ["layout", "짜임"],
  ["mood", "분위기"],
] as const;
export type RefPart = (typeof REF_PARTS)[number][0];
export type RefLook = Record<RefPart, string>;

const PART_MAX = 36;
/** 그림 속 글을 옮겨 적은 말 (따옴표 · 영문 세 글자 이상 · 숫자) · 상표 · 브랜드 말은 버린다 */
const COPIED = /["'“”‘’「」『』]|[A-Za-z]{3,}|\d|로고|상표|브랜드|문구|텍스트/;

/** 글 AI 답에서 쓸 수 있는 말만. 남는 것이 둘 미만이면 null */
export function checkRefLook(raw: unknown): RefLook | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out = Object.fromEntries(
    REF_PARTS.map(([k]) => {
      const v = typeof r[k] === "string" ? (r[k] as string).replace(/\s+/g, " ").trim() : "";
      return [k, v && v.length <= PART_MAX && !COPIED.test(v) ? v : ""];
    }),
  ) as RefLook;
  return REF_PARTS.filter(([k]) => out[k]).length >= 2 ? out : null;
}

/** 디자인 요청 한 줄 ("참고 디자인 느낌: 어두운 바탕 · 금색 포인트 · …") */
export function refWish(look: RefLook): string {
  return `참고 디자인 느낌: ${REF_PARTS.map(([k]) => look[k])
    .filter(Boolean)
    .join(" · ")}`;
}
