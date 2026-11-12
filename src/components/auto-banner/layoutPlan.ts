import type { StyleId } from "./presets";

/**
 * 배치 설계도 (2026-10-27 사용자 지시 B: "계속 같은 형식으로만 나온다" → 그림 없이 원리만 주고 AI 가 매번 배치를 새로 짠다).
 * 분석 AI(lib/auto/analyze.ts)가 시안 4장마다 다른 방향으로 하나씩 짜고, composeFree.ts 가 그린다.
 * 레퍼런스 그림은 보여 주지 않는다 (보여 주면 모방으로 흐름, 사용자 확인). 글·숫자는 언제나 사장님 정보에서.
 */

export const DIRECTIONS = ["photo_hero", "big_type", "info_rich", "quiet_luxe"] as const;
export const PHOTO_PLACES = ["full_bg", "top", "bottom", "left", "right", "cutout", "inset_round", "inset_arch", "none"] as const;
export const TITLE_FONTS = ["heavy", "serif", "bubble", "display", "gothic"] as const;
export const TITLE_STYLES = ["plain", "accent_line2", "gradient_line2", "box_line2", "outline"] as const;
export const BLOCKS = ["label", "sub", "checklist", "chips", "prices", "price_tiles", "offer_badge", "offer_band", "period", "contact_line", "contact_band", "rule"] as const;
export const DECORS = ["none", "rays", "frame", "dots", "corner_marks"] as const;
/**
 * 3D 배너 연출 (2026-11-12 사용자가 준 "3D 배너 생성" 프롬프트를 참고): 주인공 소품·구도·글자 재질을 AI 가 고른다.
 * 좌표를 AI 가 직접 적게 하지 않고 정해 둔 것 중에서 고르게 한다 — 자리는 코드(scene3d/spec sceneZones)가 정해 글자와 소품이 겹치지 않는다.
 * hero = 우리가 가진 3D 소품 이름 (없는 소품을 지어내지 못하게 목록에서만).
 */
export const SCENE_HEROES = ["jar", "polish", "comb", "bowl", "cup", "pencil", "gift", "dumbbell", "cross", "heart", "star"] as const;
export const SCENE_COMPOSES = ["badge", "float", "stage"] as const;
export const SCENE_FINISHES = ["balloon", "glossy", "clay"] as const;

export type LayoutPlan = {
  direction: (typeof DIRECTIONS)[number];
  /** 사진 연출에 쓸 스타일 (사진 프롬프트·누끼 여부를 이 스타일에서 가져온다) */
  photoStyle: StyleId;
  photo: (typeof PHOTO_PLACES)[number];
  /** 사진이 차지하는 비율 (%) */
  photoShare: number;
  bg: string;
  bg2: string;
  ink: string;
  accent: string;
  onAccent: string;
  titleFont: (typeof TITLE_FONTS)[number];
  titleSize: "xl" | "l" | "m";
  titleAlign: "left" | "center";
  titleStyle: (typeof TITLE_STYLES)[number];
  blocks: (typeof BLOCKS)[number][];
  decor: (typeof DECORS)[number];
  /** 3D 배너 연출 (없으면 업종·시안 번호·글꼴로 정한다) */
  hero?: (typeof SCENE_HEROES)[number];
  compose?: (typeof SCENE_COMPOSES)[number];
  finish?: (typeof SCENE_FINISHES)[number];
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v : d);

/** AI 답을 너그럽게 받아 빈 칸·틀린 값은 기본값으로 (설계도 하나가 틀려도 나머지는 쓴다) */
export function normalizePlan(raw: unknown, styles: readonly StyleId[], trendStyles: readonly StyleId[]): LayoutPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const photo = oneOf(r.photo, PHOTO_PLACES, "top");
  let photoStyle = oneOf(r.photoStyle as StyleId, styles, "directors_cut");
  // 누끼 자리면 누끼를 만드는 스타일(트렌디)로
  if (photo === "cutout" && !trendStyles.includes(photoStyle)) photoStyle = "trend_event";
  const blocks = (Array.isArray(r.blocks) ? r.blocks : []).filter((b): b is LayoutPlan["blocks"][number] => BLOCKS.includes(b as never));
  const bg = hex(r.bg, "#f6f2ec");
  return {
    direction: oneOf(r.direction, DIRECTIONS, "photo_hero"),
    photoStyle,
    photo,
    photoShare: Math.min(65, Math.max(20, Number(r.photoShare) || 40)),
    bg,
    bg2: hex(r.bg2, bg),
    ink: hex(r.ink, "#1b1b1b"),
    accent: hex(r.accent, "#e8590c"),
    onAccent: hex(r.onAccent, "#ffffff"),
    titleFont: oneOf(r.titleFont, TITLE_FONTS, "heavy"),
    titleSize: oneOf(r.titleSize, ["xl", "l", "m"] as const, "l"),
    titleAlign: oneOf(r.titleAlign, ["left", "center"] as const, "center"),
    titleStyle: oneOf(r.titleStyle, TITLE_STYLES, "accent_line2"),
    blocks: [...new Set(blocks)].slice(0, 9),
    decor: oneOf(r.decor, DECORS, "none"),
    hero: SCENE_HEROES.includes(r.hero as never) ? (r.hero as LayoutPlan["hero"]) : undefined,
    compose: SCENE_COMPOSES.includes(r.compose as never) ? (r.compose as LayoutPlan["compose"]) : undefined,
    finish: SCENE_FINISHES.includes(r.finish as never) ? (r.finish as LayoutPlan["finish"]) : undefined,
  };
}

