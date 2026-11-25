/**
 * 무료 체험 워터마크 (CLAUDE.md 요금제: 체험 저장 화질 = 미리보기(워터마크)).
 * - 화면: WATERMARK_BG 를 결과·편집기 캔버스 위에 겹친다 (누르는 데 방해 안 되게 pointer-events 없음)
 * - 내려받기: addWatermark 로 파일에 비스듬한 PROMO 로고(끝 점만 주황)를 띄엄띄엄 넣고, 긴 변을 1600px 로 줄인다
 * 그리기가 브라우저에서 일어나서 완벽한 복제 방지는 아니다. 유료 요금제로 넘어가게 하는 표시가 목적.
 * 2026-11-25: 오른쪽 아래에 "PROMO로 만들었어요" + QR 배지도 넣는다 (캡처해서 돌려도 PROMO 가 알려지게).
 * 새 홍보물(FullResults)은 서버가 같은 표시를 박아서 주므로 여기를 거치지 않는다 (lib/auto/freeMark.tsx).
 */
import QRCode from "qrcode";
import { BADGE_TEXT, QR_PATH, badgeBox } from "@/lib/auto/freeMarkLayout";

const DOT = "#f37021";
const PREVIEW_MAX = 1600;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="220"><text x="70" y="125" transform="rotate(-24 150 110)" font-family="sans-serif" font-size="26" font-weight="800" fill="rgba(255,255,255,0.5)" stroke="rgba(0,0,0,0.22)" stroke-width="0.8">PROMO<tspan fill="${DOT}" fill-opacity="0.75">.</tspan></text></svg>`;
export const WATERMARK_BG = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

export async function addWatermark(blob: Blob, mime: "image/jpeg" | "image/png"): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, PREVIEW_MAX / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();

  const fs = Math.max(20, Math.round(Math.min(c.width, c.height) / 11));
  g.save();
  g.font = `800 ${fs}px sans-serif`;
  g.textBaseline = "middle";
  g.strokeStyle = "rgba(0,0,0,0.3)";
  g.lineWidth = Math.max(1, fs / 24);
  g.translate(c.width / 2, c.height / 2);
  g.rotate((-24 * Math.PI) / 180);
  const parts = [
    ["PROMO", "rgba(255,255,255,0.5)"],
    [".", "rgba(243,112,33,0.75)"],
  ] as const;
  const logoW = parts.reduce((n, [t]) => n + g.measureText(t).width, 0);
  const w = logoW + fs * 4;
  const h = fs * 4.5;
  const span = Math.hypot(c.width, c.height);
  for (let y = -span / 2; y < span / 2; y += h) {
    const shift = (Math.round(y / h) % 2) * (w / 2);
    for (let x = -span / 2 - w + shift; x < span / 2; x += w) {
      let cx = x;
      for (const [t, color] of parts) {
        g.strokeText(t, cx, y);
        g.fillStyle = color;
        g.fillText(t, cx, y);
        cx += g.measureText(t).width;
      }
    }
  }
  g.restore();
  await drawQrBadge(g, c.width, c.height);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("watermark"))), mime, 0.9));
}

/** 오른쪽 아래 "PROMO로 만들었어요" + QR 배지 (서버 lib/auto/freeMark.tsx 와 같은 자리·크기, 2026-11-25) */
async function drawQrBadge(g: CanvasRenderingContext2D, w: number, h: number) {
  const b = badgeBox(w, h);
  g.save();
  g.shadowColor = "rgba(0,0,0,0.18)";
  g.shadowBlur = 8;
  g.shadowOffsetY = 2;
  g.fillStyle = "rgba(255,255,255,0.96)";
  g.beginPath();
  if (typeof g.roundRect === "function") g.roundRect(b.x, b.y, b.bw, b.bh, Math.round(b.pad * 1.2));
  else g.rect(b.x, b.y, b.bw, b.bh);
  g.fill();
  g.restore();

  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, `${location.origin}${QR_PATH}`, { errorCorrectionLevel: "M", margin: 1, width: b.qr, color: { dark: "#111111ff", light: "#ffffffff" } });
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(qr, b.x + b.pad, b.y + b.pad, b.qr, b.qr);
  g.restore();

  g.save();
  g.font = `700 ${b.font}px "Pretendard Variable", Pretendard, sans-serif`;
  g.fillStyle = "#1f1f1f";
  g.textAlign = "center";
  g.textBaseline = "top";
  g.fillText(BADGE_TEXT, b.x + b.bw / 2, b.y + b.pad + b.qr + b.gap, b.bw - 4);
  g.restore();
}
