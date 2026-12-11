import { formatPrice, type AiCopy } from "./copy";
import { toPosterLine } from "./posterLine";
import { PRICE_CUT, amount, priceCut } from "./priceCut";
import { CREDIT_COST } from "@/lib/credits/plans";
import { INDUSTRIES, INDUSTRY_TILES, type IndustryId } from "./brief";
import type { ShopInput } from "./options";
import {
  OWNER_LINES,
  familyOf,
  situationsFor,
  type Situation,
  type SituationText,
} from "./situations";
import {
  DRAFT_LAYOUT_IDS,
  WEB_LOOKS,
  WEB_REAL_LOOKS,
  draftTexts,
  type DraftAspect,
  type DraftInput,
  type DraftLayout,
  type DraftPaletteId,
  type FullLook,
} from "@/components/admin/fullDraft";

/** 전체 렌더 엔진의 손님 화면 쪽 순수 값 · 계산 (화면 · 서버 공용). 한 번 만들기 = 서로 다른 디자인 4장(무료 체험 2장). */
// 온라인 크기: 블로그 · 웹 배너(가로 16:9) · 세로 배너(9:16). 인스타 피드는 1:1 과 4:5
export const FULL_SIZE_IDS = ["a2", "sns", "sns45", "web", "story"] as const;
export const FULL_SIZE_ASPECT: Record<(typeof FULL_SIZE_IDS)[number], DraftAspect> = {
  a2: "3:4",
  sns: "1:1",
  sns45: "4:5",
  web: "16:9",
  story: "9:16",
};
export function isFullSize(sizeId: string | undefined): sizeId is (typeof FULL_SIZE_IDS)[number] {
  return (FULL_SIZE_IDS as readonly string[]).includes(sizeId ?? "");
}

/** 손님이 고르는 디자인 (손님에게는 기법 이름 대신 레퍼런스 그림과 짧은 이름) */
export const CUSTOMER_LOOKS = [
  "studio",
  "retro",
  "arch",
  "sticker",
  "annotate",
  "duotone",
  "pattern",
  "bleed",
  "block",
  "minimal",
] as const satisfies readonly FullLook[];
/** 기법을 안 고르면 그리는 넷 (짜임이 서로 확실히 다르게: 누끼 + 큰 배경 글자 / 레트로 인쇄 / 아치 틀 / 스티커) */
export const DEFAULT_LOOKS: readonly CustomerLook[] = ["studio", "retro", "arch", "sticker"];
/** 예전 손님 디자인: 고르는 칸에서는 뺐지만 내 디자인에서 다시 열고 다른 디자인 받기는 그대로 되게 남긴다. */
export const LEGACY_LOOKS = [
  "free",
  "now",
  "real",
  "halves",
  "bento",
  "receipt",
] as const satisfies readonly FullLook[];
export type CustomerLook =
  | (typeof CUSTOMER_LOOKS)[number]
  | (typeof LEGACY_LOOKS)[number]
  | (typeof MEDICAL_LOOKS)[number]
  | (typeof EXTRA_LOOKS)[number]
  | (typeof WEB_LOOKS)[number]
  | (typeof WEB_REAL_LOOKS)[number];
