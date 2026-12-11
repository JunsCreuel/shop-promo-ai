import "server-only";
import { CARD_LOOKS } from "@/components/admin/fullDraft";
import { isRow } from "@/components/card-news/cardNewsShape";

/**
 * 카드뉴스 새 엔진 짜임 — 정보형 (2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글이야, 홍보물을 카드뉴스로 만드는 게 아니라 매거진이나 글들"
 * · "폰트 크기나 구성에 대한 짜임새 지침이 없으니까 자꾸 홍보물을 만들어 내지").
 * 근거 = docs/design/cardnews-refs/README.md 「카드뉴스 짜임 지침」 (레퍼런스 세트 정보형 97장, 글자 크기는 카드 높이 대비 %).
 * 한 벌 = 표지 → 안쪽 장(같은 짜임 되풀이) → 요약·저장 장 → 가게 장. 안쪽 장은 묶음 엔진(series)이 표지 색·톤을 따른다.
 * 넣을 글 순서 (화면 · 글 단계가 이 순서로 넘긴다):
 *   cncover   = [표지 제목, (작은 라벨 또는 #해시태그 줄)…]
 *   cninner   = [번호 소제목("01. …"), 설명 1~3줄…, (마지막 줄이 "팁"으로 시작하면 팁 줄)]
 *   cnsummary = [요약 제목, 점 목록 줄…, (마지막 줄 = 저장 권하는 한 줄)]
 *   cnshop    = [가게 이름, 한 줄 소개, (위치·운영 시간 한 줄)]
 * 지금은 관리자 시험만 (CARDS_OPEN 닫힘). 서버에만 둔다 (지시문은 손님 화면 코드에 나가지 않음).
 */
export type CardLook = (typeof CARD_LOOKS)[number];
type Q = (t: string) => string;

export function isCardLook(look: string | undefined): look is CardLook {
  return (CARD_LOOKS as readonly string[]).includes(look ?? "");
}

const REAL =
  "Every photograph is real photography (true-to-life materials and textures, natural light), never a 3D render, a toy-like model or an illustration.";

const isTip = (t: string) => /^(팁|TIP|Tip)\b|^(팁|TIP)\s*[:.]/.test(t.trim());
const isTag = (t: string) => t.trim().startsWith("#");
const list = (xs: string[], q: Q) => xs.map(q).join(", ");

