import type {
  BannerSize,
  Fill,
  FontKey,
  ImageLayer,
  Layer,
  PathLayer,
  ShapeLayer,
  TextLayer,
} from "../banner-editor/templates";
import { measure } from "../auto-banner/draw";

/**
 * 카드뉴스 테마가 함께 쓰는 그리기 도구 (좌표는 실제 픽셀, u = 가로 1080 기준 배율).
 * 카드뉴스는 배너를 줄인 것이 아니라 "같은 배경·같은 틀이 장마다 반복되는 시리즈"다:
 *   표지 = 큰 제목(둥글고 굵은 글씨·테두리 글자) + 주인공(누끼) + 스티커
 *   내용 = 배경 위 종이 판(흰 카드·메모지·체크리스트)에 머리 라벨("꿀팁 첫번째") + 가운데 맞춘 짧은 글
 * 테마 파일(themes/*.ts)은 이 도구로만 레이어를 만든다. 모든 글은 편집기에서 고칠 수 있는 레이어.
 */

export type CardSlide = {
  kind: "cover" | "content" | "cta";
  title: string;
  body: string;
  points: string[];
  /** 머리 라벨 (예: 꿀팁 첫번째, 이것만은 꼭!, 체크리스트). 없으면 테마가 정한다 */
  tag?: string;
  /** 체크리스트로 보여 줄 장 (points 를 체크 상자 목록으로) */
  checklist?: boolean;
  subject?: string;
};
export type CardShop = {
  name: string;
  phone: string;
  address: string;
  benefit: string;
  period: string;
};

export type ThemeInput = {
  slide: CardSlide;
  index: number;
  total: number;
  shop: CardShop;
  /** 영문 머리글 (표지 위 작은 글) */
  label: string;
  /** 시리즈 이름 (표지 제목 한 줄, 내용 장 머리줄에 반복해서 쓸 수 있음) */
  series?: string;
  size: BannerSize;
  /** 세트 공통 배경 사진(AI). 모든 장에 같은 배경을 깔아 시리즈로 보이게 */
  bg: string | null;
  /** 이 장에만 넣은 사진 (내용 장 "사진 넣기") */
  photo: string | null;
  /** 세트 공통 주인공 누끼 (표지에 크게, 다른 장엔 작게 반복해도 됨) */
  cutout: string | null;
};
export type ThemeOutput = { background: string; layers: Layer[] };
export type CardTheme = {
  id: string;
  name: string;
  desc: string;
  compose: (input: ThemeInput) => ThemeOutput;
};

/** 굵기를 고를 수 있는 글꼴 (나머지는 한 굵기만 있어 400 으로 둔다) */
const WEIGHTED: FontKey[] = ["sans", "gothic", "suit", "wanted", "serif"];

export type TextOpt = Partial<
  Omit<
    TextLayer,
    | "id"
    | "kind"
    | "text"
    | "x"
    | "y"
    | "width"
    | "fontSize"
    | "fill"
    | "font"
    | "fontWeight"
    | "align"
  >
> & {
  font?: FontKey;
  weight?: TextLayer["fontWeight"];
  align?: TextLayer["align"];
};

