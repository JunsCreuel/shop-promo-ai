import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createFalClient } from "@fal-ai/client";
import sharp from "sharp";
import { edgeColor } from "./splitTargets";
import { clearHiddenPixels } from "./cutoutClean";
import { meterUpscale } from "./costMeter";
import { LOOK_PROMPT, type PhotoLook } from "@/components/auto-banner/looks";
import { CARD_IMAGE_PRESETS, STYLE_PRESETS, type CardImageId, type Orientation, type StyleId } from "@/components/auto-banner/presets";

/**
 * 스타일 프리셋으로 배경 그림을 만든다 (fal.ai).
 * - 키는 환경 변수 FAL_KEY. 키·프롬프트 원문은 로그에 남기지 않는다.
 * - 프롬프트는 서버에서만 완성한다. 화면에서 받는 값(소재·색)은 짧은 영문·HEX 로 걸러서 끼운다.
 * - 그림은 fal 이 준 주소에서 받아 data URL 로 돌려준다 (편집기에서 내려받을 때 다른 사이트 그림이라 막히는 일 방지).
 * - 2026-10-26: 주 모델을 Seedream 4.5 로 바꿈 (장당 $0.04, 한 번에 여러 장 = 시안 4장). 실패하면 FLUX ultra 1장으로.
 */

/** 주 그림 모델: Seedream 4.5 (ByteDance, 장당 $0.04, 한 번에 최대 6장) */
export const SEEDREAM_MODEL = "fal-ai/bytedance/seedream/v4.5/text-to-image" as const;
/** 예비 그림 모델: FLUX1.1 [pro] ultra (장당 $0.06) */
export const IMAGE_MODEL = "fal-ai/flux-pro/v1.1-ultra" as const;
/** Seedream 은 가로·세로 1920 이상 또는 총 화소 2560×1440 이상만 받는다 → 비율마다 크기를 정해 둔다 */
const SEEDREAM_SIZE: Record<string, { width: number; height: number }> = {
  "9:16": { width: 1440, height: 2560 },
  "21:9": { width: 3360, height: 1440 },
  "3:4": { width: 1728, height: 2304 },
  "1:1": { width: 2048, height: 2048 },
  "2:3": { width: 1664, height: 2496 },
  "4:3": { width: 2304, height: 1728 },
};
/** 화면에 보내기 전에 긴 변을 이 크기로 줄여 JPEG 로 (시안 4장을 한 번에 보내도 무겁지 않게) */
const SEND_LONG = 2560;

const RATIO: Record<Orientation, "9:16" | "21:9"> = { portrait: "9:16", landscape: "21:9" };
const AREA_TEXT: Record<string, string> = {
  top: "the upper third of the frame",
  bottom: "the lower third of the frame",
  left: "the left third of the frame",
  right: "the right third of the frame",
};

/** 가이드 3장 공통 프롬프트의 끝부분 + 공통 네거티브 */
const COMMON_TAIL =
  "Create a strong visual hierarchy with one dominant focal point. The composition must remain readable from a distance and suitable for professional advertising and large-format printing. Do not generate letters, words, Korean or English text, logos, prices, dates, phone numbers, watermarks, signage, mockup frames or illegible pseudo-text. This image is only the picture that will later be placed inside a design, so fill the whole frame edge to edge and never depict a banner, poster, sign or display stand as an object.";
const COMMON_AVOID = "Avoid: roll-up banner stand, X-banner stand, display stand, pedestal, podium base, poster mockup, product mockup, picture frame, printed sign held or standing in the scene, image within an image, illegible text, random letters, fake logo, watermark, excessive details, cluttered composition, weak contrast, multiple focal points, stock photo look, distorted product, malformed hands, low resolution, busy text area";

const POSTER_ART =
  "Art-direct it as a premium advertising key visual image by a top agency, not a plain stock photo: deliberate layered composition with foreground, subject and background depth, rich directional lighting, tactile textures, a few tasteful props that the business actually uses, polished color grading, and one clear empty zone reserved for typography.";

export function isImageConfigured(): boolean {
  return Boolean(process.env.FAL_KEY);
}

export type ImageVars = { subject: string; palette: string[]; mood: string; industry?: string; look?: PhotoLook };

