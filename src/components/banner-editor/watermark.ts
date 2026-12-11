/**
 * 무료 체험 워터마크 (CLAUDE.md 요금제: 체험 저장 화질 = 미리보기(워터마크)).
 * - 화면: WATERMARK_BG 를 결과·편집기 캔버스 위에 겹친다 (누르는 데 방해 안 되게 pointer-events 없음)
 * - 내려받기: addWatermark 로 파일에 비스듬한 PROMO 로고(끝 점만 주황)를 띄엄띄엄 넣고, 긴 변을 1600px 로 줄인다
 * 그리기가 브라우저에서 일어나서 완벽한 복제 방지는 아니다. 유료 요금제로 넘어가게 하는 표시가 목적.
 * 새 홍보물(FullResults)은 2026-11-25 부터 서버가 표시를 박아서 주므로 여기를 거치지 않는다 (lib/auto/freeMark.tsx).
 */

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

  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("watermark"))), mime, 0.9),
  );
}