/** 업종마다 정해 두는 디자인 (근거 docs/design/reference-techniques.md). 어느 업종에 나오는지는 INDUSTRY_LOOKS. */
export const EXTRA_LOOKS = [
  "darktable",
  "callout",
  "macro",
  "bodycrop",
  "triptych",
  "mono",
  "serif",
  "glyph",
  "brushv",
  "riso",
  "diner",
  "popcollage",
  "scrapbook",
  "datebig",
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
  "estquiet",
] as const satisfies readonly FullLook[];
/** 메뉴 이름·가격을 칸·줄마다 따로 받는 기법 — 글은 gridTexts 로 이름·가격을 따로 넣고, 서버에 items 를 보낸다 */
export const ITEM_LOOKS: ReadonlySet<string> = new Set([
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
]);
/** 상업 레이아웃 — 아래 띠에 전화 · 주소를 넣는다 */
export const CONTACT_LOOKS: ReadonlySet<string> = new Set([
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estprice",
  "estcare",
  "medgrid",
  "medchart",
  "mednotice",
  "medclean",
  "medmodel",
  "medface",
  "medframe",
  "medprofile",
]);
/** 의료 업종군(병원 · 한의원 · 치과) 디자인. medclean 은 고르는 목록에서 빠지고 예전 디자인 다시 열기용으로만 남는다. */
export const MEDICAL_LOOKS = [
  "medgrid",
  "medchart",
  "mednotice",
  "medclean",
  "medmodel",
  "medface",
  "medframe",
  "medprofile",
] as const satisfies readonly FullLook[];
/** 시술 · 진료 홍보에만 쓰는 디자인 (얼굴에 부위를 짚는 짜임이라 휴진 · 진료 시간 안내에는 맞지 않음) */
const TREATMENT_LOOKS: ReadonlySet<string> = new Set(["medface", "medframe"]);
/** 웹배너 디자인 틀 (16:9 전용 · 업종 목록에는 없고 이벤트 종류로 고름 — webEvents.ts) */
export { WEB_LOOKS, WEB_REAL_LOOKS };
export const ALL_CUSTOMER_LOOKS = [
  ...CUSTOMER_LOOKS,
  ...LEGACY_LOOKS,
  ...MEDICAL_LOOKS,
  ...EXTRA_LOOKS,
  ...WEB_LOOKS,
  ...WEB_REAL_LOOKS,
] as const;
/** img = 기본 레퍼런스 그림 (없으면 null → 짜임 그림 LookSketch) */
export const LOOK_INFO: Record<CustomerLook, { name: string; img: string | null }> = {
  // 기본 그림(업종 안 고름) = 음식점 예시, 없는 것은 카페 예시
  studio: { name: "매거진 커버", img: "/create/looks/cafe/studio.webp" },
  bleed: { name: "풀 사진", img: "/create/looks/food/bleed.webp" },
  block: { name: "컬러 블록", img: "/create/looks/food/block.webp" },
  minimal: { name: "미니멀", img: "/create/looks/fitness/minimal.webp" },
  arch: { name: "아치 프레임", img: "/create/looks/food/arch.webp" },
  halves: { name: "스플릿", img: null },
  bento: { name: "벤토 그리드", img: null },
  sticker: { name: "스티커 배지", img: "/create/looks/food/sticker.webp" },
  annotate: { name: "손글씨 메모", img: "/create/looks/food/annotate.webp" },
  duotone: { name: "듀오톤", img: "/create/looks/food/duotone.webp" },
  receipt: { name: "영수증", img: null },
  pattern: { name: "반복 패턴", img: "/create/looks/food/pattern.webp" },
  retro: { name: "레트로", img: "/create/looks/food/retro.webp" },
  free: { name: "감성 사진", img: "/create/looks/free.webp" },
  // 의료 업종군
  medgrid: { name: "진료 안내판", img: null },
  medchart: { name: "의학 그래픽", img: null },
  mednotice: { name: "달력 안내", img: null },
  medclean: { name: "사물 화보", img: null },
  medmodel: { name: "건강 인물", img: null },
  medface: { name: "시술 포인트", img: null },
  medframe: { name: "시술 화보", img: null },
  medprofile: { name: "의료진 프로필", img: null },
  darktable: { name: "한상 다크", img: null },
  callout: { name: "메뉴 라벨", img: null },
  // 레퍼런스 기법 (예시 그림이 없으면 짜임 그림 LookSketch)
  macro: { name: "질감 접사", img: null },
  bodycrop: { name: "부분 클로즈업", img: null },
  triptych: { name: "3단 나눔", img: null },
  mono: { name: "흑백 + 한 색", img: null },
  serif: { name: "세리프 화보", img: null },
  glyph: { name: "큰 한 글자", img: null },
  brushv: { name: "세로 붓글씨", img: null },
  riso: { name: "리소 그림", img: null },
  diner: { name: "다이너", img: null },
  popcollage: { name: "팝 콜라주", img: null },
  scrapbook: { name: "스크랩북", img: null },
  datebig: { name: "큰 날짜", img: null },
  // 정보 패널: 위 주인공 + 큰 제목, 아래 정보 패널, 맨 아래 연락처 띠
  infopanel: { name: "정보 패널", img: null },
  // 상업 레이아웃
  promohero: { name: "모델 크게", img: null },
  promolist: { name: "체크·가격 줄", img: null },
  promoband: { name: "사진 + 강조 띠", img: null },
  // 에스테틱 디자인 세트
  estcard: { name: "인물 + 가격 카드", img: null },
  estface: { name: "얼굴 클로즈업", img: null },
  estprice: { name: "인물 가격표", img: null },
  eststill: { name: "정물 한 컷", img: null },
  estcare: { name: "관리 장면", img: null },
  estquiet: { name: "여백 안내", img: null },
  // 웹배너
  wbside: { name: "글 + 상품 한쪽", img: null },
  wbcenter: { name: "가운데 제목", img: null },
  wbsplit: { name: "반반", img: null },
  // 실물 사진 + 큰 할인 숫자 · 파스텔 기획전 띠 · 배달앱 진한 바탕 + 아래로 잘린 음식
  wbsale: { name: "할인 크게", img: null },
  wbweek: { name: "기획전 띠", img: null },
  wbdeliver: { name: "배달앱 띠", img: null },
  // 톤온톤 문양 + 명조 · 사진 가득 + 붓글씨 · 어두운 질감 + 원형 사진 · 광택 숫자
  wbmotif: { name: "문양 바탕", img: null },
  wbphoto: { name: "사진 + 붓글씨", img: null },
  wbcircle: { name: "원형 사진", img: null },
  wbglow: { name: "빛나는 숫자", img: null },
  wbbridge: { name: "양쪽 글 + 가운데 상품", img: null },
  now: { name: "콜라주", img: "/create/looks/now.webp" },
  real: { name: "사진 콜라주", img: "/create/looks/real.webp" },
};
export function isCustomerLook(v: unknown): v is CustomerLook {
  return typeof v === "string" && (ALL_CUSTOMER_LOOKS as readonly string[]).includes(v);
}
/**
 * 업종별 레퍼런스: 그림 = public/create/looks/{업종}/{기법}.webp (가짜 가게 이름 · 숫자로 만든 우리 결과물만).
 * 여기 적힌 것만 쓴다 (없을 때는 lookImage).
 */
export const INDUSTRY_LOOK_REFS: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 헤어 = 얼굴이 보이는 모델 · 네일 = 시술 받은 손. 견본은 칭찬 줄이 없는 그림만 쓰고, 빠진 칸은 짜임 그림으로 보인다
  skin: ["estcard", "estface", "estprice", "eststill", "estcare", "estquiet"],
  nail: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "macro",
  ],
  hair: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "minimal",
    "serif",
  ],
  // 헬스는 헬스장 그림만 (필라테스 그림은 헬스장 사장님에게 맞지 않음)
  fitness: [
    "infopanel",
    "promolist",
    "promoband",
    "bleed",
    "block",
    "bodycrop",
    "mono",
    "triptych",
  ],
  // 병원은 의료 디자인 세트 견본만, 시술 홍보 견본이 먼저
  clinic: ["medface", "medframe", "medchart", "medmodel", "mednotice", "medgrid"],
  academy: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "minimal",
  ],
  store: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
  cafe: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "riso",
    "scrapbook",
    "diner",
    "popcollage",
    "minimal",
    "macro",
    "callout",
    "serif",
  ],
  food: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "darktable",
    "brushv",
    "minimal",
    "glyph",
    "callout",
    "diner",
  ],
};

/**
 * 디자인 고르는 칸에 보일 레퍼런스 그림: 업종을 골랐으면 그 업종의 그 기법 그림, 없으면 짜임 그림(null) —
 * 다른 업종 그림을 보이면 "이 업종 = 이 디자인"처럼 읽힌다. 업종을 안 골랐으면 기본 그림.
 */
export function lookImage(look: CustomerLook, industry: IndustryId | ""): string | null {
  if (!industry || industry === "etc") return LOOK_INFO[look].img;
  return INDUSTRY_LOOK_REFS[industry]?.includes(look)
    ? `/create/looks/${industry}/${look}.webp`
    : null;
}

/** 무료 체험(2장)에서 기법을 안 골랐을 때: 1번 = 누끼(매거진 커버), 2번 = 사진이 배경을 덮은 것(풀 사진) */
export const TRIAL_LOOKS: readonly CustomerLook[] = ["studio", "bleed"];

/**
 * 고른 기법으로 장수만큼 채운다. 모자라면 되풀이하지 않고 상황(없으면 기본)의 디자인 → 그 업종 디자인 순서로 다른 것을 채우고,
 * 고를 수 있는 디자인이 칸보다 적을 때만 되풀이한다.
 */
