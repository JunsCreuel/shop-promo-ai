import type { Layer } from "../banner-editor/templates";
import type { SetItem } from "./compose";
import { reportCredits, type DesignHero } from "./aiClient";

/**
 * 말로 고치기 (화면 쪽): 지금 디자인을 서버(/api/auto/edit)에 보낼 요약으로 바꾸고, 돌아온 수정을 적용한다.
 * 사진 원본(data URL)은 보내지 않는다 (hasPhoto 로 자리만 알려 줌).
 */

type Patch = {
  id: string;
  text?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fontSize?: number;
  fontWeight?: "300" | "400" | "500" | "600" | "700" | "800";
  fill?: string;
  opacity?: number;
  remove?: boolean;
};
export type EditResult = {
  summary: string;
  patches: Patch[];
  background?: string;
  hero?: DesignHero;
};
export type EditResponse =
  { kind: "ok"; result: EditResult } | { kind: "off" } | { kind: "error"; message: string };

const r = (n: number) => Math.round(n);

function summarize(l: Layer) {
  const base = { id: l.id, kind: l.kind, x: r(l.x), y: r(l.y), opacity: l.opacity };
  if (l.kind === "text")
    return {
      ...base,
      text: l.text,
      width: r(l.width),
      fontSize: r(l.fontSize),
      fontWeight: l.fontWeight,
      font: l.font ?? "sans",
      fill: l.fill,
      align: l.align,
    };
  if (l.kind === "image")
    return { ...base, width: r(l.width), height: r(l.height), hasPhoto: Boolean(l.src) };
  const fill = typeof l.fill === "string" ? l.fill : "gradient";
  return { ...base, width: r(l.width), height: r(l.height), fill };
}

/** photo = 사장님이 넣은 사진 (작게 줄인 data URL). 있으면 AI 가 그 사진에 어울리게 고치고 새 사진은 만들지 않는다 */
export async function callEdit(
  instruction: string,
  item: SetItem,
  photo: string | null = null,
): Promise<EditResponse> {
  try {
    const body = {
      instruction,
      size: { w: item.size.width, h: item.size.height },
      background: item.background,
      layers: item.layers.map(summarize),
      ...(photo ? { photo } : {}),
    };
    const res = await fetch("/api/auto/edit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as
      ({ ok?: boolean; message?: string; credits?: number | null } & Partial<EditResult>) | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.summary)
      return {
        kind: "error",
        message: data?.message ?? "잠시 답하지 못했어요. 다시 시도해 주세요.",
      };
    return {
      kind: "ok",
      result: {
        summary: data.summary,
        patches: data.patches ?? [],
        background: data.background,
        hero: data.hero,
      },
    };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

/** 수정 적용 → 새 버전 (원래 것은 그대로 둔다) */
export function applyEdit(item: SetItem, e: EditResult): SetItem {
  const byId = new Map(e.patches.map((p) => [p.id, p]));
  const layers = item.layers.flatMap((l): Layer[] => {
    const p = byId.get(l.id);
    if (!p) return [l];
    if (p.remove) return [];
    const next: Record<string, unknown> = { ...l };
    for (const k of ["x", "y", "width", "height", "opacity"] as const)
      if (p[k] !== undefined) next[k] = p[k];
    if (l.kind === "text") {
      if (p.text !== undefined) next.text = p.text;
      if (p.fontSize !== undefined) next.fontSize = p.fontSize;
      if (p.fontWeight !== undefined) next.fontWeight = p.fontWeight;
    }
    // 그라데이션 칸·사진 칸은 색을 바꾸지 않는다
    if (p.fill && l.kind !== "image" && typeof (l as { fill?: unknown }).fill === "string")
      next.fill = p.fill;
    return [next as Layer];
  });
  // 바탕색: 맨 아래 바탕 판(단색)도 같이 바꾼다
  const bg = e.background;
  const withBg = bg
    ? layers.map((l, i) =>
        i === 0 && l.kind === "rect" && typeof l.fill === "string" ? { ...l, fill: bg } : l,
      )
    : layers;
  return { ...item, background: bg ?? item.background, layers: withBg };
}

/** 새 사진을 메인 사진 칸(가장 큰 사진 칸)에 넣는다 */
export function withPhoto(item: SetItem, src: string): SetItem {
  const main = item.layers
    .filter((l) => l.kind === "image")
    .sort((a, b) =>
      b.kind === "image" && a.kind === "image" ? b.width * b.height - a.width * a.height : 0,
    )[0];
  if (!main) return item;
  return {
    ...item,
    layers: item.layers.map((l) => (l.id === main.id && l.kind === "image" ? { ...l, src } : l)),
  };
}

export type ReviewResponse =
  | { kind: "ok"; result: EditResult & { issues: string[] } }
  | { kind: "off" }
  | { kind: "error"; message: string };

/**
 * AI 검수: 지금 디자인을 작게 찍은 그림(draft)과 레이어를 보내면, 상용 배너 레퍼런스와 비교해 고칠 칸을 돌려준다.
 * 새 디자인 쿠폰(ticket)이 있으면 무료 한 번, 없으면 100크레딧.
 */
export async function callReview(
  item: SetItem,
  draft: string,
  facts: string,
  industry: string,
  ticket?: string | null,
): Promise<ReviewResponse> {
  try {
    const body = {
      draft,
      size: { w: item.size.width, h: item.size.height },
      background: item.background,
      layers: item.layers.map(summarize),
      facts: facts.slice(0, 800),
      industry: industry.slice(0, 60),
      ticket: ticket ?? undefined,
    };
    const res = await fetch("/api/auto/review", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as
      | ({
          ok?: boolean;
          message?: string;
          credits?: number | null;
          issues?: string[];
        } & Partial<EditResult>)
      | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.summary)
      return { kind: "error", message: data?.message ?? "검수가 잠시 답하지 못했어요." };
    return {
      kind: "ok",
      result: {
        summary: data.summary,
        patches: data.patches ?? [],
        background: data.background,
        issues: data.issues ?? [],
      },
    };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}