const DESIGNS: Record<CardLook, (texts: string[], q: Q) => string[]> = {
  /** 표지 A (정보형 표지 88장 중 약 70%: 사진 꽉 67 · 왼쪽 아래 45 · 2줄 67 · 흰 굵은 고딕 55 · 강조 없음 79) — CN008 · CN030 · CN044 · CN052 */
  cncover: (texts, q) => {
    const [title = "", ...rest] = texts;
    const tags = rest.filter(isTag);
    const label = rest.filter((t) => !isTag(t));
    return [
      "Technique: cover page of an editorial Instagram card-news series (a magazine-style post people save and share).",
      "One real photograph fills the whole card edge to edge: a calm, natural scene about the topic (not a product advertisement shot), sharp and well lit; only the lower 30-40% darkens gently into a soft dark gradient so white text reads.",
      `The title ${q(title)} sits at the lower left, left-aligned, in two lines at most, white bold Korean gothic (bold, not black or extra-heavy). Keep it SMALL like a magazine cover line: each line of the title is about 5-6% of the card height, the whole title block about 12% of the card height, never wider than 85% of the card. The left margin is about 6% of the width and the bottom margin about 9% of the height.`,
      label.length
        ? `Just above the title: ${list(label, q)} very small (about 2% of the card height) inside one small solid black box with white letters.`
        : "",
      tags.length
        ? `Just below the title: ${list(tags, q)} in one row, very small (about 1.5% of the card height), white at 70% opacity.`
        : "",
      "No store name, no logo, no page number on this page.",
    ];
  },
  /** 안쪽 장 A (사진 + 글, CN149): 사진 꽉 · 아래 1/3 어둡게 · 번호 소제목 + 설명 2~3줄 + 팁 1줄 가운데 정렬 */
  cninner: (texts, q) => {
    const [head = "", ...rest] = texts;
    const tip = rest.length >= 2 && isTip(rest[rest.length - 1]) ? rest[rest.length - 1] : "";
    const body = tip ? rest.slice(0, -1) : rest;
    return [
      "Technique: inner page of an editorial Instagram card-news series (one point per page; every inner page of the series uses this same layout, only the number changes).",
      "One real photograph that shows this page's point fills the whole card; the lower 40% darkens into a soft dark gradient.",
      `Text group in the lower part, centered, with margins of about 7% on each side: first the numbered subheading ${q(head)} in white bold Korean gothic, about 4% of the card height per line, at most two lines.`,
      body.length
        ? `Under it, with a small gap: ${list(body, q)}, each on its own line, regular weight, white, about 2% of the card height, comfortable line spacing — this is body text to read, so keep it small and calm.`
        : "",
      tip
        ? `Last, one line ${q(tip)} in one soft accent color (warm yellow or light orange), same small size, regular weight.`
        : "",
      "Size hierarchy: the subheading is about twice the body text; nothing on this page is bigger than the subheading. No store name, no logo, no badge, no box behind the text.",
    ];
  },
  /** 안쪽 장 B (체크 목록, CN164): 밝은 바탕 · 왼쪽 위 번호 소제목 · 가운데 사진 한 장 · 아래 흰 상자 체크 목록 */
  cnlist: (texts, q) => {
    const [head = "", ...items] = texts;
    return [
      "Technique: inner page of an editorial Instagram card-news series — a checklist page (one point per page).",
      "Background: one light, calm color or a very soft gradient in the series' tone (no busy scene).",
      `Top left, with a margin of about 7%: the numbered subheading ${q(head)} in a bold Korean gothic, dark text, about 4-4.5% of the card height per line, at most two lines.`,
      "In the middle: one real photograph that shows this page's point (a cut-out or a rounded photo card), about 40% of the card height.",
      items.length
        ? `Bottom: one white rounded box (soft shadow) holding ${list(items, q)}, each on its own row with a small simple check mark in front, regular weight, about 2% of the card height, left-aligned, even spacing.`
        : "",
      "No store name, no logo, no badges.",
    ];
  },
  /** 안쪽 장 C (글 중심, 매거진 본문 장): 단색 바탕 · 왼쪽 정렬 소제목 + 본문 여러 줄 · 아래 작은 사진 띠 */
  cntext: (texts, q) => {
    const [head = "", ...rest] = texts;
    const tip = rest.length >= 2 && isTip(rest[rest.length - 1]) ? rest[rest.length - 1] : "";
    const body = tip ? rest.slice(0, -1) : rest;
    return [
      "Technique: inner page of an editorial Instagram card-news series — a text-led magazine page (one point per page).",
      "Background: one calm solid color in the series' tone, with a real photograph only as a narrow strip across the bottom 25% of the card (or no photograph).",
      `Upper part, left-aligned with margins of about 8%: the numbered subheading ${q(head)} in a bold Korean gothic, about 4.5% of the card height per line, at most two lines; one short thin line under it.`,
      body.length
        ? `Under it, left-aligned like a magazine paragraph: ${list(body, q)}, each on its own line, regular weight, about 2.2% of the card height, generous line spacing (1.6).`
        : "",
      tip ? `Then ${q(tip)} in the series' accent color, same small size.` : "",
      "No store name, no logo, no badges, no boxes behind the text.",
    ];
  },
  // ── 여행 · 맛집 · 제품처럼 사진과 이름이 주인공인 분야 (2026-12-01 대표 여행 레퍼런스 6장, README 「분야별 짜임」) ──
  // 넣을 글 첫 줄 = 시리즈 칩(모든 장에 되풀이). 이름표 줄 = 맨 앞 낱말이 ROW_LABELS(Point · Tip · 위치 …)
  /** 큰 표지: 사진 꽉 · 시리즈 칩 · 큰 제목 2줄 · 사진 두 장 콜라주 · 위치 아이콘 부제 · 해시태그 알약 */
  cnbigcover: (texts, q) => {
    const [chip = "", title = "", ...rest] = texts;
    const tags = rest.filter(isTag);
    const sub = rest.filter((t) => !isTag(t));
    return [
      "Technique: cover page of an Instagram card-news series sharing places (travel or food spots), like a lifestyle magazine.",
      "One atmospheric real photograph of the place fills the whole card; the lower part darkens softly for text.",
      chip
        ? `Top left: ${q(chip)} small (about 2.5% of the card height) inside one rounded pill in a soft accent color (for example sage green), with a tiny folder icon before it.`
        : "",
      `Under it, left-aligned: the title ${q(title)} in a white bold Korean gothic, large — each line about 8-9% of the card height, two lines.`,
      "On the right middle: two smaller real photographs of details of the place, as rectangles with thin white borders, slightly overlapping each other like a photo collage.",
      sub.length
        ? `Near the bottom left: a small map pin icon in the accent color and ${list(sub, q)}, white, about 3.5% of the card height; under it one thin white divider line across the card.`
        : "",
      tags.length
        ? `Then ${list(tags, q)} as separate hashtags, each inside an outlined white rounded pill, small (about 2.2% of the card height).`
        : "",
      "No store logo.",
    ];
  },
  /** 이름표 줄 장 (장소 · 가게 · 제품 하나): 사진 꽉 · 칩 · 이름 크게 + 부제 · 구분선 · 이름표 줄 */
  cnspot: (texts, q) => {
    const [chip = "", name = "", ...rest] = texts;
    const rows = rest.filter(isRow);
    const sub = rest.filter((t) => !isRow(t));
    return [
      "Technique: inner page of an Instagram card-news series — one place, shop or item per page, with labeled info rows.",
      "One real photograph of this page's place or item fills the whole card; the lower half darkens softly for text.",
      chip
        ? `Top left: ${q(chip)} in the same small rounded accent-colored pill as the cover.`
        : "",
      `Lower left, left-aligned: the name ${q(name)} in a white bold Korean gothic, about 8% of the card height${sub.length ? `, and under it ${list(sub, q)} about 3.5% of the card height, white` : ""}. Then one thin white divider line.`,
      rows.length
        ? `Under the divider, one row each: ${list(rows, q)}. In every row draw a small dot, then the FIRST word (the label, such as Point, Tip or 위치) in the soft accent color, then the rest of the row in white; about 2.5% of the card height, left-aligned, even spacing.`
        : "",
      "No store logo, no badges.",
    ];
  },
  /** 두 곳 나란히: 바탕 사진 · 안에 사진 두 장(흰 알약 이름표) · 제목 · 두 단 */
  cnduo: (texts, q) => {
    const [chip = "", title = "", ...rest] = texts;
    const groups: { name: string; rows: string[] }[] = [];
    for (const t of rest) {
      if (isRow(t) && groups.length) groups[groups.length - 1].rows.push(t);
      else groups.push({ name: t, rows: [] });
    }
    const [a, b] = groups;
    return [
      "Technique: inner page of an Instagram card-news series — two places on one page.",
      "Background: one soft, slightly darkened real photograph related to both places.",
      chip
        ? `Top left: ${q(chip)} in the same small rounded accent-colored pill as the cover.`
        : "",
      a && b
        ? `Upper half: two inset real photographs with rounded corners and thin white borders, one for ${q(a.name)} and one for ${q(b.name)}, slightly overlapping; on each photo one white pill label carrying that place name in dark text.`
        : "",
      `Lower part: the title ${q(title)} in a white bold Korean gothic, about 7% of the card height, two lines; then one thin white divider line.`,
      a && b
        ? `Under it two columns: left column ${q(a.name)} (white, bold, small) with ${list(a.rows, q)}; right column ${q(b.name)} with ${list(b.rows, q)}. Each row: a small dot, the FIRST word in the soft accent color, the rest in white, about 2.2% of the card height.`
        : "",
      "The two place names appear exactly twice each (once on the photo label, once on the column). No other text.",
    ];
  },
  /** 참여 이벤트 장: 인물 · 장면 사진 · 제목 · 번호 목록 · 구분선 · 경품 줄 */
  cnevent: (texts, q) => {
    const [chip = "", title = "", ...rest] = texts;
    const prize = rest.filter((t) => t.trim().startsWith("경품"));
    const steps = rest.filter((t) => !t.trim().startsWith("경품"));
    return [
      "Technique: participation-event page inside an Instagram card-news series (one page near the end).",
      "One warm real photograph (people enjoying the place, or the place itself) fills the card; the lower half darkens softly.",
      chip
        ? `Top left: ${q(chip)} in the same small rounded accent-colored pill as the cover.`
        : "",
      `Lower part, left-aligned: the title ${q(title)} in a white bold Korean gothic, about 7% of the card height, two lines.`,
      steps.length
        ? `Under it: ${list(steps, q)}, each on its own line, white, about 2.3% of the card height (a line that is a small heading gets a dot in the accent color).`
        : "",
      prize.length
        ? `Then one thin white divider line and ${list(prize, q)}: the first word in the accent color, the rest white.`
        : "",
    ];
  },
  /** 마무리 장 (공유 · 태그 권유 + 계정): 사진 꽉 · 가운데 정렬 */
  cnclose: (texts, q) => {
    const [chip = "", title = "", ...rest] = texts;
    return [
      "Technique: closing page of an Instagram card-news series.",
      "One calm real photograph fills the card, gently darkened.",
      `Centered: ${chip ? `${q(chip)} in the small rounded accent-colored pill, then ` : ""}the title ${q(title)} in a white bold Korean gothic, about 7% of the card height, two lines.`,
      rest[0]
        ? `Lower middle: a small speech-bubble icon with a heart in the accent color, and under it ${q(rest[0])} in white, about 2.5% of the card height.`
        : "",
      rest[1] ? `Bottom: one thin white divider line, then ${q(rest[1])} small, centered.` : "",
      "No price, no discount, no coupon, no button.",
    ];
  },
  /** 요약·저장 장 (CN150): 사진을 어둡게 깔고 가운데 제목 + 점 목록 + 마지막 줄만 강조색 */
  cnsummary: (texts, q) => {
    const [title = "", ...rest] = texts;
    const save = rest.length >= 2 ? rest[rest.length - 1] : "";
    const points = save ? rest.slice(0, -1) : rest;
    return [
      "Technique: summary page at the end of an editorial Instagram card-news series.",
      "A real photograph related to the topic fills the card, darkened evenly (about 60% dark overlay) so the text reads; or one deep solid color if the series has no photograph.",
      `Centered in the middle: the title ${q(title)} in white bold Korean gothic, about 3.5-4% of the card height, one line if possible.`,
      points.length
        ? `Below it a list, left-aligned as one block centered on the card: ${list(points, q)}, each line starting with a small dot, white, regular weight, about 2% of the card height, even spacing.`
        : "",
      save ? `At the end, ${q(save)} in one soft accent color, same small size.` : "",
      "No store name, no logo, no badges.",
    ];
  },
  /** 가게 장 (마지막 한 장): 가게 이름은 여기서만 크게, 할인 · 쿠폰 없음 */
  cnshop: (texts, q) => {
    const [name = "", ...rest] = texts;
    return [
      "Technique: last page of an editorial Instagram card-news series — a quiet sign-off from the shop that wrote it.",
      "Background: the same tone as the series (a softly blurred real photograph of the shop's world, or one calm solid color), lots of empty space.",
      `Centered: the shop name ${q(name)} in a bold Korean gothic, about 5% of the card height.`,
      rest.length
        ? `Under it, small (about 2% of the card height), regular weight: ${list(rest, q)}, each on its own line.`
        : "",
      // 시험 6장(2026-12-01 필라테스): 가게 장에 가게 이름이 두 번 · 표지의 해시태그 줄을 따라 씀
      "The shop name appears exactly once on this page. No hashtags and no other text from the cover or other pages.",
      "Nothing else: no price, no discount, no coupon, no button, no arrow, no 'follow' or 'save' icons.",
    ];
  },
};

