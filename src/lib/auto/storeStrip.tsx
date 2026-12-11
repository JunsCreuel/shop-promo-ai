import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { logoBandRatio, plainBottom, prepLogo, shrinkAbove } from "./logoStrip";
import { storeLine, type StoreInfo } from "./storeInfo";

/**
 * 매장 정보 띠: 본사 시안 한 장 → 매장마다 맨 아래 띠에 그 매장 이름 · 전화 · 주소(+ 로고)만 바꿔 붙인 매장판.
 * 아래 로고 줄(logoStrip.ts)과 같은 원리 — 그림 AI 를 다시 부르지 않으니 매장 수와 상관없이 그림 비용 0원, 글자는 코드로 써서 틀리지 않는다.
 * 띠 자리: 원본이 맨 아래를 비워 뒀으면(logoBandLine 으로 그린 그림) 그 높이 그대로, 아니면 포스터를 같은 비율로 줄여 위에 두고 띠를 새로 만든다(글을 덮지 않음).
 * 글자는 next/og 로 그린다 (서버에 글꼴이 없어서 — lib/banner/render.tsx 와 같은 Pretendard).
 */

const FONT_DIR = path.join(process.cwd(), "node_modules/pretendard/dist/public/static");
let fontsPromise: Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> | null = null;
const toAb = (b: Buffer) =>
  b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
function loadFonts() {
  fontsPromise ??= Promise.all([
    readFile(path.join(FONT_DIR, "Pretendard-Regular.otf")),
    readFile(path.join(FONT_DIR, "Pretendard-Bold.otf")),
  ])
    .then(([regular, bold]) => ({ regular: toAb(regular), bold: toAb(bold) }))
    .catch((err) => {
      fontsPromise = null;
      throw err;
    });
  return fontsPromise;
}

/** 매장 띠는 로고 줄보다 조금 두껍게 (이름 한 줄 + 연락처 한 줄) */
export function storeBandRatio(w: number, h: number): number {
  return Math.min(0.2, logoBandRatio(w, h) * 1.35);
}

/** 원본(시안 그림 버퍼) 한 장에 매장 한 곳의 띠를 붙인 JPEG */
export async function pasteStore(
  src: Buffer,
  store: StoreInfo,
  logo?: Buffer | null,
): Promise<Buffer> {
  const meta = await sharp(src).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  if (!W || !H) throw new Error("bad image");
  const want = Math.round(H * storeBandRatio(W, H));
  const plain = await plainBottom(src, W, H, want);
  const fits = plain >= want * 0.8;
  const bandH = fits ? Math.min(want * 2, plain + Math.round(H * 0.002)) : want;
  const top = H - bandH;
  // 띠 색: 비워 둔 띠면 그 띠의 평균, 아니면 포스터 맨 아래 가장자리 색 (띠 자리 평균은 글 · 그림이 섞여 탁해짐)
  const edge = Math.max(2, Math.round(H * 0.015));
  const st = await sharp(src)
    .extract(
      fits
        ? { left: 0, top, width: W, height: bandH }
        : { left: 0, top: H - edge * 3, width: W, height: edge * 2 },
    )
    .stats();
  const { r, g, b } = fits
    ? {
        r: Math.round(st.channels[0].mean),
        g: Math.round(st.channels[1].mean),
        b: Math.round(st.channels[2].mean),
      }
    : st.dominant;
  const base = fits ? src : await shrinkAbove(src, W, H, bandH, { r, g, b });
  const dark = r * 0.299 + g * 0.587 + b * 0.114 < 140;
  const ink = dark ? "#ffffff" : "#1f1f1f";
  const sub = dark ? "rgba(255,255,255,0.82)" : "rgba(31,31,31,0.78)";
  const unit = Math.min(bandH, Math.round(want * 1.2));
  const nameSize = Math.round(unit * 0.3);
  const lineSize = Math.round(unit * 0.2);
  const pad = Math.round(W * 0.05);
  const lg = logo ? await prepLogo(logo) : null;
  const logoH = Math.round(unit * 0.5);
  const logoW = lg ? Math.min(Math.round((lg.w * logoH) / lg.h), Math.round(W * 0.25)) : 0;
  const logoSrc = lg
    ? `data:image/png;base64,${(await sharp(lg.buf).resize(logoW, logoH, { fit: "inside" }).png().toBuffer()).toString("base64")}`
    : "";
  const contact = storeLine(store);
  const fonts = await loadFonts();
  const png = await new ImageResponse(
    <div
      style={{
        width: W,
        height: bandH,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: `0 ${pad}px`,
        background: `rgb(${r},${g},${b})`,
      }}
    >
      {logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/og 안 그림
        <img
          src={logoSrc}
          width={logoW}
          height={logoH}
          style={{ marginRight: Math.round(unit * 0.28), objectFit: "contain" }}
        />
      ) : null}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: logoSrc ? "flex-start" : "center",
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Pretendard",
            fontWeight: 700,
            fontSize: nameSize,
            color: ink,
            lineHeight: 1.2,
            letterSpacing: -0.5,
          }}
        >
          {store.name}
        </div>
        {contact ? (
          <div
            style={{
              display: "flex",
              fontFamily: "Pretendard",
              fontWeight: 400,
              fontSize: lineSize,
              color: sub,
              lineHeight: 1.35,
              marginTop: Math.round(unit * 0.04),
            }}
          >
            {contact}
          </div>
        ) : null}
      </div>
    </div>,
    {
      width: W,
      height: bandH,
      fonts: [
        { name: "Pretendard", data: fonts.regular, weight: 400, style: "normal" },
        { name: "Pretendard", data: fonts.bold, weight: 700, style: "normal" },
      ],
    },
  ).arrayBuffer();
  return sharp(base)
    .composite([{ input: Buffer.from(png), left: 0, top }])
    .jpeg({ quality: 92 })
    .toBuffer();
}
