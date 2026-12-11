import type { Layer } from "../banner-editor/templates";

/** 내 디자인 저장·불러오기 (브라우저 → /api/designs) */

export type Page = { background: string; layers: Layer[] };
export type SavePayload = {
  /** 카드뉴스 · 블로그 대화 (studio/made.ts) */ talk?: {
    who: "me" | "promo";
    text: string;
    pics?: number[];
  }[];
  title: string;
  sizeId: string;
  style: string;
  mode: string;
  background: string;
  layers: Layer[];
  thumb?: string;
  pages?: Page[];
  meta?: Record<string, unknown>;
  /** 수정 화면 사본의 원본·시안 번호 (P-016 구조 2) */ parent?: string;
  slot?: number;
};
export type SavedDesign = {
  id: string;
  title: string;
  sizeId: string;
  style: string;
  mode: string;
  background: string;
  layers: Layer[];
  pages?: Page[] | null;
  meta?: Record<string, unknown> | null;
  /** 다음 인쇄용 고화질이 무료인 횟수 (0 이면 "1회 사용", P-008) */ hqFreeLeft?: number;
};

export async function saveDesign(
  id: string | null,
  body: SavePayload,
): Promise<{ id: string; updatedAt: string; layers: Layer[]; pages?: Page[] } | null> {
  try {
    const res = await fetch(id ? `/api/designs/${id}` : "/api/designs", {
      method: id ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      id?: string;
      updatedAt?: string;
      layers?: Layer[];
      pages?: Page[];
    } | null;
    if (!res.ok || !data?.ok || !data.layers) return null;
    return {
      id: data.id ?? id ?? "",
      updatedAt: data.updatedAt ?? "",
      layers: data.layers,
      pages: data.pages,
    };
  } catch {
    return null;
  }
}

export async function loadDesign(id: string): Promise<SavedDesign | null> {
  try {
    const res = await fetch(`/api/designs/${encodeURIComponent(id)}`);
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      design?: SavedDesign;
    } | null;
    return res.ok && data?.ok && data.design ? data.design : null;
  } catch {
    return null;
  }
}

export async function removeDesign(id: string): Promise<boolean> {
  const res = await fetch(`/api/designs/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(
    () => null,
  );
  return Boolean(res?.ok);
}