/** 레퍼런스 세트 카드뉴스 "만들지 말 것"(X 17장) + 정보형이 홍보형으로 새지 않게 (지침 1장) */
const CARD_NEVER =
  "Never: glossy or clay-like 3D objects or 3D balloon letters, subtitle-style outlined letters, characters or mascots, arch-shaped photo masks, before-and-after comparisons, camera or app screen elements, starbursts, ribbons, confetti, coupons, price tags, discount badges, buttons or 'event' labels.";
const CARD_COMMON =
  "This is editorial content to read and save, not an advertisement: calm and clean like a magazine page by a brand's content editor, generous margins, few words, the photograph plus white text and at most one soft accent color. Keep every text well inside the edges. Never break a Korean word across two lines. Products, packages and labels carry no readable words, store names or brand names. Every number in these instructions (percentages, sizes) is a measurement for you, never text.";

/** 시험 1벌(2026-12-01 국밥 4장): 안쪽 장 · 요약 · 가게 장이 표지와 똑같은 사진(같은 그릇 · 같은 탁자 · 같은 각도)으로 나옴 → 장마다 다른 장면 */
const OWN_SHOT =
  "This page has its own photograph, different from the cover and the other pages: a different moment, angle or close-up detail that shows this page's point (for example hands doing the step, an ingredient up close, the scene from another side). Never repeat the same shot, the same framing or the same arrangement.";

export function cardDesign(look: CardLook, texts: string[], q: Q): string[] {
  return [
    ...DESIGNS[look](texts, q),
    look === "cncover" || look === "cnbigcover" ? "" : OWN_SHOT,
    REAL,
    CARD_COMMON,
    CARD_NEVER,
  ].filter(Boolean);
}

/** 카드뉴스 지시문 첫 줄 (홍보 포스터 말 대신) */
export function cardOpening(
  format: string,
  industry: string,
  draft: boolean,
  photoFirst: boolean,
): string {
  const what = `${format} page of a Korean Instagram card-news series (editorial content people read and save, not an advertisement)${industry.trim() ? ` written by a ${industry}` : ""}`;
  return draft
    ? `${photoFirst ? "The first image" : "This image"} is a rough draft of ${what}. Use it ONLY for its content (which texts); do not copy its layout, fonts, colors or boxes.`
    : `Create ${what}.`;
}
