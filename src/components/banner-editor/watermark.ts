/**
 * 무료 체험 워터마크 (CLAUDE.md 요금제: 체험 저장 화질 = 미리보기(워터마크)).
 * - 화면: WATERMARK_BG 를 결과·편집기 캔버스 위에 겹친다 (누르는 데 방해 안 되게 pointer-events 없음)
 * - 내려받기: addWatermark 로 파일에 비스듬한 "PROMO.AI 미리보기" 글자를 반복해 넣고, 긴 변을 1600px 로 줄인다
 * 그리기가 브라우저에서 일어나서 완벽한 복제 방지는 아니다. 유료 요금제로 넘어가게 하는 표시가 목적.
 */

const LABEL = "PROMO.AI 미리보기";
const PREVIEW_MAX = 1600;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="180"><text x="20" y="110" transform="rotate(-24 130 90)" font-family="sans-serif" font-size="20" font-weight="700" fill="rgba(255,255,255,0.55)" stroke="rgba(0,0,0,0.28)" stroke-width="0.8">${LABEL}</text></svg>`;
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

  const fs = Math.max(18, Math.round(Math.min(c.width, c.height) / 14));
  g.save();
  g.font = `700 ${fs}px sans-serif`;
  g.textBaseline = "middle";
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.strokeStyle = "rgba(0,0,0,0.3)";
  g.lineWidth = Math.max(1, fs / 24);
  g.translate(c.width / 2, c.height / 2);
  g.rotate((-24 * Math.PI) / 180);
  const w = g.measureText(LABEL).width + fs * 2;
  const h = fs * 3.2;
  const span = Math.hypot(c.width, c.height);
  for (let y = -span / 2; y < span / 2; y += h) {
    const shift = (Math.round(y / h) % 2) * (w / 2);
    for (let x = -span / 2 - w + shift; x < span / 2; x += w) {
      g.strokeText(LABEL, x, y);
      g.fillText(LABEL, x, y);
    }
  }
  g.restore();

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("watermark"))), mime, 0.9));
}
