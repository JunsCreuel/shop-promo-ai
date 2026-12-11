import type { Client } from "./clients";
import type { ClientAsset } from "./assetKinds";

/**
 * 가게 완성도 (사이트 가게 등록 뒤 체크리스트 — Google 비즈니스 프로필 완성도 · Shopify 설정 안내 원리).
 * 하면 저절로 완료. 순서 = 담당자가 홍보물을 만들 때 먼저 필요한 것부터.
 */
export type ShopStepId = "basic" | "photo" | "logo" | "menu" | "phone" | "colors";
/** cells = 몇 칸으로 세는지 (등록 줄은 업종 · 가게 이름 · 지역 3칸) */
export type ShopStep = { id: ShopStepId; label: string; done: boolean; cells: number };

export function shopSteps(
  c: Pick<Client, "menu" | "phone" | "colors">,
  assets: readonly Pick<ClientAsset, "kind">[],
): ShopStep[] {
  return [
    // 등록 때 채운 칸도 센다 (등록 직후 "0"이면 아무것도 안 한 것처럼 읽힘)
    { id: "basic", label: "업종 · 가게 이름 · 지역", done: true, cells: 3 },
    { id: "photo", label: "대표 사진", done: assets.some((a) => a.kind === "photo"), cells: 1 },
    { id: "logo", label: "로고", done: assets.some((a) => a.kind === "logo"), cells: 1 },
    { id: "menu", label: "메뉴 · 가격", done: Boolean(c.menu.trim()), cells: 1 },
    { id: "phone", label: "전화번호", done: Boolean(c.phone.trim()), cells: 1 },
    { id: "colors", label: "대표 색", done: Boolean(c.colors.trim()), cells: 1 },
  ];
}

/** 완성도 숫자 "3 / 8" — 등록 때 채운 3칸부터 센다 */
export function shopProgress(steps: readonly Pick<ShopStep, "done" | "cells">[]): {
  done: number;
  total: number;
} {
  return {
    done: steps.reduce((n, s) => n + (s.done ? s.cells : 0), 0),
    total: steps.reduce((n, s) => n + s.cells, 0),
  };
}
