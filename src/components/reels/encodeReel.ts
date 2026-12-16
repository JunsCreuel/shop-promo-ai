import { muxMp4, type Mp4Sample } from "@/lib/reels/mp4";
import { cutAt, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { mixSound, type SoundPart } from "./mixSound";
import { FPS, H, W, clipTime, drawEdit, loadReelFont, type Accent, type ReelMedia } from "./drawReel";

/** 이 컴퓨터에서 바로 MP4(H.264 · 1080×1920 · 30fps, 소리 조각이 있으면 AAC)를 만든다. 사진 · 영상은 이 컴퓨터를 떠나지 않는다 */
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];
const BITRATE = 10_000_000;

async function pickConfig(scale: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of CODECS) {
    const config: VideoEncoderConfig = { codec, width: W * scale, height: H * scale, bitrate: BITRATE * scale * scale, framerate: FPS, avc: { format: "avc" } };
    const ok = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (ok?.supported) return config;
  }
  return null;
}

/**
 * 영상 조각을 time 의 화면으로 옮긴다. seeked 만 기다리면 캔버스가 옮기기 전 화면을 집을 때가 있어 새 화면이 나온 것까지 기다린다.
 * 조각의 프레임 간격이 더 길거나 끝에서 멈춘 때는 새 화면이 나오지 않으므로 짧게만 기다린다.
 */
export function seek(video: HTMLVideoElement, time: number): Promise<void> {
  if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) return Promise.resolve();
  return new Promise((ok, fail) => {
    let shown = false;
    let sought = false;
    let grace: ReturnType<typeof setTimeout> | undefined;
    const limit = setTimeout(() => finish(new Error("영상 조각을 읽지 못했어요.")), 10_000);
    const onSeeked = () => {
      sought = true;
      if (shown) finish();
      else grace = setTimeout(() => finish(), 80);
    };
    const frame = video.requestVideoFrameCallback(() => {
      shown = true;
      if (sought) finish();
    });
    function finish(err?: Error) {
      clearTimeout(limit);
      clearTimeout(grace);
      video.cancelVideoFrameCallback(frame);
      video.removeEventListener("seeked", onSeeked);
      if (err) fail(err);
      else ok();
    }
    video.addEventListener("seeked", onSeeked);
    video.currentTime = time;
  });
}

/** scale = 1 은 완성본, 0.5 는 비교용 작은 영상 */
export async function encodeReel({ edit, media, accent, toneOf, scale = 1, sounds = [], onProgress, stopped }: { edit: EditPlan; media: ReadonlyMap<string, ReelMedia>; accent: Accent; toneOf?: (source: string) => string; scale?: 1 | 0.5; sounds?: readonly SoundPart[]; onProgress: (ratio: number) => void; stopped: () => boolean }): Promise<Blob | null> {
  const config = await pickConfig(scale);
  if (!config) throw new Error("이 브라우저에서는 영상을 만들 수 없어요. 크롬이나 엣지에서 열어 주세요.");
  await loadReelFont(edit.cuts.flatMap((c) => c.texts.map((x) => x.text)).join(" "));

  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const g = canvas.getContext("2d", { alpha: false });
  if (!g) throw new Error("영상을 만들지 못했어요.");
  g.scale(scale, scale);

  const samples: Mp4Sample[] = [];
  let avcc: Uint8Array | null = null;
  let failure: Error | null = null;
  let last = -1;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      // 묶는 쪽은 프레임이 보이는 차례대로 온다고 본다
      if (chunk.timestamp <= last) failure = new Error("frame order");
      last = chunk.timestamp;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === "key" });
      const d = meta?.decoderConfig?.description;
      if (d && !avcc) avcc = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
    },
    error: (e) => {
      failure = e;
    },
  });
  try {
    encoder.configure(config);
    const total = Math.round(editSeconds(edit) * FPS);
    for (let i = 0; i < total; i++) {
      if (stopped()) return null;
      if (failure) throw failure;
      const t = i / FPS;
      const at = cutAt(edit, t);
      const cut = edit.cuts[at.index];
      const m = media.get(cut.source);
      if (m?.kind === "video") await seek(m.el, clipTime(m, cut.from + at.local));
      drawEdit(g, edit, media, accent, t, toneOf);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
      frame.close();
      // 쌓인 프레임이 많으면 기다리고, 가끔 화면이 움직일 틈을 준다
      while (encoder.encodeQueueSize > 6 && !failure) await new Promise((ok) => setTimeout(ok, 4));
      if (i % 5 === 0) {
        onProgress(i / total);
        await new Promise((ok) => setTimeout(ok, 0));
      }
    }
    await encoder.flush();
    if (failure) throw failure;
    if (!avcc || samples.length !== total) throw new Error(`frames ${samples.length}/${total}`);
    const audio = sounds.length ? await mixSound(sounds, total / FPS) : null;
    onProgress(1);
    return new Blob([muxMp4({ width: W * scale, height: H * scale, fps: FPS, avcc, samples, audio })], { type: "video/mp4" });
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}