export function slotLooks(
  chosen: readonly CustomerLook[],
  count: number,
  situation?: { looks: readonly CustomerLook[] },
  pool: readonly CustomerLook[] = [],
): CustomerLook[] {
  const fill = situation ? situation.looks : count <= 2 ? TRIAL_LOOKS : DEFAULT_LOOKS;
  const out: CustomerLook[] = [];
  for (const l of [...chosen, ...fill, ...pool])
    if (out.length < count && !out.includes(l)) out.push(l);
  for (let i = 0; out.length < count && out.length > 0; i++) out.push(out[i]);
  return out;
}

/** 밑그림 배치: 장마다 다르게 (콜라주·실사 콜라주는 밑그림 배치를 따라가므로 같은 기법이 두 번 나와도 다르게 보이게) */
export function slotLayout(i: number): DraftLayout {
  const order: DraftLayout[] = ["right", "left", "center", "split", "heroTop", "card"];
  return order[i % order.length] ?? DRAFT_LAYOUT_IDS[0];
}

/** 업종마다 밑그림 색 (밑그림 색은 콜라주·실사 콜라주의 색감으로 이어짐) */
const INDUSTRY_PALETTE: Record<IndustryId, DraftPaletteId> = {
  skin: "rose",
  nail: "rose",
  hair: "mocha",
  food: "chicken",
  cafe: "berry",
  fitness: "navy",
  clinic: "sky",
  academy: "navy",
  store: "sage",
  etc: "coral",
};
export function paletteFor(industry: IndustryId | "", i = 0): DraftPaletteId {
  const base = industry ? INDUSTRY_PALETTE[industry] : "cream";
  // 같은 기법이 두 번 나오면 둘째는 다른 색으로
  return i < 4 ? base : "cream";
}

/** 큰 제목 고르기: 상황 이름("첫 방문 할인")과 같은 후보는 결과가 다 같아 보여 건너뛴다. 모두 같으면 첫 후보 그대로 (지어내지 않음). */
export function pickTitle(titles: readonly string[], situationLabel = ""): string {
  const key = (t: string) => t.replace(/[\s·.,!?~\n]/g, "");
  const sit = key(situationLabel);
  return titles.find((t) => t.trim() && (!sit || key(t) !== sit)) ?? titles[0] ?? "";
}

/**
 * 줄이 길면 띄어쓰기 자리에서만 자른다 (낱말 · 숫자 중간에서 자르면 글자 검사가 "빠진 글"로 떨어뜨림).
 * 띄어쓰기가 없으면 그대로 두고 밑그림이 글자 크기를 줄여 맞춘다 (fullDraft).
 */
export function clipWords(line: string, max: number): string {
  if (line.length <= max) return line;
  const cut = line.slice(0, max + 1).lastIndexOf(" ");
  return cut > 0 ? line.slice(0, cut).trim() : line;
}
/**
 * 큰 제목 두 줄: 줄바꿈이 있으면 두 줄까지 그대로, 너무 긴 한 줄은 첫 줄이 둘째 줄보다 짧지 않고 길이가 가장 비슷한 낱말 사이에서 나눈다.
 * 두 줄로도 안 들어가면 그때만 둘째 줄을 낱말 끝에서 자른다 — 사장님 낱말이 말없이 빠지지 않게.
 */
export function headLines(title: string, max: number): string[] {
  const rows = title
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (rows.length !== 1 || rows[0].length <= max)
    return rows.slice(0, 2).map((l) => clipWords(l, max));
  const line = rows[0];
  const splits = [...line.matchAll(/ +/g)].map(
    (m) =>
      [line.slice(0, m.index).trim(), line.slice((m.index ?? 0) + m[0].length).trim()] as const,
  );
  const fits = splits.filter(([a, b]) => a && b && a.length <= max && b.length <= max);
  const gap = ([a, b]: readonly [string, string]) => Math.abs(a.length - b.length);
  const pick =
    fits.filter(([a, b]) => a.length >= b.length).sort((x, y) => gap(x) - gap(y))[0] ??
    [...fits].sort(
      (x, y) => Math.max(x[0].length, x[1].length) - Math.max(y[0].length, y[1].length),
    )[0];
  if (pick) return [pick[0], pick[1]];
  const first = clipWords(line, max);
  const rest = line.slice(first.length).trim();
  return rest ? [first, clipWords(rest, max)] : [first];
}
/** 큰 제목 한 줄 최대 글자 (밑그림이 가장 긴 줄에 맞춰 글자를 줄이므로 넉넉히) */
const HEAD_LINE_MAX = 18;

// 정가 → 판매가("9,000원 → 8,000원") 판단은 priceCut.ts 한 곳 (문답과 같이 씀)
export { priceCut };
/** 뜻 없이 붙는 말 — 앞 두 낱말이 같은 줄 뒤에 이것만 남으면 같은 줄 ("오픈 기념 순대국밥" 다음 "오픈 기념 할인") */
const BARE_TAIL = /^(?:할인|이벤트|행사|혜택|특가|진행|안내|중|세일)+$/;
/** 줄의 첫 두 낱말 — 뒤에 빈 말만 남는 줄만 (다른 숫자 · 낱말이 있으면 다른 정보라 견주지 않음: "등록하면 PT 1회 무료" · "2회 무료") */
function lead2(l: string): string {
  const w = l
    .split(/[\s·]+/)
    .map(squash)
    .filter(Boolean);
  return w.length >= 2 ? `${w[0]}|${w[1]}` : "";
}
const bareAfterLead = (l: string) => {
  const w = l
    .split(/[\s·]+/)
    .map(squash)
    .filter(Boolean);
  return w.length >= 3 && BARE_TAIL.test(w.slice(2).join(""));
};

