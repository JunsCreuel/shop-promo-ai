import type { CardLookId } from "./cardNewsShape";

/**
 * 장마다 사진 (2026-12-01 대표 "사진이 있으면 넣을 수 있게, 없으면 자동 생성 · 원가 안 잃는 쪽" · "장소 정보 사진은 실제 사진이어야 신뢰도").
 * mine = 올린 사진 번호 · ai = AI 분위기 사진(약 220원, "예시 이미지" 표기, 장소 · 가게 장엔 권하지 않음) · none = 사진 없이(글 중심 바탕)
 */
export type Pick = { kind: "mine"; i: number } | { kind: "ai" } | { kind: "none" };
export type Page = { look: CardLookId; texts: string[]; scene: string; photo?: Pick; extra?: number[]; aiPhoto?: string };
/** 실제 사진만 써야 하는 장 (장소 · 가게 · 제품 정보) */
export const REAL_ONLY: readonly CardLookId[] = ["cnspot", "cnduo"];

/**
 * 올린 사진을 장에 나눠 준다 — 사용자는 다녀온 순서대로 올리므로 장소 장(이름표 줄 · 두 곳)에 올린 순서대로.
 * 표지 · 요약 · 마무리는 첫 사진을 함께 쓰고(어둡게 깔림), 표지 콜라주는 장소 사진 중 둘. 사진이 모자란 장소 장은 사진 없이(글 중심).
 * 시험(2026-12-01 강릉): 표지를 먼저 떼어 주니 안목해변 장에 숲길 사진 · 두 곳 장에 사진 하나 → 장소 순서대로로 고침.
 */
export function assignPhotos(ps: Page[], n: number): Page[] {
  let k = 0;
  const take = () => (k < n ? k++ : -1);
  const mine = (i: number): Pick => (i >= 0 ? { kind: "mine", i } : { kind: "none" });
  const shared: readonly CardLookId[] = ["cncover", "cnbigcover", "cnsummary", "cnshop", "cnclose"];
  const out = ps.map((p) => ({ ...p, photo: { kind: "none" } as Pick, extra: [] as number[] }));
  for (const p of out) {
    if (shared.includes(p.look)) continue;
    if (p.look === "cnduo") {
      p.extra = [take(), take()].filter((x) => x >= 0);
      p.photo = mine(p.extra.length ? 0 : -1); // 나란히 놓을 사진이 없으면 글자 카드로
      continue;
    }
    p.photo = mine(take());
  }
  for (const p of out) if (shared.includes(p.look)) p.photo = mine(n ? 0 : -1);
  if (out[0]?.look === "cnbigcover") out[0].extra = [...Array(n).keys()].filter((i) => i !== 0).slice(0, 2);
  return out;
}