/** 분석 AI 답 형식 (json_schema) 의 설계도 한 장 */
export function planJsonSchema(styleIds: readonly string[]) {
  const e = (v: readonly string[]) => ({ type: "string", enum: v });
  const color = { type: "string", description: "#rrggbb" };
  return {
    type: "object",
    additionalProperties: false,
    required: ["direction", "photoStyle", "photo", "photoShare", "bg", "bg2", "ink", "accent", "onAccent", "titleFont", "titleSize", "titleAlign", "titleStyle", "blocks", "decor", "hero", "compose", "finish"],
    properties: {
      direction: e(DIRECTIONS),
      photoStyle: { ...e(styleIds), description: "사진 연출 스타일. photo 가 cutout 이면 trend_ 스타일" },
      photo: { ...e(PHOTO_PLACES), description: "사진 자리" },
      photoShare: { type: "integer", description: "사진이 차지하는 비율 20~65 (%)" },
      bg: color,
      bg2: { ...color, description: "바탕 그라데이션 끝 색 (단색이면 bg 와 같게)" },
      ink: { ...color, description: "글자 색 (바탕과 대비가 충분하게)" },
      accent: { ...color, description: "강조 색 하나" },
      onAccent: { ...color, description: "강조 색 위 글자 색" },
      titleFont: e(TITLE_FONTS),
      titleSize: e(["xl", "l", "m"]),
      titleAlign: e(["left", "center"]),
      titleStyle: e(TITLE_STYLES),
      blocks: { type: "array", items: e(BLOCKS), description: "제목 아래 정보 칸을 보여 줄 순서대로 (제목은 따로 그림)" },
      decor: e(DECORS),
      hero: { ...e(SCENE_HEROES), description: "3D 주인공 소품 (가게가 실제로 파는 것에 가장 가까운 것)" },
      compose: { ...e(SCENE_COMPOSES), description: "3D 구도" },
      finish: { ...e(SCENE_FINISHES), description: "입체 글자 재질" },
    },
  } as const;
}

export const PLAN_GUIDE = `4. 배치 설계도(layouts) 4개: 시안 4장이 서로 전혀 다른 짜임새가 되도록, direction 을 photo_hero(사진이 주인공) · big_type(초대형 글자가 주인공) · info_rich(정보 꽉 찬 안내형) · quiet_luxe(여백 많은 고급형) 하나씩 씁니다.
   - 레퍼런스를 흉내 내지 말고 디자인 원리로 새로 짭니다: 한눈에 들어오는 위계(제목 > 혜택·가격 > 장점 > 연락처), 강조색은 하나, 글자와 바탕 대비 충분히, 정보는 묶어서 정렬, 여백 리듬.
   - photo: full_bg(사진 전체 배경, 글자는 밝게) · top/bottom/left/right(사진 판을 한쪽에, photoShare 로 크기) · cutout(주인공만 오려 글과 겹침) · inset_round/inset_arch(제목 아래 가로를 꽉 채운 사진 띠, 그 아래 정보) · none(글자만). 네 장이 서로 다른 자리를 씁니다.
   - 색: 업종·분위기에 맞게 bg/bg2/ink/accent/onAccent 를 직접 고릅니다. 네 장의 바탕색 분위기가 서로 겹치지 않게 (예: 밝은 크림 / 짙은 남색 / 강한 원색 / 먹색).
   - blocks: 사장님 정보에 메뉴·가격이 있으면 prices 또는 price_tiles, 혜택이 있으면 offer_badge(숫자가 있는 혜택) 또는 offer_band, 장점이 있으면 checklist 또는 chips, 기간이 있으면 period, 연락처는 contact_line 또는 contact_band(맨 아래 띠) 를 꼭 넣습니다. label 은 영문 머리글, sub 는 부제, rule 은 가는 구분선.
   - titleStyle: accent_line2(둘째 줄 강조색) · gradient_line2(둘째 줄 그라데이션) · box_line2(둘째 줄 색 상자) · outline(테두리 글자) · plain.
   - 3D 연출: 사진을 따로 넣지 않은 배너는 제목과 혜택 숫자가 입체 글자로 서고 3D 소품이 놓이는 3D 디자인 배너로 완성됩니다. 사장님이 문구만 대강 적어도 그 업종에서 손님 눈에 가장 잘 들어오고 세련된 구도를 스스로 정합니다. 글자와 소품의 자리는 화면이 겹치지 않게 잡으므로, 아래 셋만 고릅니다.
     · hero(주인공 소품): 가게가 실제로 파는 것에 가장 가까운 것 하나. jar(화장품 크림 통) · polish(매니큐어 병) · comb(빗) · bowl(밥그릇과 젓가락) · cup(커피잔) · pencil(연필) · dumbbell(덤벨) · cross(의료 십자) · gift(선물 상자) · heart(하트) · star(별). 딱 맞는 것이 없으면 이벤트·오픈은 gift, 그 밖에는 star 나 heart.
     · compose(구도): badge(혜택 숫자를 둥근 판 위에 크게, 소품은 곁에) · float(혜택 숫자가 떠 있고 소품을 크게) · stage(숫자 없이 소품을 둥근 판 위 주인공으로). 혜택에 숫자가 없으면 stage. 네 장이 같은 구도로 몰리지 않게 섞습니다.
     · finish(글자 재질): 입체 제목은 둥글고 또렷한 굵은 글꼴로 섭니다. balloon(풍선처럼 부푼 — 밝고 귀여운 가게에) · glossy(매끈한 플라스틱 — 또렷하고 세련되게, 획이 많은 글자도 또렷함) · clay(부드러운 무광 — 차분하고 고급스러운 가게에). 바탕색과 글자색의 대비가 충분해야 재질이 살아납니다.`;
