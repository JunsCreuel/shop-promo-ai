/**
 * 무료 체험 QR 배지 자리 (2026-11-25). 서버(lib/auto/freeMark.tsx)와 화면 다운로드(banner-editor/watermark.ts)가 같이 쓴다.
 * QR 이 여는 주소 = 첫 화면 ?from=qr (퍼널 "QR로 들어옴").
 */

export const FREE_MAX = 1600;
export const QR_PATH = "/?from=qr";
export const BADGE_TEXT = "PROMO로 만들었어요";

/** 오른쪽 아래 배지 (QR = 짧은 변의 17% — 휴대폰으로 찍히는 크기) */
export function badgeBox(w: number, h: number) {
  const short = Math.min(w, h);
  const qr = Math.round(short * 0.17);
  const pad = Math.max(6, Math.round(qr * 0.08));
  const font = Math.max(11, Math.round(qr * 0.095));
  const gap = Math.max(3, Math.round(pad * 0.5));
  const bw = qr + pad * 2;
  const bh = pad + qr + gap + Math.round(font * 1.3) + pad;
  const margin = Math.round(short * 0.03);
  return { x: w - margin - bw, y: h - margin - bh, bw, bh, qr, pad, font, gap };
}
