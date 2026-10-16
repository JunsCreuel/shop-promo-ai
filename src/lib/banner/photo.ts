import "server-only";
import { publicUrl } from "@/lib/firebase/storage";

/**
 * 배너 배경 사진 읽기 (서버 전용).
 *
 * - 사진 주소는 가게 문서의 url 을 믿지 않고, 확인된 저장소 경로(shops/{shopId}/photos/...)로
 *   우리 버킷 주소를 다시 만든다 (src/lib/firebase/storage.ts 의 publicUrl). 다른 곳으로 요청이 새지 않는다.
 * - 크기 제한(8MB)과 시간 제한(5초)을 둔다. 실패하면 사진 없이 그린다 (null).
 * - PNG·JPEG 만 쓴다 (next/og 가 확실히 그리는 형식).
 */

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 5_000;

/** 파일 앞부분으로 형식을 확인한다 (확장자·Content-Type 을 믿지 않음) */
export function sniffImageType(bytes: Uint8Array): "image/png" | "image/jpeg" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}

/** 응답 본문을 최대 maxBytes 까지만 읽는다. 넘으면 null. */
async function readCapped(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return null;
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** 저장소 경로의 사진 → "data:image/...;base64,..." (못 읽으면 null) */
export async function loadPhotoDataUri(storagePath: string): Promise<string | null> {
  try {
    const response = await fetch(publicUrl(storagePath), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const bytes = await readCapped(response, MAX_PHOTO_BYTES);
    if (!bytes) return null;
    const type = sniffImageType(bytes);
    if (!type) return null;
    return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    // 경로는 가게 데이터라 로그에 남기지 않는다
    console.warn("[banner] 배경 사진을 읽지 못해서 사진 없이 그려요.");
    return null;
  }
}