export function makeKit(size: BannerSize) {
  const W = size.width;
  const H = size.height;
  const u = W / 1080;
  const r = Math.round;
  const L: Layer[] = [];
  let n = 0;
  const uid = (id: string) => (L.some((l) => l.id === id) ? `${id}-${++n}` : id);

  /** 실제 글꼴로 잰 한 줄 폭 */
  const widthOf = (t: string, fs: number, font: FontKey = "gothic", weight = "500", ls = 0) =>
    measure(t, fs, font, weight, false, ls);
  /** 폭 w 안에서 몇 줄로 나뉘는지 (캔버스처럼 낱말 단위로 줄을 바꾼다) */
  const linesOf = (t: string, fs: number, w: number, font: FontKey = "gothic", weight = "500") => {
    const space = widthOf(" ", fs, font, weight);
    return t.split("\n").reduce((acc, ln) => {
      let rows = 1;
      let cur = 0;
      for (const word of ln.split(" ")) {
        const ww = widthOf(word, fs, font, weight);
        if (cur > 0 && cur + space + ww > w) {
          rows++;
          cur = 0;
        }
        // 낱말 하나가 폭보다 길면 글자 단위로 넘어간다
        if (ww > w) {
          rows += Math.ceil(ww / w) - 1;
          cur = ww % w;
        } else cur += (cur > 0 ? space : 0) + ww;
      }
      return acc + rows;
    }, 0);
  };
  /** 폭 w 안에서 줄바꿈된 여러 줄 글 높이 */
  const heightOf = (
    t: string,
    fs: number,
    w: number,
    lh = 1.3,
    font: FontKey = "gothic",
    weight = "500",
  ) => linesOf(t, fs, w * 0.98, font, weight) * fs * lh;
  /** 가장 긴 줄이 폭 w 를 넘지 않는 글자 크기 (max 이하) */
  const fit = (t: string, w: number, max: number, font: FontKey = "gothic", weight = "700") => {
    const widest = Math.max(1, ...t.split("\n").map((ln) => widthOf(ln, 100, font, weight) / 100));
    return Math.min(max, (w * 0.97) / widest);
  };

  const text = (
    id: string,
    t: string,
    x: number,
    y: number,
    w: number,
    fs: number,
    fill: string,
    o: TextOpt = {},
  ): TextLayer => {
    const { font = "gothic", weight = "500", align = "left", ...rest } = o;
    const layer: TextLayer = {
      id: uid(id),
      kind: "text",
      text: t,
      x: r(x),
      y: r(y),
      width: r(w),
      fontSize: r(fs),
      fontWeight: WEIGHTED.includes(font) ? weight : "400",
      font,
      fill,
      align,
      lineHeight: 1.3,
      ...rest,
    };
    L.push(layer);
    return layer;
  };
  const rect = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: Fill,
    o: Partial<ShapeLayer> = {},
  ): ShapeLayer => {
    const layer: ShapeLayer = {
      id: uid(id),
      kind: "rect",
      x: r(x),
      y: r(y),
      width: r(w),
      height: Math.max(1, r(h)),
      fill,
      ...o,
    };
    L.push(layer);
    return layer;
  };
  /** 원·타원 (x, y 는 왼쪽 위) */
  const ellipse = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: Fill,
    o: Partial<ShapeLayer> = {},
  ): ShapeLayer => {
    const layer: ShapeLayer = {
      id: uid(id),
      kind: "ellipse",
      x: r(x),
      y: r(y),
      width: r(w),
      height: r(h),
      fill,
      ...o,
    };
    L.push(layer);
    return layer;
  };
  /** 아이콘·스티커 (templates.ts SHAPES: star, paw, check, bulb, pin, heart, sparkle, burst, leaf, asterisk 등) */
  const icon = (
    id: string,
    shape: PathLayer["shape"],
    x: number,
    y: number,
    s: number,
    fill: string,
    rotation = 0,
    h = s,
  ): PathLayer => {
    const layer: PathLayer = {
      id: uid(id),
      kind: "path",
      shape,
      x: r(x),
      y: r(y),
      width: r(s),
      height: r(h),
      fill,
      rotation,
    };
    L.push(layer);
    return layer;
  };
  const image = (
    id: string,
    src: string | null,
    x: number,
    y: number,
    w: number,
    h: number,
    o: Partial<ImageLayer> = {},
  ): ImageLayer => {
    const layer: ImageLayer = {
      id: uid(id),
      kind: "image",
      src,
      x: r(x),
      y: r(y),
      width: r(w),
      height: r(h),
      ...o,
    };
    L.push(layer);
    return layer;
  };
  /** 맨 뒤 배경 판 (편집기에서 끌리지 않게 잠금) */
  const background = (fill: Fill) => rect("bg", 0, 0, W, H, fill, { locked: true, stretch: true });

  return {
    W,
    H,
    u,
    r,
    L,
    text,
    rect,
    ellipse,
    icon,
    image,
    background,
    widthOf,
    linesOf,
    heightOf,
    fit,
  };
}
export type Kit = ReturnType<typeof makeKit>;

/** 쪽 번호 "02 / 06" */
export const pageNo = (i: number, total: number) =>
  `${String(i + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
/** "이름 | 70,000원" 항목인지 (메뉴·가격) */
export const isPriceItem = (p: string) => p.includes("|");
export const splitPrice = (p: string) => {
  const [name, price = ""] = p.split("|").map((s) => s.trim());
  return { name, price };
};
/** 머리 라벨 기본값: 내용 장 순서대로 "꿀팁 첫번째" 같은 말 대신 테마가 쓸 수 있는 순서 말 */
export const ORDINALS = [
  "첫 번째",
  "두 번째",
  "세 번째",
  "네 번째",
  "다섯 번째",
  "여섯 번째",
  "일곱 번째",
  "여덟 번째",
];
