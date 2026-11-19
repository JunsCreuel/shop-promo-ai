import { pxSizeId, type Layer } from "../banner-editor/templates";
import type { SavePayload } from "./designsClient";

/**
 * 손님 화면 "수정" (2026-11-19 사용자 "포토샵 느낌으로 오브제를 집어 옮기고, 글자도 넣고 지우되 화질이 깨지면 안 된다"):
 * 결과 한 장을 원본 크기로 나눈 것(서버 lib/auto/fullResSplit.ts)을 기존 편집기용 디자인으로 바꾼다.
 * 판 = 원본 크기 그대로(px-가로x세로), 맨 아래 = 물건을 지운 배경(잠금), 그 위 = 물건, 맨 위 = 글자 덩어리.
 * 오린 레이어는 원본 자리·크기 그대로 둔다 (늘리거나 줄이면 화질이 바뀜). 그림은 저장할 때 서버가 비공개 저장소로 올린다.
 */
export type SplitLayerLike = { label: string; kind: "object" | "text"; image: string; x: number; y: number; w: number; h: number };
export type SplitResultLike = { w: number; h: number; plate: string; layers: SplitLayerLike[] };

export function editPayload(split: SplitResultLike, shopName: string): SavePayload {
  const plate = { id: "plate", kind: "image", src: split.plate, x: 0, y: 0, width: split.w, height: split.h, locked: true } as Layer;
  const parts = split.layers.map((l, i) => ({ l, i }));
  const order = [...parts.filter((p) => p.l.kind === "object"), ...parts.filter((p) => p.l.kind === "text")];
  const layers = order.map(({ l, i }) => ({ id: `obj-${i}`, kind: "image", src: l.image, x: l.x, y: l.y, width: l.w, height: l.h }) as Layer);
  return {
    title: `${shopName.trim() || "우리 가게"} · 수정`.slice(0, 60),
    sizeId: pxSizeId(split.w, split.h),
    style: "",
    mode: "editor",
    background: "#ffffff",
    layers: [plate, ...layers],
    meta: { split: { labels: Object.fromEntries(order.map(({ l, i }) => [`obj-${i}`, l.label])) } },
  };
}