/** 사진 느낌을 맨 앞에 (실사가 아니면 공통 금지어의 "stock photo look" 도 뺄 필요 없음) */
const withLook = (look: PhotoLook | undefined, prompt: string) => (look && LOOK_PROMPT[look] ? `${LOOK_PROMPT[look]} ${prompt}` : prompt);

/** 그림 모델은 #2447e6 같은 색 코드를 잘 못 알아듣는다 → 가까운 색 이름으로 바꿔 넘긴다 */
const COLOR_NAMES: [string, number, number, number][] = [
  ["near black", 18, 18, 18], ["charcoal gray", 60, 60, 64], ["warm off-white", 246, 244, 239], ["pure white", 255, 255, 255],
  ["cobalt blue", 36, 71, 230], ["pale sky blue", 191, 228, 255], ["navy blue", 30, 45, 90], ["teal", 30, 140, 140],
  ["vivid orange", 255, 106, 31], ["burnt orange", 217, 83, 30], ["golden yellow", 245, 190, 40], ["mustard", 210, 160, 40],
  ["tomato red", 220, 50, 40], ["burgundy", 128, 30, 50], ["blush pink", 240, 190, 200], ["hot pink", 230, 80, 140],
  ["lavender", 180, 160, 220], ["deep purple", 90, 50, 140], ["sage green", 150, 175, 140], ["forest green", 35, 90, 60],
  ["mint green", 170, 230, 200], ["warm beige", 230, 215, 190], ["caramel brown", 160, 110, 70], ["chocolate brown", 80, 50, 35],
];
export function colorName(c: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return c;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  let best = COLOR_NAMES[0];
  let d = Infinity;
  for (const e of COLOR_NAMES) {
    const dd = (e[1] - r) ** 2 + (e[2] - g) ** 2 + (e[3] - b) ** 2;
    if (dd < d) [best, d] = [e, dd];
  }
  return best[0];
}

export function buildPrompt(style: StyleId | CardImageId, orientation: Orientation, v: ImageVars): string {
  const card = style in CARD_IMAGE_PRESETS;
  const p = card ? CARD_IMAGE_PRESETS[style as CardImageId] : STYLE_PRESETS[style as StyleId];
  const area = AREA_TEXT[p.textArea[orientation]];
  // 형식은 비율만 말한다. "standing banner poster" 라고 쓰면 모델이 배너 거치대·받침대라는 물건을 그렸다 (2026-11-12)
  const format = card ? "a 3:4 vertical full-frame image" : orientation === "landscape" ? "a wide horizontal full-frame image" : "a tall vertical full-frame image";
  const body = p.prompt
    .replaceAll("{subject}", v.subject)
    .replaceAll("{industry}", v.industry || "Korean skincare and esthetic salon")
    .replaceAll("{palette}", v.palette.map(colorName).join(" and "))
    .replaceAll("{text_area}", area);
  // 가이드 스타일(사진을 배경 전체로 까는 것)은 사진 한 장이 아니라 "완성된 광고 키 비주얼"로 연출하게 한다
  const art = !card && !(p as { layout?: string }).layout ? ` ${POSTER_ART}` : "";
  // 카드뉴스 사진은 여러 장의 배경으로 깔린다 — 간판·메뉴판의 가짜 글자가 모든 장에 보였다 (P-006 2차 2026-11-25 "잘욱 아감")
  // 2차 세트: 사진 속 X배너 거치대에 가짜 영문("SBAUIDE Sentlaut") → 배너 거치대·입간판도 이름으로 막는다
  const noText = card ? " Absolutely no text anywhere in the picture: no signboards or shop signs, no menu boards, no posters, no banner stands or standing signs, no labels or packaging text, no letters or numbers in any language." : "";
  return withLook(v.look, `${body}${art}${noText} Format: ${format}. Visual mood: ${v.mood}. ${COMMON_TAIL} ${COMMON_AVOID}, ${p.avoid}.`);
}

