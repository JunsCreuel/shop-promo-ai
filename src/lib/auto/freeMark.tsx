import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import sharp from "sharp";
import { BADGE_TEXT, FREE_MAX, QR_PATH, badgeBox } from "./freeMarkLayout";

/**
 * 무료 체험 그림에 서버가 표시를 박는다 (2026-11-25 사용자 "그 3가지대로 진행" — 멘토링 "무료 체험을 캡처해 다른 AI 로 복제").
 * 예전에는 서버가 깨끗한 원본을 주고 화면이 워터마크를 얹기만 해서, 그림을 오른쪽 클릭으로 저장하면 원본이 그대로 나갔다.
 * 이제 무료 체험이면 서버가 돌려주기 전에:
 *   1) 긴 변을 1600px 로 줄이고  2) 가운데 비스듬한 "PROMO."  3) 오른쪽 아래 "PROMO로 만들었어요" + QR(첫 화면, from=qr) 배지
 * 캡처해서 돌려도 QR 이 따라가 PROMO 가 알려진다 (전략 문서 발표 전 할 일 5번).
 * 글자는 next/og 로 그린다 (서버에 한글 글꼴이 없어서 — lib/banner/render.tsx 와 같은 방식). QR 은 그림이라 sharp 로 붙인다.
 */

const PRETENDARD_BOLD = path.join(process.cwd(), "node_modules/pretendard/dist/public/static/Pretendard-Bold.otf");
const GMARKET_BOLD = path.join(process.cwd(), "src/app/fonts/GmarketSansBold.woff");

function toArrayBuffer(b: Buffer): ArrayBuffer {
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

let fontsPromise: Promise<{ pretendard: ArrayBuffer; gmarket: ArrayBuffer }> | null = null;
function loadFonts() {
  fontsPromise ??= Promise.all([readFile(PRETENDARD_BOLD), readFile(GMARKET_BOLD)])
    .then(([p, g]) => ({ pretendard: toArrayBuffer(p), gmarket: toArrayBuffer(g) }))
    .catch((err) => {
      fontsPromise = null;
      throw err;
    });
  return fontsPromise;
}

function Overlay({ w, h }: { w: number; h: number }) {
  const b = badgeBox(w, h);
  return (
    <div style={{ width: w, height: h, display: "flex", position: "relative" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, display: "flex", alignItems: "center", justifyContent: "center" }}>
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
      <div
        style={{
          position: "absolute",
          left: b.x,
          top: b.y,
          width: b.bw,
          height: b.bh,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          backgroundColor: "rgba(255,255,255,0.96)",
          borderRadius: Math.round(b.pad * 1.2),
          boxShadow: "0 2px 8px rgba(0,0,0,0.18)",
        }}
      >
        <div style={{ width: b.qr, height: b.qr, marginTop: b.pad, display: "flex" }} />
        <div style={{ marginTop: b.gap, display: "flex", fontFamily: "Pretendard", fontWeight: 700, fontSize: b.font, color: "#1f1f1f", whiteSpace: "nowrap" }}>{BADGE_TEXT}</div>
      </div>
    </div>
  );
}

/**
 * 무료 체험용 그림으로 바꾼다. 실패하면 오류를 던진다 (무료 체험에 깨끗한 원본을 대신 주지 않는다).
 * @param origin 우리 주소 (QR 이 여는 곳)
 */
export async function freeMark(dataUrl: string, origin: string): Promise<string> {
  const m = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("free_mark_image");
  const base = await sharp(Buffer.from(m[1], "base64"))
    .resize({ width: FREE_MAX, height: FREE_MAX, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = base.info;
  const b = badgeBox(w, h);
  const [fonts, qrRaw] = await Promise.all([
    loadFonts(),
    QRCode.toBuffer(`${origin}${QR_PATH}`, { type: "png", errorCorrectionLevel: "M", margin: 1, width: b.qr, color: { dark: "#111111ff", light: "#ffffffff" } }),
  ]);
  const overlay = Buffer.from(
    await new ImageResponse(<Overlay w={w} h={h} />, {
      width: w,
      height: h,
      fonts: [
        { name: "Pretendard", data: fonts.pretendard, weight: 700, style: "normal" },
        { name: "Gmarket", data: fonts.gmarket, weight: 700, style: "normal" },
      ],
    }).arrayBuffer(),
  );
  const qr = await sharp(qrRaw).resize(b.qr, b.qr, { kernel: "nearest" }).png().toBuffer();
  const out = await sharp(base.data)
    .composite([
      { input: overlay, left: 0, top: 0 },
      { input: qr, left: b.x + b.pad, top: b.y + b.pad },
    ])
    .jpeg({ quality: 88 })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}