/** 밑그림에 들어갈 글 (머리글 · 큰 제목 두 줄 · 특징 두 줄 · 가격 · 가게 이름). 가격은 첫 메뉴 가격, 없으면 혜택 */
/** sit = 상황 칸에 적은 값: 머리글과 특징 줄 앞자리에 그대로 넣어 글자 검사가 포스터에 있는지 확인하게 한다 */
/** more = 정가 → 판매가를 찾을 다른 글 (정가가 손님 글에만 있을 때) */
export function draftFrom(
  shop: ShopInput,
  copy: AiCopy | null,
  title: string,
  sit?: SituationText | null,
  more: readonly string[] = [],
): DraftInput {
  const priced = shop.menus.filter((m) => m.name.trim() && m.price.trim());
  // 메뉴가 둘 넘으면 가격 자리 대신 "이름 가격" 줄로 모두 넣는다
  const menuLines =
    priced.length > 1
      ? priced.slice(0, OWNER_LINES).map((m) => `${m.name.trim()} ${formatPrice(m.price)}`)
      : [];
  const menu = priced.length === 1 ? priced[0] : undefined;
  // 사장님 문장은 끝맺음만 이름꼴로 (posterLine.ts toPosterLine)
  // 정가 → 판매가 줄이 있으면 판매가는 가격 칸, 정가는 정가 칸(줄 긋기는 STRIKE_RULE)으로 옮기고 줄에서는 그 금액 쌍을 뺀다
  const cut = priceCut([
    title,
    shop.benefit,
    ...(copy?.subs ?? []),
    ...(copy?.points ?? []),
    ...more,
  ]);
  const strip = (l: string) =>
    cut
      ? l
          .replace(new RegExp(PRICE_CUT.source, "g"), (m, a: string, b: string) =>
            amount(a) === amount(cut.was) && amount(b) === amount(cut.now) ? " " : m,
          )
          .replace(/\s{2,}/g, " ")
          .replace(/^[\s,·:]+|[\s,·:]+$/g, "")
      : l;
  const benefit = toPosterLine(strip(shop.benefit.trim()));
  // 가격 자리 = 메뉴 하나면 그 가격, 정가 → 판매가 줄이 있으면 판매가, 메뉴가 없으면 혜택 (14자 안일 때만 — 길면 잘리지 않게 특징 줄로)
  const price = menu
    ? formatPrice(menu.price)
    : menuLines.length
      ? ""
      : cut
        ? formatPrice(cut.now)
        : benefit.length <= 14
          ? benefit
          : "";
  const was = cut && amount(price) === amount(cut.now) ? formatPrice(cut.was) : "";
  // 가격 칸 · 정가 칸에 든 금액 — AI 특징 줄 · 큰 제목이 같은 금액을 다시 쓰면 뺀다 (같은 금액 두 번)
  const shownAmounts = new Set(was ? [amount(price), amount(was)] : []);
  const repeatsAmount = (l: string) =>
    (l.match(/(?:\d{1,3}(?:,\d{3})+|\d+)\s*원/g) ?? []).some((t) => shownAmounts.has(amount(t)));
  // 사장님이 적은 줄(상황 칸 값 · 메뉴 · 못 들어간 혜택 · 기간)은 특징 줄 앞자리에 그대로. 네 줄까지라 혜택 · 기간이 먼저, 메뉴는 남은 자리만
  // 정가 → 판매가를 가격 칸으로 옮겼으면 큰 제목의 그 금액 쌍 · 그 가격만 있는 줄은 뺀다
  const headRows = title
    .replace(/\\n/g, "\n")
    .split("\n")
    .map((l) => toPosterLine(strip(l)))
    .filter((l) => !(/^[\d,\s원]+$/.test(l) && shownAmounts.has(amount(l))));
  const headline = headLines(headRows.join("\n"), HEAD_LINE_MAX).join("\n");
  // 큰 제목에 이미 들어간 사장님 줄은 특징 줄에 다시 넣지 않는다 (낱말 순서만 바꾼 줄도). 낱말은 통째로 견주고 쉼표 · 가운뎃점은 squash 가 지운다
  // 금액 낱말은 숫자만 견준다 ("2000" = "2,000원")
  const word = (w: string) => (/^\d+원?$/.test(w) ? w.replace(/원$/, "") : w);
  const headWords = new Set(
    headline
      .split(/[\s·]+/)
      .map(squash)
      .filter(Boolean)
      .map(word),
  );
  const inHead = (l: string) => {
    if (squash(l).length >= 4 && squash(headline).includes(squash(l))) return true;
    const words = l
      .split(/[\s·]+/)
      .map(squash)
      .filter(Boolean)
      .map(word);
    return words.length >= 2 && words.every((w) => headWords.has(w));
  };
  const sitPts = (sit?.points ?? []).map(toPosterLine).filter((l) => !inHead(l));
  // 혜택 · 기간이 계절 낱말 하나("연말")면: 머리글 · 큰 제목에 이미 있으면 빼고, 없으면 "연말 기간" (말하지 않은 "한정"을 붙이지 않음)
  const seen = `${headline} ${toPosterLine(sit?.label || ((copy?.own ? copy.label : copy?.tag) ?? "").trim())}`;
  const tail = [
    ...(benefit && benefit !== price ? [seasonLine(benefit, seen)] : []),
    seasonLine(toPosterLine(shop.period.trim()), seen),
  ].filter((l) => l && !inHead(l));
  const room = Math.max(1, OWNER_LINES - sitPts.length - tail.length);
  // 내가 쓴 문구의 부제 = 사장님이 확인한 글 → 특징 줄 맨 앞에 그대로 (밑그림에 없으면 글자 검사도 빠진 것을 모른다)
  const ownSub = copy?.own ? copy.subs.map(toPosterLine).filter((s) => s && !inHead(s)) : [];
  const ownAll = [
    ...ownSub,
    ...sitPts,
    ...menuLines.filter((l) => !inHead(l)).slice(0, room),
    ...tail,
  ]
    .filter(Boolean)
    .map((l) => l.slice(0, OWNER_LINE_MAX));
  // 앞 두 낱말이 같은 줄은 한 번만 — 부제 · 상황 칸 · 메뉴 줄은 빼지 않고, 혜택 · 기간 · AI 특징만
  const leads = new Set(
    ownAll
      .filter((l) => !tail.includes(l))
      .map(lead2)
      .filter(Boolean),
  );
  const own = ownAll.filter((l) => {
    if (!tail.includes(l)) return true;
    const k = lead2(l);
    if (k && leads.has(k) && bareAfterLead(l)) return false;
    if (k) leads.add(k);
    return true;
  });
  // AI 특징: 사장님 줄이나 앞 줄과 거의 같은 줄 · 업종 이름만 있는 줄은 뺀다
  // 손님 글을 그대로 붙이지 않는다: 문장 · 긴 줄은 PROMO 문구가 그 숫자를 다 담았으면 빼고(숫자가 빠지게 되면 남김), PROMO 특징이 있으면 숫자 없는 긴 줄도 뺀다
  const digits = (t: string) => t.replace(/,/g, "").replace(/(\d+)\s*만/g, "$1");
  const written = copy?.own ? [] : (copy?.points ?? []);
  const covered = digits([headline, price, was, ...written].join(" "));
  const rawLine = (l: string) => l.length > 24 || /[.!?]\s*\S/.test(l) || /(?:요|다)$/.test(l);
  const keepOwn = own.filter((l) => {
    if (!rawLine(l) || copy?.own) return true;
    const nums = digits(l).match(/\d+/g) ?? [];
    return nums.length ? nums.some((n) => !covered.includes(n)) : !written.length;
  });
  const aiPoints: string[] = [];
  // 머리글: 사장님이 쓴 머리글이 아니면, 큰 제목과 같은 뜻만 되풀이할 때 뺀다
  const rawLabel = toPosterLine(
    sit?.label || ((copy?.own ? copy.label : copy?.tag) ?? "").trim(),
  ).slice(0, 16);
  const label =
    !sit?.label && copy?.own ? rawLabel : addsNothing(rawLabel, [headline]) ? "" : rawLabel;
  // AI 특징: 큰 제목 · 머리글에 없는 정보만. 정가 → 판매가 금액 쌍, 가격 칸 금액을 다시 쓴 줄, 앞 줄과 앞 두 낱말이 같은 줄은 뺀다
  for (const p of (copy?.points ?? []).map((l) => toPosterLine(strip(l))))
    if (
      p &&
      !mentionsIndustry(p) &&
      !contactFiller(p) &&
      !inHead(p) &&
      !repeatsAmount(p) &&
      !(leads.has(lead2(p)) && bareAfterLead(p)) &&
      !addsNothing(p, [headline, label, ...keepOwn]) &&
      !keepOwn.some((o) => nearSame(o, p)) &&
      !aiPoints.some((q) => nearSame(q, p))
    ) {
      aiPoints.push(p);
      if (lead2(p)) leads.add(lead2(p));
    }
  // 큰 제목에 이미 있는 가격은 가격 칸에 또 넣지 않는다. 가격 칸에 들어간 짧은 혜택 줄도 낱말 · 금액이 모두 제목에 있으면 뺀다
  const priceShown =
    price && (squash(headline).includes(squash(price)) || inHead(price)) ? "" : price;
  return {
    shop: shop.name.trim().slice(0, 20) || "우리 가게",
    // 머리글은 한국어만 (영문은 글자 검사가 읽지 않아 늘 "빠진 글"이 됨): 직접 넣기면 적은 머리글, 자동이면 분석의 tag
    label,
    headline,
    // 사장님이 적은 줄이 먼저, 세 줄까지 (없으면 AI 특징 두 줄). AI 특징 가운데 사장님 줄에 이미 들어 있는 것은 뺀다
    points: [...keepOwn, ...aiPoints.map((p) => clipWords(p, 20))]
      .slice(0, keepOwn.length ? Math.max(3, Math.min(keepOwn.length, OWNER_LINES)) : 3)
      .join("\n"),
    price: priceShown.slice(0, 14),
    // 정가는 판매가가 가격 칸에 있을 때만 (그림 지시의 STRIKE_RULE 이 붙는 자리)
    was: priceShown ? was.slice(0, 14) : "",
  };
}

