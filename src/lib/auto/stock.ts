import "server-only";
import sharp from "sharp";

/**
 * 스톡 사진 찾기 (2026-11-18 사진 조건 시험 C, 관리자 시험 화면에서만).
 * 사용자 지적 "생성해 주는 사진 자체가 너무 AI 스럽다" → 관련된 진짜 사진을 가져와 주인공으로 쓰면 어떤지 본다.
 * Pexels API (무료, 상업 사용 가능·출처 표기 필수 아님 — 다만 API 안내는 "Pexels 사진" 링크를 보여 달라고 한다, 손님 흐름에 넣기 전에 약관 다시 확인).
 * 키는 콘솔 환경 변수 PEXELS_API_KEY (없으면 꺼짐). 그림 주소는 images.pexels.com 만 받는다 (서버가 아무 주소나 받으러 가지 않게).
 * 화면 보안 규칙(img-src)이 바깥 그림을 막으므로 서버가 받아 data URL 로 넘긴다.
 */

const API = "https://api.pexels.com/v1";
const IMG_HOST = "images.pexels.com";

export type StockPhoto = { id: number; thumb: string; alt: string; photographer: string; page: string };
type PexelsPhoto = { id?: number; alt?: string; url?: string; photographer?: string; src?: { medium?: string; large?: string; large2x?: string } };

export function isStockConfigured(): boolean {
  return Boolean(process.env.PEXELS_API_KEY);
}

async function api<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: process.env.PEXELS_API_KEY ?? "" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw Object.assign(new Error("pexels"), { status: res.status });
  return (await res.json()) as T;
}

/** images.pexels.com 그림만 받아 긴 변 max 의 JPEG data URL 로 */
async function fetchImage(url: string | undefined, max: number): Promise<string | null> {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.hostname !== IMG_HOST) return null;
  const res = await fetch(u, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 25_000_000) return null;
  const jpg = await sharp(buf).rotate().resize({ width: max, height: max, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  return `data:image/jpeg;base64,${jpg.toString("base64")}`;
}

/** 영어 낱말로 찾아 후보 몇 장 (작은 그림) */
export async function searchStock(query: string, count = 8): Promise<StockPhoto[]> {
  const q = query.replace(/[^\p{L}\p{N} ,'-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!q) return [];
  const data = await api<{ photos?: PexelsPhoto[] }>(`/search?query=${encodeURIComponent(q)}&per_page=${count}`);
  const photos = (data.photos ?? []).filter((p) => typeof p.id === "number").slice(0, count);
  const out = await Promise.all(
    photos.map(async (p) => {
      const thumb = await fetchImage(p.src?.medium, 360).catch(() => null);
      return thumb ? { id: p.id as number, thumb, alt: (p.alt ?? "").slice(0, 120), photographer: (p.photographer ?? "").slice(0, 60), page: p.url ?? "" } : null;
    }),
  );
  return out.filter((x): x is StockPhoto => Boolean(x));
}

/** 고른 사진 한 장 (긴 변 2000px) */
export async function stockPhoto(id: number): Promise<string | null> {
  const p = await api<PexelsPhoto>(`/photos/${Math.trunc(id)}`);
  return fetchImage(p.src?.large2x ?? p.src?.large, 2000);
}
