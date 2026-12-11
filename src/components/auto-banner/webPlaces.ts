import type { FullLook } from "@/components/admin/fullDraft";
import { webEventLooks, type WebLook } from "./webEvents";
import type { WebGoods } from "./webGoods";

/**
 * 웹배너를 올릴 곳 크기 (P-027, 2026-12-01 대표 "추천대로": 손님 = 온라인 판매자 · 이벤트 + 배달앱 가게 배너, 크기 = "어디에 올리실 거예요?" → 그 자리 크기).
 * 그림 엔진 비율은 21:9 까지라, 더 긴 띠는 21:9(모바일 1.5:1 은 16:9)를 그린 뒤 서버가 바탕색으로 이어 늘린다 (lib/auto/widen.ts, 팀장 결정 1번 — 0원 · 글자 검사 다시 안 함).
 * 6:1 띠는 이번엔 열지 않음. 처음 고른 크기라 요금 변화 없음. 화면(크기 칩)과 서버(/api/auto/full place)가 같이 쓴다 — 순수 값만.
 */
export type WebPlace = {
  id: string;
  /** 칩 이름 (화면 팀이 바꿔도 됨) */
  name: string;
  /** 그림 엔진에 보내는 비율 */
  draw: "16:9" | "21:9";
  /** 다 그린 뒤 늘릴 크기 (없으면 그대로) */
  out?: { ratio: number } | { width: number; height: number };
  /** 이 곳에서 먼저 그릴 디자인 (이벤트 기본 틀보다 앞) */
  looks?: readonly WebLook[];
};
export const WEB_PLACES = [
  { id: "web", name: "웹배너 16:9", draw: "16:9" },
  { id: "mallmobile", name: "쇼핑몰 모바일 메인", draw: "16:9", out: { ratio: 1.5 } },
  // 배달앱 = 진한 단색 + 아래로 잘린 음식 사진이 기본 (2026-12-01 대표 레퍼런스 10, 팀장 "배달앱 가게 배너는 ② 원리를 기본으로")
  {
    id: "delivery",
    name: "배달앱 가게 배너",
    draw: "21:9",
    out: { width: 1280, height: 560 },
    looks: ["wbdeliver"],
  },
  { id: "kakao", name: "카카오 광고 배너", draw: "21:9", out: { width: 960, height: 300 } },
  { id: "mallpc", name: "쇼핑몰 PC 메인", draw: "21:9", out: { ratio: 4 } },
] as const satisfies readonly WebPlace[];
export type WebPlaceId = (typeof WEB_PLACES)[number]["id"];

export function webPlaceById(id: string | undefined): WebPlace | undefined {
  return WEB_PLACES.find((p) => p.id === id);
}
/** 늘린 뒤 비율 */
export function placeRatio(p: WebPlace): number {
  if (!p.out) return p.draw === "21:9" ? 21 / 9 : 16 / 9;
  return "ratio" in p.out ? p.out.ratio : p.out.width / p.out.height;
}
/**
 * 그릴 때 비워 둘 쪽: 그린 비율에서 5% 넘게 늘리면 그쪽(x = 양옆 · y = 위아래). 늘릴 자리에 상품이 걸리면 잘린 자리가 늘어나 보여서
 * 그림 지시에 "가장자리 안쪽 · 빈 바탕" 줄을 넣는다 (lib/auto/webBanner placeRoomLine).
 */
export function placeRoom(p: WebPlace | undefined): "x" | "y" | null {
  if (!p?.out) return null;
  const drawn = p.draw === "21:9" ? 21 / 9 : 16 / 9;
  const r = placeRatio(p);
  if (Math.abs(r / drawn - 1) <= 0.05) return null;
  return r > drawn ? "x" : "y";
}
/** 바탕이 사진이라 이어 늘리면 이음매가 보이는 디자인 — 늘리는 크기에서 뺀다 (팀장 "반반 틀은 띠 크기에서 뺌") */
// 기획전 띠는 사진이 아래 가장자리까지 닿는 짜임이라 같이 뺌 (2026-12-01)
// 문양 · 사진 가득 · 어두운 질감 바탕도 줄마다 이어 칠하면 줄무늬가 생겨 뺌 (2026-12-01 레퍼런스 12 · 13 틀)
// 할인 크게는 사선 색면이 가장자리까지 닿는 짜임이라 늘리면 색면이 가로 줄로 번짐 — 같이 뺌 (2026-12-01 기본 순서를 새 틀로 바꿀 때)
const SEAM_LOOKS: ReadonlySet<string> = new Set([
  "wbsplit",
  "bleed",
  "wbweek",
  "wbmotif",
  "wbphoto",
  "wbcircle",
  "wbsale",
]);
/** 그 크기에서 고를 수 있는 디자인인가 */
export function placeAllows(p: WebPlace | undefined, look: FullLook): boolean {
  return !placeRoom(p) || !SEAM_LOOKS.has(look);
}
/** "알아서" n칸 (그 곳의 디자인 → 이벤트 기본 틀 순서(상품 종류를 알면 그 종류에 맞게, P-030)에서 그 크기에 맞는 것만) */
export function placeLooks(
  placeId: string | undefined,
  eventId: string | undefined,
  n: number,
  kind?: WebGoods,
  photo = false,
): FullLook[] {
  const p = webPlaceById(placeId);
  return [...new Set<FullLook>([...(p?.looks ?? []), ...webEventLooks(eventId, 99, kind, photo)])]
    .filter((l) => placeAllows(p, l))
    .slice(0, Math.max(0, n));
}