let client: ReturnType<typeof createFalClient> | null = null;
function fal() {
  // 콘솔에 붙여넣다 딸려 들어간 줄바꿈·공백 제거
  // X-Fal-Store-IO 0: fal 이 요청 기록(지시문 · 사진)을 90일 남기지 않게 — 개인정보처리방침 "30일 안에 삭제" (2026-12-03 대표 승인)
  if (!client)
    client = createFalClient({
      credentials: process.env.FAL_KEY?.trim(),
      requestMiddleware: async (r) => ({ ...r, headers: { ...r.headers, "x-fal-store-io": "0" } }),
    });
  return client;
}

/** 다른 서버 기능(관리자 포스터 시험 등)이 같은 fal 연결을 쓰도록 */
export function falClient() {
  return fal();
}

export class ImageGenError extends Error {
  /** 화면에 같이 보여 줄 원인 코드 (예: 401, 422, dl-403). 키·프롬프트는 담지 않는다 */
  constructor(
    public kind: "api" | "blocked" | "download",
    public code = "",
  ) {
    super(kind);
  }
}

const MAX_IMAGE_BYTES = 15_000_000;

/** 스타일 프리셋으로 배경 그림 만들기 */
export async function generateBackground(style: StyleId | CardImageId, orientation: Orientation, v: ImageVars, count = 1): Promise<Generated[]> {
  // 카드뉴스는 4:5·1:1 에 맞게 3:4 로 만든다
  return generateMany(buildPrompt(style, orientation, v), style in CARD_IMAGE_PRESETS ? "3:4" : RATIO[orientation], count);
}

/**
 * 누끼(배경 지우기): 트렌디 배치에서 사진 속 주인공만 오려 글자·스티커와 겹쳐 놓는다.
 * fal Bria 배경 지우기 ($0.018/장, 상업 사용 가능한 데이터로만 학습). 결과는 투명 배경 PNG.
 * 실패하면 null (원래 사진으로 그대로 만든다).
 */
const CUTOUT_MODEL = "fal-ai/bria/background/remove";
/** falUrl 은 fal 이 준 사진 주소 또는 사장님이 올린 사진의 data URI */
export async function removeBackground(falUrl: string): Promise<string | null> {
  try {
    const res = await fal().subscribe(CUTOUT_MODEL, { input: { image_url: falUrl } });
    const url = (res.data as { image?: { url?: string } }).image?.url ?? "";
    if (!url) return null;
    const { buf, type } = await downloadFal(url, MAX_IMAGE_BYTES);
    if (type !== "image/png" && type !== "image/webp") return null;
    // 투명한 곳에 남은 원래 장면(식탁·소스 방울)을 지운다 — 알파를 무시하는 그림 AI 가 다시 그리지 않게 (2026-11-28)
    const clean = await clearHiddenPixels(buf).catch(() => null);
    return clean ? `data:image/png;base64,${clean.toString("base64")}` : `data:${type};base64,${buf.toString("base64")}`;
  } catch (e) {
    const fe = e as { status?: number; message?: string };
    console.warn("[auto/cutout] 실패", fe.status ?? "network", (fe.message ?? "").slice(0, 120));
    return null;
  }
}

/** AI 아트디렉터가 쓴 사진 프롬프트로 만들기 (가이드 3장 공통 꼬리말을 서버가 붙인다) */
export type HeroAspect = "9:16" | "1:1" | "2:3" | "4:3";
export async function generateHero(prompt: string, aspect: HeroAspect, look?: PhotoLook, count = 1): Promise<Generated[]> {
  return generateMany(withLook(look, `${prompt} ${COMMON_TAIL} ${COMMON_AVOID}.`), aspect, count);
}

/**
 * 사진 프롬프트 서명. 아트디렉터 응답에 붙여 내보내고, 그림 만들 때 확인한다.
 * → 우리 서버가 만든 프롬프트만 그림으로 바뀐다 (남이 아무 프롬프트나 넣어 공짜 그림 생성기로 쓰는 것을 막음).
 */
