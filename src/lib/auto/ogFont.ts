import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** next/og 로 글자를 그릴 때 쓰는 글꼴 (woff2 는 읽지 못해 woff 로 둔다). 쓰는 주소는 next.config 의 outputFileTracingIncludes 에도 적는다 */
export const OG_FONTS = {
  maruburi: "MaruBuriBold.woff",
  nanumsquare: "NanumSquareNeoHeavy.woff",
  gmarket: "GmarketSansBold.woff",
} as const;
export type OgFont = keyof typeof OG_FONTS;

const loaded = new Map<OgFont, Promise<ArrayBuffer>>();

export function loadOgFont(id: OgFont): Promise<ArrayBuffer> {
  const have = loaded.get(id);
  if (have) return have;
  const p = readFile(path.join(process.cwd(), "src/app/fonts", OG_FONTS[id])).then((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  loaded.set(id, p);
  p.catch(() => loaded.delete(id));
  return p;
}
