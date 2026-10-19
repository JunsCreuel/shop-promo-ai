import type { AiCopy } from "./copy";
import type { Audience, Mood, Purpose, Tone } from "./options";
import type { Orientation, StyleId } from "./presets";

/** /api/auto/analyze 응답 (서버 lib/auto/analyze.ts 의 결과 모양) */
export type AiResult = {
  shop: { name: string; category: string; intro: string; phone: string; address: string; benefit: string; period: string; menus: { name: string; price: string }[] };
  design: { purpose: Purpose; mood: Mood; tone: Tone; audience: Audience; sizes: string[]; styles: StyleId[]; subject: string; reason: string };
  copy: AiCopy;
  notes: string;
};
export type AiSource = { kind: "naver" | "site"; ok: boolean; reason?: string } | null;

export type AiResponse =
  | { kind: "ok"; result: AiResult; source: AiSource }
  | { kind: "off" } // 키가 아직 없음
  | { kind: "error"; message: string };

export async function callAnalyze(text: string, chosen: string, images: string[]): Promise<AiResponse> {
  try {
    const res = await fetch("/api/auto/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, chosen, images }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: AiResult; source?: AiSource; message?: string } | null;
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.result) return { kind: "error", message: data?.message ?? "AI 담당자가 잠시 답하지 못했어요." };
    return { kind: "ok", result: data.result, source: data.source ?? null };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

/** 메뉴판 사진을 AI 로 보내기 전에 줄인다 (긴 쪽 1600px, JPEG) */
export async function shrinkForAi(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.85);
}

const SOURCE_REASON: Record<string, string> = {
  naver: "네이버 플레이스는 다음 단계(네이버 공식 검색 연결)에서 읽어요.",
  invalid: "주소 모양이 올바르지 않아 읽지 못했어요.",
  blocked: "보안상 열 수 없는 주소예요.",
  timeout: "홈페이지가 너무 늦게 응답해서 읽지 못했어요.",
  too_large: "홈페이지가 너무 커서 읽지 못했어요.",
  not_html: "홈페이지 글을 찾지 못했어요.",
  http_error: "홈페이지가 열리지 않았어요.",
  network: "홈페이지에 연결하지 못했어요.",
};
export function sourceMessage(s: AiSource): string | null {
  if (!s) return null;
  if (s.ok) return "가게 홈페이지를 읽었어요.";
  return SOURCE_REASON[s.reason ?? ""] ?? "주소를 읽지 못했어요.";
}

export type ImageResponse = { kind: "ok"; image: string } | { kind: "off" } | { kind: "error"; message: string };

/** 스타일 배경 그림 1장 (서버가 fal.ai 로 만든다) */
export async function callImage(style: StyleId, orientation: Orientation, subject: string, palette: string[], mood: Mood): Promise<ImageResponse> {
  try {
    const clean = subject.replace(/[^A-Za-z0-9 ,.'()-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
    const res = await fetch("/api/auto/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ style, orientation, subject: clean, palette, mood }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string } | null;
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.image) return { kind: "error", message: data?.message ?? "AI 그림을 만들지 못했어요." };
    return { kind: "ok", image: data.image };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

export type DesignHero = { prompt: string; aspect: string; sig: string };
export type DesignResponse = { kind: "ok"; spec: import("./bannerSpec").BannerSpec; hero: DesignHero } | { kind: "off" } | { kind: "error"; message: string };
export type DesignFactsInput = { name: string; category: string; intro: string; phone: string; benefit: string; period: string; menus: { name: string; price: string }[] };

/** AI 아트디렉터에게 설계도 1장 받기 (방향: photo / event / proof) */
export async function callDesign(text: string, chosen: string, facts: DesignFactsInput, direction: "photo" | "event" | "proof"): Promise<DesignResponse> {
  try {
    const res = await fetch("/api/auto/design", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, chosen, facts, direction }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; spec?: import("./bannerSpec").BannerSpec; hero?: DesignHero; message?: string } | null;
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.spec || !data.hero) return { kind: "error", message: data?.message ?? "AI 아트디렉터가 잠시 답하지 못했어요." };
    return { kind: "ok", spec: data.spec, hero: data.hero };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

/** 설계도의 사진 프롬프트(서명 포함)로 메인 사진 만들기 */
export async function callHero(hero: DesignHero): Promise<ImageResponse> {
  try {
    const res = await fetch("/api/auto/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hero }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string } | null;
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.image) return { kind: "error", message: data?.message ?? "AI 사진을 만들지 못했어요." };
    return { kind: "ok", image: data.image };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}
