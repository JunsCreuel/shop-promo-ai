/**
 * 배너 편집기 템플릿.
 * 좌표·크기는 1080 기준 "디자인 픽셀"이다. 화면에서는 줄여서 보여 주고, 내려받을 때 원래 크기로 뽑는다.
 */

export type BannerSize = { id: "square" | "portrait" | "story"; label: string; width: number; height: number };

export const BANNER_SIZES: BannerSize[] = [
  { id: "square", label: "피드 1:1", width: 1080, height: 1080 },
  { id: "portrait", label: "피드 4:5", width: 1080, height: 1350 },
  { id: "story", label: "스토리 9:16", width: 1080, height: 1920 },
];

export type TextLayer = {
  id: string;
  kind: "text";
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  fontWeight: "300" | "500" | "700";
  fill: string;
  align: "left" | "center" | "right";
  lineHeight?: number;
};

export type ShapeLayer = {
  id: string;
  kind: "rect";
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  cornerRadius?: number;
};

export type ImageLayer = {
  id: string;
  kind: "image";
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Layer = TextLayer | ShapeLayer | ImageLayer;

export type BannerTemplate = {
  id: string;
  name: string;
  background: string;
  /** 정사각형 기준 레이어. 다른 크기는 세로 위치를 비율에 맞게 늘린다. */
  layers: Layer[];
};

export const BANNER_TEMPLATES: BannerTemplate[] = [
  {
    id: "event",
    name: "이벤트",
    background: "#f3efe8",
    layers: [
      { id: "shop", kind: "text", text: "우리 가게 이름", x: 90, y: 90, width: 900, fontSize: 40, fontWeight: "500", fill: "#2f5d50", align: "center" },
      { id: "badge", kind: "rect", x: 430, y: 200, width: 220, height: 70, fill: "#2f5d50", cornerRadius: 35 },
      { id: "badgeText", kind: "text", text: "EVENT", x: 430, y: 218, width: 220, fontSize: 34, fontWeight: "700", fill: "#ffffff", align: "center" },
      { id: "title", kind: "text", text: "가을 첫 방문\n특별 이벤트", x: 90, y: 330, width: 900, fontSize: 100, fontWeight: "700", fill: "#191f28", align: "center", lineHeight: 1.25 },
      { id: "box", kind: "rect", x: 140, y: 640, width: 800, height: 170, fill: "#2f5d50", cornerRadius: 28 },
      { id: "benefit", kind: "text", text: "첫 방문 관리 20% 할인", x: 140, y: 698, width: 800, fontSize: 56, fontWeight: "700", fill: "#ffffff", align: "center" },
      { id: "period", kind: "text", text: "10월 1일 ~ 10월 31일", x: 90, y: 870, width: 900, fontSize: 40, fontWeight: "500", fill: "#4e5968", align: "center" },
      { id: "contact", kind: "text", text: "네이버 예약 · 010-0000-0000", x: 90, y: 960, width: 900, fontSize: 34, fontWeight: "300", fill: "#4e5968", align: "center" },
    ],
  },
  {
    id: "menu",
    name: "가격표",
    background: "#ffffff",
    layers: [
      { id: "shop", kind: "text", text: "우리 가게 이름", x: 90, y: 90, width: 600, fontSize: 38, fontWeight: "500", fill: "#2f5d50", align: "left" },
      { id: "title", kind: "text", text: "관리 메뉴 안내", x: 90, y: 180, width: 900, fontSize: 88, fontWeight: "700", fill: "#191f28", align: "left" },
      { id: "line", kind: "rect", x: 90, y: 320, width: 900, height: 4, fill: "#2f5d50" },
      { id: "m1", kind: "text", text: "수분 진정 관리", x: 90, y: 370, width: 600, fontSize: 46, fontWeight: "500", fill: "#191f28", align: "left" },
      { id: "p1", kind: "text", text: "70,000원", x: 590, y: 370, width: 400, fontSize: 46, fontWeight: "700", fill: "#2f5d50", align: "right" },
      { id: "m2", kind: "text", text: "각질 정돈 관리", x: 90, y: 480, width: 600, fontSize: 46, fontWeight: "500", fill: "#191f28", align: "left" },
      { id: "p2", kind: "text", text: "60,000원", x: 590, y: 480, width: 400, fontSize: 46, fontWeight: "700", fill: "#2f5d50", align: "right" },
      { id: "m3", kind: "text", text: "데콜테·어깨 관리", x: 90, y: 590, width: 600, fontSize: 46, fontWeight: "500", fill: "#191f28", align: "left" },
      { id: "p3", kind: "text", text: "55,000원", x: 590, y: 590, width: 400, fontSize: 46, fontWeight: "700", fill: "#2f5d50", align: "right" },
      { id: "m4", kind: "text", text: "원데이 클래식 관리", x: 90, y: 700, width: 600, fontSize: 46, fontWeight: "500", fill: "#191f28", align: "left" },
      { id: "p4", kind: "text", text: "50,000원", x: 590, y: 700, width: 400, fontSize: 46, fontWeight: "700", fill: "#2f5d50", align: "right" },
      { id: "hours", kind: "text", text: "평일 10:00 ~ 21:00 · 일요일 휴무", x: 90, y: 940, width: 900, fontSize: 34, fontWeight: "300", fill: "#4e5968", align: "left" },
    ],
  },
  {
    id: "notice",
    name: "공지",
    background: "#2f5d50",
    layers: [
      { id: "label", kind: "text", text: "NOTICE", x: 90, y: 180, width: 900, fontSize: 40, fontWeight: "500", fill: "#c9e0d6", align: "center" },
      { id: "title", kind: "text", text: "추석 연휴\n휴무 안내", x: 90, y: 280, width: 900, fontSize: 110, fontWeight: "700", fill: "#ffffff", align: "center", lineHeight: 1.25 },
      { id: "body", kind: "text", text: "10월 5일(일) ~ 10월 8일(수)\n쉬어 갑니다", x: 90, y: 620, width: 900, fontSize: 48, fontWeight: "500", fill: "#ffffff", align: "center", lineHeight: 1.5 },
      { id: "shop", kind: "text", text: "우리 가게 이름", x: 90, y: 930, width: 900, fontSize: 36, fontWeight: "300", fill: "#c9e0d6", align: "center" },
    ],
  },
  {
    id: "open",
    name: "오픈",
    background: "#191f28",
    layers: [
      { id: "accent", kind: "rect", x: 90, y: 150, width: 120, height: 8, fill: "#c9a77c" },
      { id: "label", kind: "text", text: "GRAND OPEN", x: 90, y: 190, width: 900, fontSize: 44, fontWeight: "500", fill: "#c9a77c", align: "left" },
      { id: "title", kind: "text", text: "새로운 관리실이\n문을 열었어요", x: 90, y: 280, width: 900, fontSize: 96, fontWeight: "700", fill: "#ffffff", align: "left", lineHeight: 1.25 },
      { id: "body", kind: "text", text: "오픈 기념 첫 방문 혜택을 준비했어요", x: 90, y: 560, width: 900, fontSize: 44, fontWeight: "300", fill: "#e5e8eb", align: "left" },
      { id: "shop", kind: "text", text: "우리 가게 이름", x: 90, y: 900, width: 900, fontSize: 48, fontWeight: "700", fill: "#ffffff", align: "left" },
      { id: "contact", kind: "text", text: "동네 이름 · 네이버 예약", x: 90, y: 970, width: 900, fontSize: 34, fontWeight: "300", fill: "#c9a77c", align: "left" },
    ],
  },
];

/** 정사각형 템플릿을 다른 크기에 맞춘다 (세로 위치만 비율로 늘림). */
export function layoutFor(template: BannerTemplate, size: BannerSize): Layer[] {
  const ratio = size.height / 1080;
  return template.layers.map((l) => ({ ...l, y: Math.round(l.y * ratio) }));
}
