import { WEB_LOOKS, type FullLook, type WEB_REAL_LOOKS } from "@/components/admin/fullDraft";
import { GOODS_AVOID, GOODS_PREFER, PHOTO_BRIDGE_GOODS, type WebGoods } from "./webGoods";

/**
 * 웹배너 이벤트 표 (P-027, 2026-12-01 대표 "웹배너에 들어가는 업종은 너무 여러 개야 … 보통 웹배너라 하면은 이벤트, 온라인 사업자, 쇼핑몰 이런 광고가 들어가지").
 * 웹배너(상품 id web, 16:9)는 온라인 쇼핑몰 · 스마트스토어의 이벤트 광고라 업종 대신 이벤트 종류로 디자인을 고른다.
 * 약속 = docs/agents/round1/P-027-web-banner.md, 짜임 근거 = docs/design/web-banner-refs/README.md.
 * 화면(만들기 대화 "어떤 이벤트인가요?")과 서버(/api/auto/full situation)가 같이 쓴다 — 순수 값만. 그림 지시문(영어)은 서버 lib/auto/webBanner.ts.
 */
export type WebLook = (typeof WEB_LOOKS)[number] | (typeof WEB_REAL_LOOKS)[number];
export type WebEvent = {
  id: string;
  /** 칩 이름 */
  label: string;
  /** 주인공: 혜택 숫자 · 상품 · 글(기간 · 받는 것). 숫자도 넣을 글에 있을 때만 크게 그림 */
  hero: "number" | "product" | "info";
  /** 기본 디자인 틀 (앞이 먼저) — WEB_LOOKS · WEB_REAL_LOOKS 가운데 */
  looks: readonly WebLook[];
};

// 기본 틀 순서 (2026-12-01 운영 시험 8장 뒤 팀장 "알아서 기본 순서를 새 틀 쪽으로"): 할인 = 할인 크게 → 원형 사진 · 신상품 = 문양 바탕 → 사진 + 붓글씨 ·
// 브랜드데이 = 사진 + 붓글씨 → 문양 바탕 · 1+1 = 할인 크게(큰 숫자 자리에 "1+1") → 원형 사진. 쿠폰 · 적립 · 출석 · 가입은 가운데 제목 · 반반
// (P-030 2026-12-01 레퍼런스 세트: 3D 혜택 물건은 그리지 않고 상품 실사 — lib/auto/webBanner.ts)
export const WEB_EVENTS = [
  { id: "web-sale", label: "할인 · 기획전", hero: "number", looks: ["wbsale", "wbcircle"] },
  { id: "web-1plus1", label: "1+1", hero: "number", looks: ["wbsale", "wbcircle"] },
  { id: "web-coupon", label: "쿠폰", hero: "number", looks: ["wbcenter", "wbsplit"] },
  { id: "web-point", label: "적립 · 포인트", hero: "number", looks: ["wbcenter"] },
  { id: "web-attend", label: "출석 이벤트", hero: "info", looks: ["wbcenter"] },
  { id: "web-new", label: "신상품 · 입고", hero: "product", looks: ["wbmotif", "wbphoto"] },
  { id: "web-brand", label: "브랜드데이", hero: "product", looks: ["wbphoto", "wbmotif"] },
  { id: "web-signup", label: "회원가입 혜택", hero: "number", looks: ["wbcenter", "wbsplit"] },
] as const satisfies readonly WebEvent[];
export type WebEventId = (typeof WEB_EVENTS)[number]["id"];

export function webEventById(id: string | undefined): WebEvent | undefined {
  return WEB_EVENTS.find((e) => e.id === id);
}
export function isWebEventId(id: string | undefined): id is WebEventId {
  return Boolean(webEventById(id));
}
/** 서버 그림 지시의 상황 줄 꼴 (lib/auto/fullRender SituationHint) */
export function webEventHint(
  id: string | undefined,
): { id: string; label: string; hero: WebEvent["hero"] } | undefined {
  const e = webEventById(id);
  return e ? { id: e.id, label: e.label, hero: e.hero } : undefined;
}

/**
 * "알아서"에 쓰는 웹배너 틀. 실물 사진 틀(할인 크게 · 기획전 띠 · 배달앱 띠, 2026-12-01 대표 레퍼런스 10 · 11)은 시험 그림을 본 뒤 넣는다 —
 * 배달앱 띠는 올릴 곳(배달앱 가게 배너)에서만 먼저 (webPlaces looks)
 */
const AUTO_WEB_LOOKS: readonly WebLook[] = WEB_LOOKS;
/** 웹배너 틀이 모자랄 때 채우는 예전 가로 디자인 (업종 결이 없는 것만 — 사진 가득 · 단색 블록 · 여백) */
const WEB_FALLBACK = ["block", "minimal", "bleed"] as const satisfies readonly FullLook[];
/**
 * "알아서" n칸: 이벤트 기본 틀 → (상품 종류를 알면) 그 종류에 먼저 쓸 틀 → 남은 웹배너 틀 → 예전 가로 디자인. 같은 틀 두 칸 없음 (한 번 만들기 = 서로 다른 디자인).
 * 모르는 이벤트면 웹배너 틀 순서대로 (글 + 상품 한쪽이 가장 흔한 짜임 — 레퍼런스 06 · 08 묶음).
 * 상품 종류에 안 맞는 틀은 뺀다 (P-030: 패션 신상품에 전통 문양 · 붓글씨가 먼저 나오던 것, webGoods GOODS_AVOID).
 * 사장님 상품 사진이 있고 병 · 용기 상품이면 양쪽 글 + 가운데 상품을 둘째 칸에 (webGoods PHOTO_BRIDGE_GOODS)
 */
export function webEventLooks(
  id: string | undefined,
  n: number,
  kind?: WebGoods,
  photo = false,
): (WebLook | (typeof WEB_FALLBACK)[number])[] {
  const first = webEventById(id)?.looks ?? [];
  const avoid: readonly string[] = kind ? GOODS_AVOID[kind] : [];
  const all: (WebLook | (typeof WEB_FALLBACK)[number])[] = [
    ...new Set([...first, ...(kind ? GOODS_PREFER[kind] : []), ...AUTO_WEB_LOOKS, ...WEB_FALLBACK]),
  ].filter((l) => !avoid.includes(l));
  if (photo && kind && PHOTO_BRIDGE_GOODS.includes(kind)) all.splice(1, 0, "wbbridge");
  return all.slice(0, Math.max(0, n));
}

/**
 * 이벤트에 안 맞아 대신 그리는 디자인 (2026-12-01 피드 시험: 스티커는 혜택 줄을 배지로 한 번 더 그리고 각도 글자 "+10°"가 샘 → 컬러 블록).
 * 서버(/api/auto/full)가 web-… 이벤트면 바꿔 그린다. 화면 목록에서도 빼는 것이 먼저 (팀장 2026-12-01).
 */
export const WEB_EVENT_LOOK_SWAP: Readonly<Partial<Record<FullLook, FullLook>>> = {
  sticker: "block",
};