/**
 * 상황 카드 그림: 그 상황에 어울리는 디자인 넷 중 업종 예시 그림이 있는 것.
 * 같은 업종 안에서 앞 카드가 쓴 그림은 건너뛴다 (다 겹치면 겹쳐도 씀, 하나도 없으면 null).
 */
/** 상황별 예시 그림 (public/create/situations/{상황 id}.webp, 가짜 가게). 여기 없는 상황은 업종 예시 그림을 쓴다. */
export const SITUATION_REFS: ReadonlySet<string> = new Set<string>([
  "hair-sale",
  "hair-new",
  "hair-welcome",
  "food-new",
  "food-sale",
  "food-price",
  "cafe-new",
  "cafe-order",
]);
/** 한 번 만들기에 그리는 장수: 무료 체험 · 안내문 상황(휴무 · 시간표 · 가격표 등)은 2장, 나머지 4장. 서버도 같은 규칙으로 크레딧을 뺀다. */
export function fullCount(trial: boolean, situation?: Pick<Situation, "renders">): 2 | 4 {
  return trial ? 2 : (situation?.renders ?? 4);
}
export function fullCost(trial: boolean, situation?: Pick<Situation, "renders">): number {
  return trial
    ? CREDIT_COST.fullTrial
    : situation?.renders === 2
      ? CREDIT_COST.fullNotice
      : CREDIT_COST.full;
}

/** 사장님이 적은 줄 한 줄 최대 글자 수 (서버 글 한도 40 안) */
export const OWNER_LINE_MAX = 40;

/** 격자 카탈로그 칸: 이름과 가격을 둘 다 적은 메뉴, 6칸까지 (사장님이 적은 그대로) */
export type GridCell = { name: string; price: string };
export function gridItems(shop: Pick<ShopInput, "menus">): GridCell[] {
  return shop.menus
    .filter((m) => m.name.trim() && m.price.trim())
    .slice(0, 6)
    .map((m) => ({ name: m.name.trim().slice(0, 24), price: formatPrice(m.price).slice(0, 14) }));
}
/**
 * 격자 카탈로그에 넣을 글: 칸마다 이름·가격이 따로 놓이므로 "이름 가격" 한 줄(메뉴 줄)은 빼고 이름과 가격을 따로 넣는다
 * (한 줄로 넣으면 글자 검사가 "빠진 글"로 봄). 같은 가격은 한 번만. 칸이 둘보다 적으면 보통 글 그대로.
 */
