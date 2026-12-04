import type { AiCopy } from "./copy";
import type { PhotoLook } from "./looks";
import type { Audience, Mood, Purpose, Tone } from "./options";
import type { CardImageId, Orientation, StyleId } from "./presets";

/** /api/auto/analyze 응답 (서버 lib/auto/analyze.ts 의 결과 모양) */
export type AiResult = {
  shop: { name: string; category: string; intro: string; phone: string; address: string; benefit: string; period: string; menus: { name: string; price: string }[] };
  design: { purpose: Purpose; mood: Mood; tone: Tone; audience: Audience; sizes: string[]; styles: StyleId[]; industry?: string; subject: string; /** 그림에 꼭 보여야 하는 것 (영어) */ focus?: string; /** 사장님이 배너에 넣고 싶다고 한 것 (영어, 없으면 빈 글) */ feature?: string; reason: string };
  copy: AiCopy;
  /** 시안 4장의 배치 설계도 (layoutPlan.ts normalizePlan 으로 받는다) */
  layouts?: unknown[];
  notes: string;
};
export type AiSource = { kind: "naver" | "site"; ok: boolean; reason?: string } | null;

/**
 * 남은 크레딧 알림: 모든 AI 응답에 실려 오는 credits(관리자는 null)·크레딧 부족(402)을 화면에 알린다.
 * AutoCreate 가 구독해서 위쪽 숫자와 "크레딧이 부족해요" 안내를 바꾼다.
 */
/** out.message = 서버가 보낸 이유 (예: 체험을 기다리는 계정이면 "오늘 무료 체험이 마감됐어요.") */
type CreditEvent = { balance: number | null } | { out: true; message?: string };
const creditListeners = new Set<(e: CreditEvent) => void>();
export function onCredits(fn: (e: CreditEvent) => void): () => void {
  creditListeners.add(fn);
  return () => creditListeners.delete(fn);
}
export function reportCredits(res: Response, data: { credits?: number | null; message?: unknown } | null) {
  if (res.status === 402) {
    const message = typeof data?.message === "string" && data.message.length <= 80 ? data.message : undefined;
    creditListeners.forEach((f) => f({ out: true, message }));
  } else if (data && "credits" in data && data.credits !== undefined) creditListeners.forEach((f) => f({ balance: data.credits ?? null }));
}

export type AiResponse =
  | { kind: "ok"; result: AiResult; source: AiSource; ticket: string | null }
  | { kind: "off" } // 키가 아직 없음
  | { kind: "error"; message: string };

