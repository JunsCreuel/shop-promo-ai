import type { ReelMedia } from "./drawReel";

/** 올린 사진 · 영상 하나 = 장면 하나 */
export type Clip = {
  id: string;
  url: string;
  thumb: string;
  media: ReelMedia;
  /** 무엇이 찍혔는지 (글을 쓸 때만 쓰고 화면에는 나오지 않음) */
  shot: string;
  label: string;
  caption: string;
  seconds: number;
};

const TW = 108;
const TH = 192;

export function thumbOf(el: HTMLImageElement | HTMLVideoElement, w: number, h: number): string {
  const c = document.createElement("canvas");
  c.width = TW;
  c.height = TH;
  const s = Math.max(TW / w, TH / h);
  c.getContext("2d")?.drawImage(el, (TW - w * s) / 2, (TH - h * s) / 2, w * s, h * s);
  return c.toDataURL("image/jpeg", 0.8);
}

async function readPhoto(url: string): Promise<[ReelMedia, string]> {
  const el = new Image();
  el.src = url;
  await el.decode();
  return [{ kind: "photo", el }, thumbOf(el, el.naturalWidth, el.naturalHeight)];
}

async function readVideo(url: string): Promise<[ReelMedia, string]> {
  const el = document.createElement("video");
  el.muted = true;
  el.playsInline = true;
  el.preload = "auto";
  el.src = url;
  await new Promise<void>((ok, fail) => {
    const timer = setTimeout(() => fail(new Error("timeout")), 20_000);
    el.onloadeddata = () => {
      clearTimeout(timer);
      ok();
    };
    el.onerror = () => {
      clearTimeout(timer);
      fail(new Error("video"));
    };
  });
  // 길이를 적지 않은 녹화 파일이면 끝은 브라우저가 막는다
  const length = Number.isFinite(el.duration) ? el.duration : 3600;
  return [{ kind: "video", el, at: 0, length }, thumbOf(el, el.videoWidth, el.videoHeight)];
}

/** 주소의 사진 · 영상을 연다 (열 수 없으면 오류) */
export const openMedia = (url: string, video: boolean) => (video ? readVideo(url) : readPhoto(url));

/** 처음 길이: 사진 3초, 영상은 5초까지 (글을 채우면 자막 길이에 맞춰 바뀐다) */
export const firstSeconds = (m: ReelMedia) => (m.kind === "photo" ? 3 : Math.max(1, Math.min(5, Math.floor(m.length * 2) / 2)));

/** 열 수 없는 파일이면 null */
export async function readClip(file: File): Promise<Clip | null> {
  const url = URL.createObjectURL(file);
  try {
    const [media, thumb] = await openMedia(url, file.type.startsWith("video/"));
    return { id: crypto.randomUUID(), url, thumb, media, shot: "", label: "", caption: "", seconds: firstSeconds(media) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}