export type Contact = { phone: string; address: string };
/** 한 칸에 넣을 글: 메뉴 이름·가격을 따로 받는 기법은 gridTexts, 상업 레이아웃은 아래 띠의 전화·주소까지 (서버 한도 18줄·한 줄 40자) */
export function lookTexts(
  look: string,
  d: DraftInput,
  items: readonly GridCell[],
  contact?: Contact | null,
): string[] {
  const base = ITEM_LOOKS.has(look) ? gridTexts(d, items) : draftTexts(d);
  if (!CONTACT_LOOKS.has(look) || !contact) return base;
  const extra = [contact.phone, contact.address]
    .map((t) => t.trim().slice(0, 40))
    .filter((t) => t && !base.includes(t));
  return [...base, ...extra].slice(0, 18);
}
export function gridTexts(d: DraftInput, items: readonly GridCell[]): string[] {
  if (items.length < 2) return draftTexts(d);
  const isMenuLine = (l: string) => items.some((it) => l.trim().startsWith(it.name));
  const shop = d.shop.trim();
  const base = draftTexts({
    ...d,
    points: d.points
      .split("\n")
      .filter((l) => !isMenuLine(l))
      .join("\n"),
  }).filter((t) => t !== shop);
  const prices = [...new Set(items.map((it) => it.price))];
  return [...base, ...items.map((it) => it.name), ...prices, shop].filter(Boolean).slice(0, 18);
}
/** 밑그림 특징 줄 가운데 사장님이 적은 줄 (상황 칸 값 · 혜택 · 기간). 서버의 되풀이 검사가 이 줄은 한 번만 나오게 본다. */
export function ownerLines(
  draft: DraftInput,
  shop: ShopInput,
  sit?: SituationText | null,
): string[] {
  const menus = shop.menus
    .filter((m) => m.name.trim() && m.price.trim())
    .map((m) => `${m.name.trim()} ${formatPrice(m.price)}`);
  // draftFrom 이 사장님 줄을 이름꼴로 바꾸므로 같은 꼴로 견준다
  const mine = new Set(
    [...(sit?.points ?? []), ...menus, shop.benefit.trim(), shop.period.trim()]
      .map(toPosterLine)
      .filter(Boolean)
      .map((l) => l.slice(0, OWNER_LINE_MAX)),
  );
  const lines = draft.points.split("\n").filter((l) => mine.has(l));
  // 적은 값 그대로 (예: 날짜) — 앞 낱말만 바꿔 다시 쓴 줄도 되풀이로 잡게
  const values = (sit?.values ?? []).filter(
    (v) => !lines.includes(v) && lines.some((l) => l.includes(v)),
  );
  return [...lines, ...values];
}
const squash = (t: string) => t.replace(/[\s·,]/g, "");
/** 업종 이름만 있는 줄 (특징 줄에서 뺌) */
const INDUSTRY_LABELS = [...INDUSTRIES.map((i) => i.label), ...INDUSTRY_TILES.map((t) => t.label)];
const INDUSTRY_NAMES: ReadonlySet<string> = new Set(INDUSTRY_LABELS.map(squash));
/** 여러 업종을 묶은 칸 이름 ("헬스·필라테스·요가") — 이 이름이 든 줄은 가게가 셋 다 하는 것처럼 읽혀 뺀다 */
const INDUSTRY_GROUPS = INDUSTRY_LABELS.filter((l) => l.includes("·")).map(squash);
/** 아래 띠(전화 · 주소)가 이미 하는 말 — "용호동 위치" · "전화 문의" · "예약 문의" */
export const contactFiller = (line: string) =>
  /(?:위치|문의|연락|오시는\s*길|전화)$/.test(line.trim()) ||
  /^(?:전화|문의|연락처|주소)/.test(line.trim());
/** 혜택 · 기간이 계절 낱말 하나("연말")일 때의 줄: 머리글 · 큰 제목(seen)에 이미 있으면 빈 줄(뺌), 없으면 "연말 기간" (말하지 않은 "한정"을 붙이지 않음). */
export const seasonLine = (l: string, seen: string): string => {
  const w = l.trim();
  if (!/^(?:연말|연초|크리스마스|새해|설날?|추석|봄|여름|가을|겨울)$/.test(w)) return l;
  return squash(seen).includes(w) ? "" : `${w} 기간`;
};
const mentionsIndustry = (line: string) =>
  INDUSTRY_NAMES.has(squash(line)) || INDUSTRY_GROUPS.some((g) => squash(line).includes(g));
/** 같은 뜻 묶음 (머리글 "시즌 신메뉴" · 특징 "신메뉴" 같은 뜻 중복). 띄어쓰기를 뺀 낱말로 찾는다. */
const SAME_MEANING: readonly (readonly string[])[] = [
  ["신메뉴", "새메뉴", "새로나왔", "출시", "신상"],
  ["할인", "특가", "세일"],
  ["오픈", "개업", "새로열"],
  ["휴무", "휴진", "쉬어요", "쉽니다"],
];
/** 머리글에 흔히 붙는 빈 말 — 이것만 남으면 더하는 정보가 없다 */
const EMPTY_WORDS = ["시즌", "기념", "안내", "소식", "알림", "이벤트", "기간", "진행", "한정"];
/**
 * 이 줄이 다른 줄(큰 제목 등)에 없는 정보를 더하는지: 다른 줄의 낱말(두 자 넘게) · 뜻 묶음의 말 · 빈 말을 빼고
 * 한글 · 영문 · 숫자가 두 자 안 남으면 더하는 것이 없다 ("배달·포장 안내" / "배달·포장 주문 받아요" → 뺌).
 */
export function addsNothing(line: string, others: string[]): boolean {
  const other = squash(others.join(" "));
  let rest = squash(line);
  if (!rest) return false;
  for (const g of SAME_MEANING)
    if (g.some((w) => other.includes(w))) for (const w of g) rest = rest.split(w).join("");
  const words = others
    .flatMap((o) => o.split(/[\s·,/]+/))
    .map(squash)
    .filter((w) => w.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const w of [...words, ...EMPTY_WORDS]) rest = rest.split(w).join("");
  return rest.replace(/[^가-힣A-Za-z0-9]/g, "").length < 2;
}

/**
 * 거의 같은 줄 ("등록하면 PT 1회 무료" ≈ "등록 시 PT 1회 무료"): 한쪽이 다른 쪽을 품거나, 숫자가 같고 두 글자씩 묶음이 70% 넘게 겹치면.
 * 숫자가 다르면 비슷해도 다른 줄 (1회 ≠ 2회).
 */
export function nearSame(a: string, b: string): boolean {
  const x = squash(a);
  const y = squash(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const nums = (t: string) => (t.match(/\d+/g) ?? []).join(",");
  if (nums(x) !== nums(y)) return false;
  const grams = (t: string) =>
    Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2));
  const gx = grams(x);
  const pool = grams(y);
  if (!gx.length || !pool.length) return false;
  const total = gx.length + pool.length;
  let hit = 0;
  for (const g of gx) {
    const j = pool.indexOf(g);
    if (j >= 0) {
      hit++;
      pool.splice(j, 1);
    }
  }
  return (2 * hit) / total >= 0.7;
}

/**
 * 업종별 디자인 규칙: 업종마다 고를 수 있는 디자인을 계열(사진 · 글자 · 그래픽 · 정보) 순서로 정해 둔다 (표 = docs/design/reference-techniques.md 2장).
 * 여기 없는 업종은 BASE_LOOKS. 병원은 의료 기법만 (lookChoices).
 */