/** photos = 사장님이 넣은 가게·상품 사진 (작게 줄인 data URL, 배너에 그대로 들어가니 AI 가 색감을 맞춘다) */
/** meta = 양식에서 고른 업종·크기·알릴 것 (서버가 운영자 평가로 만든 취향 안내를 고르는 데 씀) */
export async function callAnalyze(text: string, chosen: string, images: string[], photos: string[] = [], meta: { industry?: string; size?: string; purpose?: string; requestKey?: string; situation?: string } = {}): Promise<AiResponse> {
  try {
    const res = await fetch("/api/auto/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, chosen, images, photos, ...meta }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: AiResult; source?: AiSource; message?: string; ticket?: string | null; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.result) return { kind: "error", message: data?.message ?? "잠시 답하지 못했어요. 다시 시도해 주세요." };
    return { kind: "ok", result: data.result, source: data.source ?? null, ticket: data.ticket ?? null };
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

export type ImageResponse = { kind: "ok"; image: string; cutout?: string | null; /** 시안 여러 장 (첫 장 = image) */ images?: string[] } | { kind: "off" } | { kind: "error"; message: string };

/**
 * 누끼 PNG 는 크다 (내 디자인 저장 한도 8MB). 긴 변 2048px 로 줄이고 투명을 지키는 WebP 로 바꾼다
 * (WebP 로 못 바꾸는 브라우저는 줄인 PNG).
 */
async function shrinkCutout(dataUrl: string): Promise<string> {
  // data: 주소는 보안 정책(CSP)상 fetch 로 못 읽으니 그림으로 연다
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const k = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const webp = c.toDataURL("image/webp", 0.9);
  return webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/png");
}

/**
 * AI 사진 가장자리 다듬기: 그림 모델이 가끔 한쪽 끝에 흰 테두리 줄을 남겨서, 네 변을 1.2%씩 잘라 낸다.
 * (사진은 틀에 맞춰 가운데를 잘라 쓰므로 조금 잘라도 구도는 그대로)
 */
async function trimEdges(dataUrl: string, frac = 0.012): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const dx = Math.round(img.naturalWidth * frac);
  const dy = Math.round(img.naturalHeight * frac);
  const c = document.createElement("canvas");
  c.width = img.naturalWidth - dx * 2;
  c.height = img.naturalHeight - dy * 2;
  c.getContext("2d")!.drawImage(img, dx, dy, c.width, c.height, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.95);
}

/**
 * 사장님이 넣은 사진(blob:·data: 주소)을 JPEG data URL 로 바꾼다 (긴 변 max px).
 * blob: 주소는 저장하면 사라지므로 배너에 넣을 때도 이걸로 바꿔 둔다.
 */
export async function photoData(src: string, max = 2048, quality = 0.9): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

/** 사장님 사진에서 주인공만 오린 누끼 (트렌디 배치용, 크레딧 없음). 실패하면 null */
export async function callCutout(dataUrl: string): Promise<string | null> {
  try {
    const res = await fetch("/api/auto/cutout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: dataUrl }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; cutout?: string | null } | null;
    if (!res.ok || !data?.cutout) return null;
    return await shrinkCutout(data.cutout).catch(() => data.cutout ?? null);
  } catch {
    return null;
  }
}

/** 여러 장 시안의 가장자리를 다듬는다 (첫 장은 이미 다듬은 것) */
async function trimAll(first: string, all: string[] | undefined): Promise<string[] | undefined> {
  if (!all || all.length < 2) return undefined;
  return [first, ...(await Promise.all(all.slice(1).map((d) => trimEdges(d).catch(() => d))))];
}

/** 스타일 배경 그림 (서버가 fal.ai 로 만든다). count = 시안 장수 (같은 크레딧 안에서 최대 4장) */
export async function callImage(style: StyleId | CardImageId, orientation: Orientation, subject: string, palette: string[], mood: Mood, ticket?: string | null, industry = "", cutout = true, look: PhotoLook = "auto", count = 1): Promise<ImageResponse> {
  try {
    const safe = (v: string, n: number) => v.replace(/[^A-Za-z0-9 ,.'()-]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
    const clean = safe(subject, 120);
    const res = await fetch("/api/auto/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ style, orientation, subject: clean, industry: safe(industry, 60), palette, mood, ticket: ticket ?? undefined, cutout, look, count }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; images?: string[]; cutout?: string | null; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.image) return { kind: "error", message: data?.message ?? "사진을 만들지 못했어요." };
    const image = await trimEdges(data.image).catch(() => data.image!);
    return { kind: "ok", image, images: await trimAll(image, data.images), cutout: data.cutout ? await shrinkCutout(data.cutout).catch(() => data.cutout ?? null) : null };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

/**
 * 3D 마무리 렌더: 브라우저가 그린 3D 밑그림을 고급 3D 렌더로 다시 그린다 (/api/auto/finish).
 * auto = 시안을 고르자마자 알아서 부르는 요청 (새 디자인 쿠폰으로 무료일 때만 서버가 진행한다. 아니면 "skip").
 */
export type FinishResponse = { kind: "ok"; image: string } | { kind: "skip" } | { kind: "off" } | { kind: "error"; message: string };
export async function callFinish(input: { image: string; texts: string[]; aspect: string; style: string; industry: string; feature?: string; ticket?: string | null; auto?: boolean }): Promise<FinishResponse> {
  try {
    const res = await fetch("/api/auto/finish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...input, ticket: input.ticket ?? undefined, auto: Boolean(input.auto) }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (res.status === 409 && input.auto) return { kind: "skip" };
    if (!res.ok || !data?.ok || !data.image) return { kind: "error", message: data?.message ?? "완성하지 못했어요. 다시 시도해 주세요." };
    return { kind: "ok", image: data.image };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

export type DesignHero = { prompt: string; aspect: string; sig: string };
export type DesignResponse = { kind: "ok"; spec: import("./bannerSpec").BannerSpec; hero: DesignHero } | { kind: "off" } | { kind: "error"; message: string };
export type DesignFactsInput = { name: string; category: string; intro: string; phone: string; benefit: string; period: string; menus: { name: string; price: string }[] };

/** AI 아트디렉터에게 설계도 1장 받기 (방향: photo / event / proof) */
export async function callDesign(text: string, chosen: string, facts: DesignFactsInput, direction: "photo" | "event" | "proof", ticket?: string | null): Promise<DesignResponse> {
  try {
    const res = await fetch("/api/auto/design", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, chosen, facts, direction, ticket: ticket ?? undefined }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; spec?: import("./bannerSpec").BannerSpec; hero?: DesignHero; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.spec || !data.hero) return { kind: "error", message: data?.message ?? "디자인을 만들지 못했어요. 다시 시도해 주세요." };
    return { kind: "ok", spec: data.spec, hero: data.hero };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

/** 설계도의 사진 프롬프트(서명 포함)로 메인 사진 만들기 */
export async function callHero(hero: DesignHero, ticket?: string | null, look: PhotoLook = "auto", count = 1): Promise<ImageResponse> {
  try {
    const res = await fetch("/api/auto/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hero, ticket: ticket ?? undefined, look, count }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; images?: string[]; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.image) return { kind: "error", message: data?.message ?? "사진을 만들지 못했어요." };
    const image = await trimEdges(data.image).catch(() => data.image!);
    return { kind: "ok", image, images: await trimAll(image, data.images) };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

/** 시장 조사 결과 (서버 lib/auto/research.ts 의 Research 모양) */
export type MarketResearch = {
  summary: string;
  prices: { item: string; low: number; high: number; typical: number; count: number }[];
  programs: { name: string; outline: string }[];
  sources: { title: string; url: string }[];
  notes: string;
};
export type ResearchResponse = { kind: "ok"; research: MarketResearch } | { kind: "off" } | { kind: "error"; message: string };

/** 요청 문장에 시장 조사 부탁이 있는지 ("평균 가격", "주변 시세에 맞춰", "다른 데 참고해서" 등) */
const RESEARCH_RE = /시장\s*조사|평균\s*(가격|단가|시세|요금)|시세|주변\s*(가격|가게|매장|샵|업체)|근처\s*(가격|가게|매장|샵)|다른\s*(데|곳|가게|샵|업체|매장|집)[^.\n]{0,15}(참고|보고|처럼|어떻게|비슷)|경쟁\s*(업체|가게|매장)/;
export function wantsResearch(text: string): boolean {
  return RESEARCH_RE.test(text);
}

export async function callResearch(question: string, shop: { name: string; category: string; address: string }): Promise<ResearchResponse> {
  try {
    const res = await fetch("/api/auto/research", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, shop }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; research?: MarketResearch; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.research) return { kind: "error", message: data?.message ?? "시장 조사를 마치지 못했어요." };
    return { kind: "ok", research: data.research };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

const wonText = (n: number) => `${n.toLocaleString("ko-KR")}원`;
/** AI 담당자·아트디렉터에게 함께 보낼 조사 결과 글 (짧게) */
export function researchBlock(r: MarketResearch): string {
  const lines = r.prices.map((p) => `- ${p.item}: 보통 ${wonText(p.typical || p.low || p.high)} (${wonText(p.low || p.typical)}~${wonText(p.high || p.typical)}, ${p.count}곳)`);
  const progs = r.programs.map((p) => `- ${p.name}: ${p.outline}`);
  return `<market_research>\n${[r.summary, ...lines, ...progs].join("\n")}\n</market_research>`.slice(0, 900);
}

/** /api/auto/cards 응답 (서버 lib/auto/cards.ts 의 결과 모양) */
export type CardsAi = {
  /** 사진 느낌 (화면에서 고른 값, 사진 다시 만들 때도 같은 느낌) */
  look?: PhotoLook;
  shop: { name: string; category: string; phone: string; address: string; benefit: string; period: string; menus: { name: string; price: string }[] };
  /** 카드뉴스 용도 (tips·checklist·event·product·guide·notice·compare) */
  purpose?: string;
  /** 카드뉴스 테마 (card_note 등). 예전 세트는 trend_* */
  style: string;
  mood: Mood;
  industry: string;
  subject: string;
  label: string;
  /** 사장님이 고른 말투 (화면이 붙여 둔다, 문구 다시 쓰기에 같이 보냄) */
  tone?: string;
  /** 표지 제목 후보 (질문형·숫자형·반전형) */
  hooks?: { type: "question" | "number" | "reversal"; title: string; body: string }[];
  slides: { kind: "cover" | "content" | "cta"; title: string; body: string; points: string[]; tag?: string; checklist?: boolean; subject?: string }[];
  caption: string;
  hashtags: string[];
  notes: string;
};
export type CardsResponse = { kind: "ok"; result: CardsAi; ticket: string | null } | { kind: "off" } | { kind: "error"; message: string };

/** 카드뉴스 글 한 세트 (유료 요금제 전용, 200크레딧) */
export async function callCards(text: string, style: string, count: number, tone = "", purpose = ""): Promise<CardsResponse> {
  try {
    const res = await fetch("/api/auto/cards", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, style, count, tone, purpose }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: CardsAi; ticket?: string | null; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (res.status === 503) return { kind: "off" };
    if (!res.ok || !data?.ok || !data.result) return { kind: "error", message: data?.message ?? "카드뉴스 글을 만들지 못했어요." };
    return { kind: "ok", result: data.result, ticket: data.ticket ?? null };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

export type SlideTextRes = { kind: "ok"; slide: { title: string; body: string; points: string[] } } | { kind: "error"; message: string };

/** 카드뉴스 한 장 문구 다시 쓰기 (100크레딧) */
export async function callRewrite(slide: CardsAi["slides"][number], mode: "shorter" | "longer" | "fun", tone: string, facts: string): Promise<SlideTextRes> {
  try {
    const res = await fetch("/api/auto/cards/rewrite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slide: { kind: slide.kind, title: slide.title.slice(0, 40), body: slide.body.slice(0, 160), points: slide.points.slice(0, 6) }, mode, tone, facts: facts.slice(0, 600) }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; slide?: { title: string; body: string; points: string[] }; message?: string; credits?: number | null } | null;
    reportCredits(res, data);
    if (!res.ok || !data?.ok || !data.slide) return { kind: "error", message: data?.message ?? "문구를 다시 쓰지 못했어요." };
    return { kind: "ok", slide: data.slide };
  } catch {
    return { kind: "error", message: "인터넷 연결을 확인해 주세요." };
  }
}

export type ClarifyQuestion = { id: string; question: string; options: string[]; multi: boolean };

/** 만들기 전에 빠진 것만 묻기 (크레딧 없음). 실패하면 묻지 않고 바로 만든다 */
export async function callClarify(text: string, chosen: string, hasPhoto: boolean, hasMenuPhoto: boolean): Promise<{ ready: boolean; questions: ClarifyQuestion[] }> {
  try {
    const res = await fetch("/api/auto/clarify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1600), chosen, hasPhoto, hasMenuPhoto }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; ready?: boolean; questions?: ClarifyQuestion[] } | null;
    if (!res.ok || !data?.ok) return { ready: true, questions: [] };
    return { ready: Boolean(data.ready), questions: data.questions ?? [] };
  } catch {
    return { ready: true, questions: [] };
  }
}

/** 사진으로 입력 양식 채우기 (크레딧 없음). 실패하면 message */
export type FillResult = { name: string; industry: string; content: string; menus: { name: string; price: string }[]; benefit: string; period: string; phone: string; address: string };
export async function callFill(text: string, images: string[]): Promise<{ kind: "ok"; result: FillResult } | { kind: "error"; message: string }> {
  try {
    const res = await fetch("/api/auto/fill", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1600), images: images.slice(0, 4) }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: FillResult; message?: string } | null;
    if (!res.ok || !data?.ok || !data.result) return { kind: "error", message: data?.message ?? "사진을 읽지 못했어요. 다시 시도해 주세요." };
    return { kind: "ok", result: data.result };
  } catch {
    return { kind: "error", message: "연결이 끊겼습니다. 다시 시도해주세요 다시 시도해 주세요." };
  }
}

/** 사진 편집기 (2026-11-20 P-030): 사진 한 장 + 도구 → 바꾼 사진 data URL. 크레딧 알림은 reportCredits 로 */
export type PhotoToolId = "cut" | "sharp" | "studio";
export async function callPhoto(dataUrl: string, tool: PhotoToolId): Promise<{ ok: true; image: string } | { ok: false; message: string }> {
  try {
    const res = await fetch("/api/auto/photo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: dataUrl, tool }) });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; credits?: number | null; message?: string } | null;
    reportCredits(res, data);
    if (!res.ok || !data?.image) return { ok: false, message: typeof data?.message === "string" ? data.message.slice(0, 120) : "사진을 바꾸지 못했어요." };
    return { ok: true, image: data.image };
  } catch {
    return { ok: false, message: "연결이 끊겼습니다. 다시 시도해주세요 다시 시도해 주세요." };
  }
}
