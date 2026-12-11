/**
 * 글자 검사에서 떨어진 시안의 손님용 까닭 (P-018 B10 2026-11-28 팀장 점검: "이 시안은 만들지 못했어요"만 보였다.
 * 실제 까닭은 가게 이름 "솥골식당"이 "솔골식당"으로 그려진 것 + 가격 두 번).
 * 검사 줄(lib/auto/fullRender.ts checkTexts · strayLines.ts)을 종류 하나로만 바꾼다 — 읽은 글·검사 줄 전체는 관리자에게만.
 * 손님에게는 두 개까지, 같은 종류는 한 번.
 */
export type FailCheck = {
  checked: boolean;
  missing: string[];
  extraNumbers: string[];
  priceIssues: string[];
};

const norm = (s: string) => s.replace(/\s+/g, "");

export function failReasons(out: FailCheck, given: { shop?: string; price?: string }): string[] {
  if (!out.checked) return ["글자를 확인하지 못했어요"];
  const shop = norm(given.shop ?? "");
  const price = norm(given.price ?? "");
  const found: string[] = [];
  const add = (r: string) => !found.includes(r) && found.push(r);
  for (const m of out.missing) {
    const n = norm(m);
    if (shop && n.includes(shop)) add("가게 이름 글자가 다르게 나왔어요");
    else if (price && n.includes(price)) add("가격이 빠졌어요");
    else add("적은 글 일부가 빠졌어요");
  }
  for (const p of out.priceIssues) {
    const times = /가 (\d+)번 나옴/.exec(p);
    if (p.startsWith("판매가") && times)
      add(Number(times[1]) === 2 ? "가격이 두 번 나왔어요" : "가격이 여러 번 나왔어요");
    else if (p.startsWith("판매가")) add("판매가에 줄이 그어졌어요");
    else if (p.startsWith("정가")) add("정가에 줄이 빠졌어요");
    else if (times) add("같은 문구가 여러 번 나왔어요");
    else if (p.startsWith("엉터리 줄")) add("읽을 수 없는 글이 들어갔어요");
    else if (p.startsWith("넣지 않은 정보")) add("적지 않은 정보가 들어갔어요");
    else if (p.startsWith("지어 넣은 문구")) add("적지 않은 문구가 들어갔어요");
    else add("글자를 확인하지 못했어요");
  }
  if (out.extraNumbers.length) add("적지 않은 숫자가 들어갔어요");
  return found.slice(0, 2);
}
