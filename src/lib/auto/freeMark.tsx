import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";

/**
 * 무료 체험 그림에 서버가 표시를 박는다 (2026-11-25 사용자 "그 3가지대로 진행" — 멘토링 "무료 체험을 캡처해 다른 AI 로 복제").
 * 예전에는 서버가 깨끗한 원본을 주고 화면이 워터마크를 얹기만 해서, 그림을 오른쪽 클릭으로 저장하면 원본이 그대로 나갔다.
 * 이제 무료 체험이면 서버가 돌려주기 전에 긴 변을 1600px 로 줄이고 가운데에 비스듬한 "PROMO." 를 박는다.
 * (오른쪽 아래 QR 배지는 2026-11-25 넣었다가 같은 날 뺌 — 사용자 "qr 빼도 돼")
 * 글자는 next/og 로 그린다 (서버에 글꼴이 없어서 — lib/banner/render.tsx 와 같은 방식).
 */

export const FREE_MAX = 1600;

const GMARKET_BOLD = path.join(process.cwd(), "src/app/fonts/GmarketSansBold.woff");

let fontPromise: Promise<ArrayBuffer> | null = null;
function loadFont() {
  fontPromise ??= readFile(GMARKET_BOLD)
    .then((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
    .catch((err) => {
      fontPromise = null;
      throw err;
    });
  return fontPromise;
}

function Overlay({ w, h }: { w: number; h: number }) {
  return (
    <div
      style={{
        width: w,
        height: h,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          transform: "rotate(-24deg)",
          fontFamily: "Gmarket",
          fontSize: Math.round(w * 0.14),
          color: "rgba(255,255,255,0.45)",
          textShadow: "0 2px 10px rgba(0,0,0,0.25)",
        }}
      >
        PROMO<span style={{ color: "rgba(243,112,33,0.75)" }}>.</span>
      </div>
    </div>
  );
}

/** 무료 체험용 그림으로 바꾼다. 실패하면 오류를 던진다 (무료 체험에 깨끗한 원본을 대신 주지 않는다) */
export async function freeMark(dataUrl: string): Promise<string> {
  const m = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("free_mark_image");
  const base = await sharp(Buffer.from(m[1], "base64"))
    .resize({ width: FREE_MAX, height: FREE_MAX, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = base.info;
  const overlay = Buffer.from(
    await new ImageResponse(<Overlay w={w} h={h} />, {
      width: w,
      height: h,
      fonts: [{ name: "Gmarket", data: await loadFont(), weight: 700, style: "normal" }],
    }).arrayBuffer(),
  );
  const out = await sharp(base.data)
    .composite([{ input: overlay, left: 0, top: 0 }])
    .jpeg({ quality: 88 })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}