export const LOOK_FAMILY: Record<CustomerLook, "photo" | "type" | "graphic" | "info"> = {
  bleed: "photo",
  macro: "photo",
  bodycrop: "photo",
  triptych: "photo",
  mono: "photo",
  darktable: "photo",
  real: "photo",
  free: "photo",
  studio: "type",
  serif: "type",
  glyph: "type",
  brushv: "type",
  minimal: "type",
  arch: "graphic",
  sticker: "graphic",
  annotate: "graphic",
  duotone: "graphic",
  pattern: "graphic",
  block: "graphic",
  retro: "graphic",
  riso: "graphic",
  diner: "graphic",
  popcollage: "graphic",
  scrapbook: "graphic",
  now: "graphic",
  halves: "graphic",
  bento: "info",
  receipt: "info",
  callout: "info",
  datebig: "info",
  infopanel: "info",
  promohero: "photo",
  promolist: "info",
  promoband: "graphic",
  estcard: "info",
  estface: "photo",
  estprice: "info",
  eststill: "graphic",
  estcare: "photo",
  estquiet: "type",
  wbside: "graphic",
  wbcenter: "graphic",
  wbsplit: "photo",
  wbsale: "type",
  wbweek: "photo",
  wbdeliver: "photo",
  wbmotif: "graphic",
  wbphoto: "photo",
  wbcircle: "photo",
  wbglow: "type",
  wbbridge: "type",
  medgrid: "info",
  medchart: "info",
  mednotice: "info",
  medclean: "info",
  medmodel: "photo",
  medface: "photo",
  medframe: "photo",
  medprofile: "photo",
};
/**
 * 두 시안 합치기에서 바탕으로 쓸 수 있는 디자인: 사진 한 장이 바탕인 짜임만 — 글자가 박힌 컬러 바탕은 옛 글까지 복사된다.
 * 3단 나눔(사진 셋) · 모델 크게 · 사람 소개는 바탕 하나로 보기 어려워 뺀다.
 */
export const MERGE_BG_LOOKS: ReadonlySet<string> = new Set<CustomerLook>([
  "bleed",
  "darktable",
  "macro",
  "mono",
  "bodycrop",
]);
const BASE_LOOKS: readonly CustomerLook[] = [...CUSTOMER_LOOKS, "serif", "datebig"];
export const INDUSTRY_LOOKS: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 매거진 커버(큰 배경 영문)는 카페에만, 대신 굵지 않은 세리프 화보. 정보 패널 = 피부 · 네일 · 헤어 · 헬스의 할인 · 회원권 · 가격표
  // 에스테틱은 레퍼런스 짜임 여섯(est*)이 앞이고, 결이 다른 스티커 · 손글씨 메모 · 컬러 블록 · 강조 띠 · 큰 날짜는 뺀다
  skin: [
    "estcard",
    "estface",
    "estprice",
    "eststill",
    "estcare",
    "estquiet",
    "promolist",
    "promohero",
    "infopanel",
    "bleed",
    "macro",
    "bodycrop",
    "triptych",
    "serif",
    "minimal",
    "arch",
  ],
  nail: [
    "bleed",
    "macro",
    "bodycrop",
    "serif",
    "minimal",
    "arch",
    "sticker",
    "annotate",
    "scrapbook",
    "retro",
    "block",
    "infopanel",
    "datebig",
  ],
  hair: [
    "bleed",
    "mono",
    "triptych",
    "serif",
    "minimal",
    "arch",
    "annotate",
    "sticker",
    "retro",
    "infopanel",
    "datebig",
  ],
  food: [
    "bleed",
    "darktable",
    "glyph",
    "brushv",
    "minimal",
    "block",
    "retro",
    "sticker",
    "annotate",
    "diner",
    "popcollage",
    "callout",
    "datebig",
  ],
  cafe: [
    "bleed",
    "macro",
    "studio",
    "serif",
    "minimal",
    "block",
    "arch",
    "sticker",
    "retro",
    "riso",
    "diner",
    "popcollage",
    "scrapbook",
    "annotate",
    "callout",
    "datebig",
  ],
  fitness: [
    "promohero",
    "promolist",
    "promoband",
    "infopanel",
    "bleed",
    "bodycrop",
    "mono",
    "triptych",
    "serif",
    "minimal",
    "block",
    "sticker",
    "annotate",
    "datebig",
  ],
  academy: [
    "bleed",
    "mono",
    "glyph",
    "minimal",
    "sticker",
    "annotate",
    "block",
    "retro",
    "arch",
    "duotone",
    "pattern",
    "datebig",
  ],
  store: [
    "bleed",
    "macro",
    "serif",
    "minimal",
    "arch",
    "riso",
    "popcollage",
    "scrapbook",
    "sticker",
    "block",
    "retro",
    "pattern",
    "annotate",
    "datebig",
  ],
};
/** 업종에서 뺀 디자인과 까닭 (기록·테스트용 — 실제로 고르는 칸은 INDUSTRY_LOOKS) */
export const INDUSTRY_AVOID: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 매거진 커버는 식음료 디자인이라 헤어 · 피부에 어울리지 않는다
  skin: [
    "retro",
    "pattern",
    "duotone",
    "studio",
    "riso",
    "popcollage",
    "sticker",
    "annotate",
    "block",
    "promoband",
    "datebig",
  ], // 빈티지 질감은 피부의 깨끗함과 충돌 · 듀오톤은 피부색이 탁해짐 · 리소·팝 콜라주는 고급 피부와 안 맞음
  nail: ["duotone", "pattern", "studio"], // 네일 색이 바뀌면 결과물이 거짓 · 매거진 커버는 카페에만
  hair: ["pattern", "duotone", "block", "studio"], // 머리 색이 바뀜 · 컬러 블록은 머리 결이 묻힘
  food: ["duotone", "pattern", "arch", "mono", "studio"], // 음식이 맛없어 보임 · 아치는 음식이 작아짐 · 매거진 커버(큰 영문)는 카페에만
  cafe: ["pattern", "duotone", "mono"], // 음료 색이 죽음
  fitness: ["pattern", "retro", "studio"], // 레트로 종이는 필라테스와 안 맞음 · 매거진 커버는 카페에만
  store: ["duotone", "studio"],
};
/** 상황 없이 "알아서"면 그리는 넷 — 계열이 서로 다르게 */
export const INDUSTRY_PREFER: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 계열이 서로 다르게: 정보 · 사진 · 사진 · 그래픽
  skin: ["estcard", "estcare", "estface", "eststill"],
  nail: ["arch", "bleed", "infopanel", "macro"],
  hair: ["serif", "bleed", "annotate", "infopanel"],
  food: ["minimal", "block", "darktable", "callout"],
  cafe: ["minimal", "block", "macro", "callout"],
  fitness: ["promohero", "promolist", "infopanel", "promoband"],
  academy: ["glyph", "mono", "sticker", "datebig"],
  store: ["serif", "bleed", "popcollage", "minimal"],
};