export function signHero(prompt: string, aspect: string): string {
  return createHmac("sha256", `hero:${process.env.FAL_KEY ?? ""}`).update(`${aspect}|${prompt}`).digest("base64url");
}
export function verifyHero(prompt: string, aspect: string, sig: string): boolean {
  const a = Buffer.from(signHero(prompt, aspect));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type Generated = { dataUrl: string; width: number; height: number; falUrl: string };

/**
 * 블로그 사진 (2026-11-20 P-035): 블로그 글 문단에 붙일 글자 없는 사진 한 장, 가로 4:3.
 * 광고 그림 꼬리말(COMMON_TAIL)은 쓰지 않는다 — 블로그 본문 사진은 자연스러운 사진이어야 해서.
 * 실제 가게·손님처럼 보이는 장면(후기 오해)·얼굴 클로즈업·글자는 금지.
 */
export const BLOG_PHOTO_TAIL =
  "A natural, high-quality editorial photograph for a Korean blog post, realistic, soft natural light, true-to-life colors, clean simple composition with one clear subject, shallow depth of field. Generic and anonymous: no recognizable real shop, brand or landmark. People only as hands or seen from behind or far away, never a face close-up. No text, letters, numbers, signs, logos, labels with words or watermarks anywhere in the image. Not an advertisement, poster, collage or illustration.";
export async function generateBlogPhoto(scene: string): Promise<Generated> {
  const [one] = await generateMany(`${scene} ${BLOG_PHOTO_TAIL}`, "4:3", 1);
  return one;
}

/** 받은 그림을 긴 변 SEND_LONG 이하 JPEG 로 (실패하면 원본 그대로) */
async function toJpeg(buf: Buffer, type: string): Promise<{ buf: Buffer; type: string; width: number; height: number }> {
  try {
    const img = sharp(buf).rotate();
    const meta = await img.metadata();
    const long = Math.max(meta.width ?? 0, meta.height ?? 0);
    const out = await (long > SEND_LONG ? img.resize({ width: meta.width! >= meta.height! ? SEND_LONG : undefined, height: meta.height! > meta.width! ? SEND_LONG : undefined }) : img).jpeg({ quality: 88 }).toBuffer({ resolveWithObject: true });
    return { buf: out.data, type: "image/jpeg", width: out.info.width, height: out.info.height };
  } catch {
    return { buf, type, width: 0, height: 0 };
  }
}

/** Seedream 4.5 로 count 장 (실패하면 FLUX ultra 1장) */
async function generateMany(prompt: string, aspect: string, count: number): Promise<Generated[]> {
  const n = Math.max(1, Math.min(4, Math.round(count)));
  if (/[^\x21-\x7E]/.test(process.env.FAL_KEY?.trim() ?? "")) {
    console.warn("[auto/image] FAL_KEY 에 영문·숫자 외 글자가 있음");
    throw new ImageGenError("api", "key-format");
  }
  let urls: string[] = [];
  try {
    const res = await fal().subscribe(SEEDREAM_MODEL, {
      input: { prompt, image_size: SEEDREAM_SIZE[aspect] ?? SEEDREAM_SIZE["9:16"], num_images: n, max_images: 1, enable_safety_checker: true },
    });
    urls = ((res.data as { images?: { url?: string }[] }).images ?? []).map((i) => i.url ?? "").filter(Boolean);
  } catch (e) {
    const fe = e as { status?: number; message?: string };
    console.warn("[auto/image] Seedream 실패 → FLUX 로", fe.status ?? "network", (fe.message ?? "").slice(0, 160));
  }
  if (!urls.length) return [await generate(prompt, aspect)];
  const got = await Promise.all(
    urls.map(async (url) => {
      try {
        const raw = await downloadFal(url, 40_000_000);
        const j = await toJpeg(raw.buf, raw.type);
        return { dataUrl: `data:${j.type};base64,${j.buf.toString("base64")}`, width: j.width, height: j.height, falUrl: url };
      } catch {
        return null;
      }
    }),
  );
  const ok = got.filter((g): g is Generated => Boolean(g));
  if (!ok.length) throw new ImageGenError("download", "all");
  return ok;
}

/** 생성 → 내려받기 → data URL (예비 모델 FLUX ultra, 1장) */
async function generate(prompt: string, aspect: string): Promise<{ dataUrl: string; width: number; height: number; falUrl: string }> {
  // 키에 한글·말줄임표(…) 같은 글자가 섞이면 요청 자체가 안 나간다 (화면에 보이는 축약된 키를 복사한 경우 등)
  if (/[^\x21-\x7E]/.test(process.env.FAL_KEY?.trim() ?? "")) {
    console.warn("[auto/image] FAL_KEY 에 영문·숫자 외 글자가 있음");
    throw new ImageGenError("api", "key-format");
  }
  let url: string;
  let width = 0;
  let height = 0;
  try {
    const res = await fal().subscribe(IMAGE_MODEL, {
      input: { prompt, aspect_ratio: aspect, num_images: 1, output_format: "jpeg", safety_tolerance: "2" },
    });
    const img = (res.data as { images?: { url: string; width?: number; height?: number }[]; has_nsfw_concepts?: boolean[] }).images?.[0];
    if (!img?.url) throw new ImageGenError("blocked");
    if ((res.data as { has_nsfw_concepts?: boolean[] }).has_nsfw_concepts?.[0]) throw new ImageGenError("blocked");
    url = img.url;
    width = img.width ?? 0;
    height = img.height ?? 0;
  } catch (e) {
    if (e instanceof ImageGenError) throw e;
    // 원인 파악용: 상태 코드와 fal 의 오류 종류만 남긴다 (키·프롬프트는 남기지 않음)
    const fe = e as { status?: number; message?: string; body?: { detail?: unknown } };
    const detail = typeof fe.body?.detail === "string" ? fe.body.detail : Array.isArray(fe.body?.detail) ? (fe.body.detail as { type?: string; loc?: unknown[] }[]).map((d) => `${d.type}@${(d.loc ?? []).join(".")}`).join(",") : "";
    console.warn("[auto/image] 생성 실패", fe.status ?? "network", (detail || fe.message || "").slice(0, 200));
    throw new ImageGenError("api", String(fe.status ?? "net"));
  }

  const { buf, type } = await downloadFal(url, MAX_IMAGE_BYTES);
  return { dataUrl: `data:${type};base64,${buf.toString("base64")}`, width, height, falUrl: url };
}

/** fal 이 돌려준 주소의 그림을 받아 온다 (fal 주소만, 형식·크기 확인) */
async function downloadFal(url: string, maxBytes: number): Promise<{ buf: Buffer; type: string }> {
  let host = "";
  try {
    const u = new URL(url);
    host = u.hostname;
    if (u.protocol !== "https:" || !(host === "fal.media" || host.endsWith(".fal.media") || host.endsWith(".fal.run") || host.endsWith(".fal.ai"))) throw new Error("host");
  } catch {
    console.warn("[auto/image] 예상 밖 그림 주소", host);
    throw new ImageGenError("download", `host-${host.slice(0, 40)}`);
  }
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r?.ok) {
    console.warn("[auto/image] 그림 받기 실패", r?.status ?? "network", host);
    throw new ImageGenError("download", `dl-${r?.status ?? "net"}`);
  }
  const type = r.headers.get("content-type") ?? "image/jpeg";
  if (!/^image\/(jpeg|png|webp)/.test(type)) {
    console.warn("[auto/image] 그림 형식 이상", type.slice(0, 40));
    throw new ImageGenError("download", "type");
  }
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > maxBytes) {
    console.warn("[auto/image] 그림이 너무 큼", buf.length);
    throw new ImageGenError("download", "size");
  }
  return { buf, type: type.split(";")[0] };
}

