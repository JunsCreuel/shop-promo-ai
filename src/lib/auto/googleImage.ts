import "server-only";
import { applicationDefault } from "firebase-admin/app";
import { getProjectId } from "@/lib/env";

/**
 * 그림 AI 를 fal 을 거치지 않고 구글(Vertex AI)에 바로 (2026-11-25 사용자 "구글 직접 연결 진행해 줘").
 * 같은 모델(나노 바나나 프로 = gemini-3-pro-image)을 구글 값으로: fal 은 장당 $0.15, 구글은 2K 그림 출력 $0.134 + 입력·생각 토큰.
 * 인증 = 서버의 기본 구글 계정(App Hosting 서비스 계정) — 키를 따로 두지 않는다. 새 패키지 없이 REST 로 부른다.
 * 쓰려면 콘솔에서 한 번: Vertex AI API 켜기 + App Hosting 서비스 계정에 "Vertex AI 사용자" 역할.
 * 실패하면 부르는 쪽(fullRender render)이 fal 로 그린다 (그동안 손님 주문은 그대로).
 */
export const GOOGLE_IMAGE_MODEL = "gemini-3-pro-image-preview";
const LOCATION = "global";
const TIMEOUT_MS = 75_000;

/** 2026-11 구글 가격표 (100만 토큰당 달러): 입력(글·그림) $2, 출력 글·생각 $12, 출력 그림 $120 (1K·2K 한 장 1120 토큰 = $0.134) */
const USD_PER_MTOK = { input: 2, textOut: 12, imageOut: 120 } as const;

type Part = { text?: string; thought?: boolean; inlineData?: { mimeType?: string; data?: string } };
export type GoogleUsage = {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  candidatesTokensDetails?: { modality?: string; tokenCount?: number }[];
};
export type GoogleImageResponse = { candidates?: { finishReason?: string; content?: { parts?: Part[] } }[]; usageMetadata?: GoogleUsage };

/** 요청 본문: 그림(data URL)들 먼저, 지시문 마지막 */
export function googleImageBody(prompt: string, images: string[], aspect: string) {
  const parts: Part[] = images.map((d) => {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(d);
    if (!m) throw new Error("image");
    return { inlineData: { mimeType: m[1], data: m[2] } };
  });
  parts.push({ text: prompt });
  return {
    contents: [{ role: "user", parts }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"], candidateCount: 1, imageConfig: { aspectRatio: aspect, imageSize: "2K" } },
  };
}

/** 응답에서 마지막 그림 (생각 중에 그린 시험 그림은 건너뜀). 없으면 null */
export function pickGoogleImage(res: GoogleImageResponse): Buffer | null {
  const parts = res.candidates?.[0]?.content?.parts ?? [];
  const img = parts.filter((p) => !p.thought && p.inlineData?.data).at(-1);
  return img?.inlineData?.data ? Buffer.from(img.inlineData.data, "base64") : null;
}

/** 토큰으로 원가 (달러). 출력 내역이 없으면 출력은 모두 그림 값으로 (비싼 쪽) */
export function googleImageCostUsd(u: GoogleUsage): number {
  const out = u.candidatesTokenCount ?? 0;
  const image = u.candidatesTokensDetails?.find((d) => d.modality === "IMAGE")?.tokenCount ?? out;
  const text = Math.max(0, out - image) + (u.thoughtsTokenCount ?? 0);
  return ((u.promptTokenCount ?? 0) * USD_PER_MTOK.input + text * USD_PER_MTOK.textOut + image * USD_PER_MTOK.imageOut) / 1_000_000;
}

let token: { value: string; until: number } | null = null;
async function accessToken(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const t = await applicationDefault().getAccessToken();
  token = { value: t.access_token, until: Date.now() + Math.max(60, (t.expires_in ?? 3600) - 120) * 1000 };
  return token.value;
}

export class GoogleImageError extends Error {
  constructor(
    message: string,
    /** 권한·API 꺼짐·모델 없음처럼 다시 해도 안 되는 실패 (한동안 fal 로만) */
    readonly lasting: boolean,
  ) {
    super(message);
  }
}

/** 그림 한 장 (구글). 실패하면 GoogleImageError */
export async function googleImage(prompt: string, images: string[], aspect: string): Promise<{ image: Buffer; usage: GoogleUsage }> {
  const url = `https://aiplatform.googleapis.com/v1/projects/${getProjectId()}/locations/${LOCATION}/publishers/google/models/${GOOGLE_IMAGE_MODEL}:generateContent`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
      body: JSON.stringify(googleImageBody(prompt, images, aspect)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new GoogleImageError(`network ${(e as Error).name ?? ""}`, false);
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 160).replace(/\s+/g, " ");
    throw new GoogleImageError(`http ${res.status} ${detail}`, res.status === 401 || res.status === 403 || res.status === 404);
  }
  const data = (await res.json()) as GoogleImageResponse;
  const image = pickGoogleImage(data);
  if (!image) throw new GoogleImageError(`no image (${data.candidates?.[0]?.finishReason ?? "?"})`, false);
  return { image, usage: data.usageMetadata ?? {} };
}
