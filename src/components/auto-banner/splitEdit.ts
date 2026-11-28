import { pxSizeId, type Layer } from "../banner-editor/templates";
import type { SavePayload } from "./designsClient";

/**
 * 손님 화면 "수정" (2026-11-19 사용자 "포토샵 느낌으로 오브제를 집어 옮기고, 글자도 넣고 지우되 화질이 깨지면 안 된다"):
 * 결과 한 장을 원본 크기로 나눈 것(서버 lib/auto/fullResSplit.ts)을 기존 편집기용 디자인으로 바꾼다.
 * 판 = 원본 크기 그대로(px-가로x세로), 맨 아래 = 물건을 지운 배경(잠금), 그 위 = 물건, 맨 위 = 글자 덩어리.
 * 오린 레이어는 원본 자리·크기 그대로 둔다 (늘리거나 줄이면 화질이 바뀜). 그림은 저장할 때 서버가 비공개 저장소로 올린다.
 */
/**
 * 수정 화면 깨끗한 음식 층 (사진 먼저 사진에서 물건 층 오리기) 켜기.
 * 2026-11-25 잠시 끔: 실제 사이트에서 켤 때마다(3번 중 3번) 서버 메모리 512MB 를 넘겨 서버가 다시 켜졌다 (같이 돌던 다른 요청도 끊김).
 * 서버 메모리를 늘리는 결정(비용)이 나면 true 로.
 */
export const CLEAN_SPLIT_ON: boolean = false;

/** text · style = 글 조각의 글 내용 · 글씨 모양 (P-025 ③, 나누기 때 Claude 가 적음 — 예전 사본은 없음) */
export type SplitLayerLike = { label: string; kind: "object" | "text"; image: string; x: number; y: number; w: number; h: number; text?: string; style?: string };
export type SplitResultLike = { w: number; h: number; plate: string; layers: SplitLayerLike[] };

/** source = 처음 결과 디자인과 시안 번호 (수정 화면 "이 크기로 다시 그리기"가 같은 글·기법으로 다시 그릴 때, P-016) */
export type SplitSource = { designId: string; slot: number };

export function editPayload(split: SplitResultLike, shopName: string, source?: SplitSource | null): SavePayload {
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
    // origin = 처음 크기 (수정 화면 크기 목록 맨 위 "처음 크기", P-018 B7)
    // kinds · texts · styles = 수정 화면 "글자 수정"이 글 조각을 고칠 수 있는 글자 층으로 바꿀 때 (P-025 ③)
    meta: {
      split: {
        labels: Object.fromEntries(order.map(({ l, i }) => [`obj-${i}`, l.label])),
        kinds: Object.fromEntries(order.map(({ l, i }) => [`obj-${i}`, l.kind])),
        texts: Object.fromEntries(order.flatMap(({ l, i }) => (l.kind === "text" && l.text ? [[`obj-${i}`, l.text]] : []))),
        styles: Object.fromEntries(order.flatMap(({ l, i }) => (l.kind === "text" && l.style ? [[`obj-${i}`, l.style]] : []))),
        origin: { w: split.w, h: split.h },
      },
      ...(source ? { source } : {}),
    },
    // 원본에 붙은 사본 → 내 디자인 목록에는 원본 카드 하나 (P-016 구조 2)
    ...(source ? { parent: source.designId, slot: source.slot } : {}),
  };
}