/**
 * 인쇄용 고화질: 사진을 2배로 키운다 (fal SeedVR2, 메가픽셀당 $0.0025 → 1536×2752 사진이면 약 $0.04).
 * 결과는 JPEG. 사진 원본은 data URI 로 넘긴다 (fal 이 받아서 처리).
 */
const UPSCALE_MODEL = "fal-ai/seedvr/upscale/image/seamless";
/**
 * 키우기 전 크기 상한 (P-008 P3, 요금제팀 13-2 · 팀장 13-4): 편집기가 인쇄 크기(A2 300dpi ≈ 35MP)로 합쳐 보내면 키운 결과가 139MP·한 번에 약 505원.
 * maxPixels 를 넘으면 비율을 지켜 줄인 JPEG, 안이면 그대로 (같은 버퍼).
 */
export async function capPixels(buf: Buffer, maxPixels: number): Promise<Buffer> {
  const m = await sharp(buf).metadata();
  const w = m.width ?? 0, h = m.height ?? 0;
  if (!w || !h || w * h <= maxPixels) return buf;
  const k = Math.sqrt(maxPixels / (w * h));
  return sharp(buf).resize(Math.floor(w * k), Math.floor(h * k), { fit: "fill" }).jpeg({ quality: 95 }).toBuffer();
}