/**
 * "직접 고르기"에 보일 디자인: 의료 업종군은 의료 디자인 + 미니멀 (의료진 프로필은 사진 속 인물이 있어야 해서 사람 소개에서만),
 * 나머지는 일반 디자인 10가지.
 */
export function lookChoices(
  industry: IndustryId | "",
  situation?: Pick<Situation, "hero">,
  size?: string,
): CustomerLook[] {
  // 업종마다 정해 둔 목록, 없으면 기본
  const all: CustomerLook[] =
    familyOf(industry) !== "medical"
      ? [...((industry && INDUSTRY_LOOKS[industry]) || BASE_LOOKS)]
      : MEDICAL_LOOKS.filter(
          (l) =>
            l !== "medclean" &&
            (l !== "medprofile" || situation?.hero === "person") &&
            !(TREATMENT_LOOKS.has(l) && situation && situation.hero !== "product"),
        );
  return isWideSize(size) ? all.filter((l) => !WIDE_AVOID.has(l)) : all;
}

/**
 * 웹 광고배너(가로 16:9)에서 빼는 기법: 세로로만 서는 짜임 — 세로 붓글씨(brushv) · 큰 한 글자(glyph).
 * 나머지는 그리는 쪽이 16:9 를 받아 옆으로 다시 짠다 (fullRender FORMAT_RULES). 고르는 목록과 추천 칸(briefLooks)이 같이 쓴다.
 */
export const WIDE_AVOID: ReadonlySet<CustomerLook> = new Set<CustomerLook>(["brushv", "glyph"]);
/** 가로 16:9 상품인가 (웹 광고배너) */
export function isWideSize(size: string | undefined): boolean {
  return isFullSize(size) && FULL_SIZE_ASPECT[size] === "16:9";
}

/** 사진 먼저 작업에서는 미니멀을 쓰지 않는다 — 고른 사진과 함께면 글을 그리지 않아 글자 검사에서 떨어진다. */
const PHOTO_FIRST_AVOID: ReadonlySet<CustomerLook> = new Set(["minimal"]);
export function photoFirstLooks(
  looks: readonly CustomerLook[],
  industry: IndustryId | "",
  size?: string,
): CustomerLook[] {
  const choices = lookChoices(industry, undefined, size);
  const pool = [
    ...((industry && INDUSTRY_PREFER[industry]) || []).filter((l) => choices.includes(l)),
    ...choices,
  ].filter((l) => !PHOTO_FIRST_AVOID.has(l));
  const out: CustomerLook[] = [];
  for (const l of looks) {
    const pick = PHOTO_FIRST_AVOID.has(l)
      ? pool.find((p) => !looks.includes(p) && !out.includes(p))
      : l;
    if (pick && !out.includes(pick)) out.push(pick);
  }
  return out.length ? out : [...looks];
}

/**
 * 분위기 단어로 고르기: 사장님은 기법 이름 대신 느낌으로 고르고, 단어마다 어울리는 디자인 묶음을 그린다.
 * 업종에서 쓰면 안 되는 조합은 뺀다 (음식 · 카페 = 듀오톤이면 음식 색이 죽음, 헤어 · 네일 = 시술 색이 실제와 달라 보임).
 */
export const MOODS = [
  {
    id: "warm",
    name: "따뜻하게",
    looks: [
      "estcare",
      "eststill",
      "retro",
      "bleed",
      "macro",
      "annotate",
      "brushv",
      "riso",
      "arch",
      "darktable",
      "scrapbook",
    ],
  },
  {
    id: "clean",
    name: "깔끔하게",
    looks: [
      "estprice",
      "estcard",
      "estquiet",
      "minimal",
      "serif",
      "arch",
      "triptych",
      "studio",
      "callout",
      "datebig",
      "duotone",
    ],
  },
  {
    id: "bold",
    name: "눈에 띄게",
    looks: [
      "estface",
      "promolist",
      "promohero",
      "block",
      "glyph",
      "popcollage",
      "sticker",
      "studio",
      "pattern",
      "retro",
      "bleed",
    ],
  },
  {
    id: "luxe",
    name: "고급스럽게",
    looks: [
      "estcare",
      "estprice",
      "estface",
      "eststill",
      "serif",
      "mono",
      "minimal",
      "triptych",
      "darktable",
      "studio",
      "bodycrop",
      "arch",
      "bleed",
    ],
  },
  {
    id: "fun",
    name: "재미있게",
    looks: [
      "sticker",
      "diner",
      "popcollage",
      "scrapbook",
      "datebig",
      "annotate",
      "pattern",
      "block",
      "eststill",
      "estcard",
    ],
  },
] as const satisfies readonly { id: string; name: string; looks: readonly CustomerLook[] }[];
export type MoodId = (typeof MOODS)[number]["id"];
/** 의료 업종군에서 상황을 안 골랐을 때 그리는 넷 */
const MEDICAL_DEFAULT: Pick<Situation, "looks"> = {
  looks: ["medface", "medchart", "medframe", "medmodel"],
};
/** 주문서 값으로 장마다 디자인 정하기: 고른 디자인 중 이 업종군에서 쓸 수 있는 것만, 안 고르면 상황의 넷, 상황도 없으면 업종군 기본. */
export function briefLooks(
  chosen: readonly CustomerLook[],
  count: number,
  industry: IndustryId | "",
  situation?: Situation,
  size?: string,
): CustomerLook[] {
  const choices = lookChoices(industry, situation, size);
  const ok = chosen.filter((l) => choices.includes(l));
  // 업종 추천 넷도 고를 수 있는 것만 (웹배너면 세로 짜임이 빠짐)
  const prefer = industry
    ? INDUSTRY_PREFER[industry]?.filter((l) => choices.includes(l))
    : undefined;
  // 상황 디자인 · 무료 체험 기본 넷도 업종 규칙으로 거른다 (예: 음식점 "신메뉴 출시"의 아치 → 빼고 업종 묶음으로 채움)
  const base = situation
    ? { looks: situation.looks.filter((l) => choices.includes(l)) }
    : familyOf(industry) === "medical"
      ? MEDICAL_DEFAULT
      : count > 2 && prefer
        ? { looks: prefer }
        : { looks: (count <= 2 ? TRIAL_LOOKS : DEFAULT_LOOKS).filter((l) => choices.includes(l)) };
  return slotLooks(ok, count, base, [...(prefer ?? []), ...choices]);
}
