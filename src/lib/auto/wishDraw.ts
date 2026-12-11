import "server-only";

/**
 * 디자인 요청 → 그림 지시 (2026-12-04 대표 "이런 디자인을 요청한다 했을 때 그게 출력이 되게끔").
 * 사장님 말은 따를 부탁이지 찍을 글이 아니다. 넣을 글 · 숫자 · 실제 상품은 바꾸지 않고, 남의 상표 · 캐릭터 · 작품은 느낌만.
 */
const asked = (wish: string): string =>
  wish
    .replace(/["\\]/g, "'")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("; ")
    .slice(0, 220);
const NO_COPY =
  "If it names a brand, shop, character, celebrity or artwork, take only the general mood and draw nothing recognizable from it.";

/** 포스터 지시문 한 줄. scene = 사장님이 고른 장면 사진은 그대로 두고 그 위 디자인만 */
export function wishLine(wish: string, scene: boolean): string {
  const w = asked(wish);
  if (!w) return "";
  return [
    `DESIGN REQUEST from the shop owner, in Korean (a request to follow, never text to draw): "${w}".`,
    "Follow it faithfully and visibly. It decides the background, the colors, the lettering, the mood, the composition and the decorations, and it overrides every earlier line about those. If two parts conflict, follow the later one.",
    scene
      ? "The chosen photograph itself stays as it is: apply the request to the lettering, colors, panels and decorations."
      : "",
    `It never adds, removes or changes any given text or number, every text stays easy to read, and the product keeps its real colors and shape. ${NO_COPY}`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** 글자 없는 사진에 붙는 말: 배경 · 빛 · 색 분위기만 */
export function wishScene(wish: string): string {
  const w = asked(wish);
  return w
    ? ` The shop owner asked for this poster design, in Korean (a request, not text to draw): "${w}". Make the photograph fit it: where it speaks about the background, colors, light or mood, follow it instead of the setting above, and ignore what it says about lettering or layout. The food or drink keeps its real colors. ${NO_COPY}`
    : "";
}