/** 사진에 투명한 곳이 있는지 (나누기의 누끼 층 WebP) */
export async function hasAlpha(buf: Buffer): Promise<boolean> {
  return Boolean((await sharp(buf).metadata()).hasAlpha);
}
/**
 * P-004 다운로드 합성 (2026-11-25): 키우는 모델은 JPEG 만 돌려줘서 누끼 층의 투명이 사라지고 네모 상자가 됐다.
 * 투명한 사진은 투명한 곳을 물건 가장자리 색으로 채워 키운 뒤(검은색으로 채우면 가장자리가 어두워짐), 원래 알파를 같은 크기로 키워 다시 붙여 PNG 로.
 */
export async function upscaleImage(buf: Buffer, type: string): Promise<{ buf: Buffer; type: string }> {
  if (!(await hasAlpha(buf))) return upscaleOpaque(buf, type);
  const prep = await flattenForUpscale(buf);
  const up = await upscaleOpaque(prep.flat, "image/png");
  return { buf: await reattachAlpha(up.buf, prep.alpha), type: "image/png" };
}
export type AlphaPlane = { data: Buffer; w: number; h: number };
/** 투명한 곳을 물건 가장자리 색으로 채운 불투명 PNG + 원래 알파 (키우는 모델에 보낼 것) */
export async function flattenForUpscale(buf: Buffer): Promise<{ flat: Buffer; alpha: AlphaPlane }> {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const flat = await sharp(buf).flatten({ background: edgeColor(data, info.width, info.height) }).png().toBuffer();
  const alpha = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extractChannel(3).raw().toBuffer();
  return { flat, alpha: { data: alpha, w: info.width, h: info.height } };
}
/** 키운 불투명 그림(JPEG)에 원래 알파를 같은 크기로 키워 다시 붙인 PNG */
export async function reattachAlpha(upscaled: Buffer, alpha: AlphaPlane): Promise<Buffer> {
  const meta = await sharp(upscaled).metadata();
  const W = meta.width ?? alpha.w * 2, H = meta.height ?? alpha.h * 2;
  const a = await sharp(alpha.data, { raw: { width: alpha.w, height: alpha.h, channels: 1 } }).resize(W, H, { fit: "fill", kernel: "lanczos3" }).extractChannel(0).raw().toBuffer();
  // RGB 로 먼저 풀고 알파를 붙인다 (한 줄로 removeAlpha().joinChannel() 하면 sharp 가 붙인 알파까지 지움 — 시험에서 3채널)
  const rgb = await sharp(upscaled).removeAlpha().raw().toBuffer();
  return sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).joinChannel(a, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
}
async function upscaleOpaque(buf: Buffer, type: string): Promise<{ buf: Buffer; type: string }> {
  let url = "";
  try {
    const res = await fal().subscribe(UPSCALE_MODEL, {
      input: { image_url: `data:${type};base64,${buf.toString("base64")}`, upscale_mode: "factor", upscale_factor: 2, output_format: "jpeg" },
    });
    url = (res.data as { image?: { url?: string } }).image?.url ?? "";
    if (!url) throw new ImageGenError("blocked");
  } catch (e) {
    if (e instanceof ImageGenError) throw e;
    const fe = e as { status?: number; message?: string };
    console.warn("[auto/upscale] 실패", fe.status ?? "network", (fe.message ?? "").slice(0, 200));
    throw new ImageGenError("api", String(fe.status ?? "net"));
  }
  const out = await downloadFal(url, 60_000_000);
  // 원가 계량 (P-008 2026-11-25: 인쇄용 고화질 실제 원가를 통계에) — 결과 메가픽셀 기준
  const meta = await sharp(out.buf).metadata().catch(() => null);
  if (meta?.width && meta.height) meterUpscale(meta.width, meta.height);
  return out;
}
