import type { Mp4Audio } from "@/lib/reels/mp4";

/** 소리 조각: 파일의 offset 초부터 seconds 동안을 영상의 start 초에 얹는다 */
export type SoundPart = { url: string; start: number; offset: number; seconds: number; volume: number; loop?: boolean; fadeOut?: number };

const RATE = 48_000;

/** 조각을 한 줄로 섞어 AAC 로 만든다. 소리가 하나도 없으면 null (소리 없는 영상은 건너뛴다) */
export async function mixSound(parts: readonly SoundPart[], length: number): Promise<Mp4Audio | null> {
  const ctx = new OfflineAudioContext(2, Math.ceil(length * RATE), RATE);
  const read = new Map<string, Promise<AudioBuffer | null>>();
  const load = (url: string) => {
    const known = read.get(url);
    if (known) return known;
    const next = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .catch(() => null);
    read.set(url, next);
    return next;
  };
  let used = 0;
  for (const p of parts) {
    if (p.volume <= 0) continue;
    const buffer = await load(p.url);
    if (!buffer) continue;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = p.loop === true;
    const gain = ctx.createGain();
    const end = Math.min(length, p.start + p.seconds);
    // 장면이 바뀌는 곳에서 딱 소리가 나지 않게 아주 짧게 여닫는다
    const soft = Math.min(0.015, p.seconds / 4);
    const out = Math.max(soft, Math.min(p.fadeOut ?? 0, p.seconds / 2));
    gain.gain.setValueAtTime(0, p.start);
    gain.gain.linearRampToValueAtTime(p.volume, p.start + soft);
    gain.gain.setValueAtTime(p.volume, end - out);
    gain.gain.linearRampToValueAtTime(0, end);
    source.connect(gain).connect(ctx.destination);
    source.start(p.start, p.offset);
    source.stop(end);
    used++;
  }
  if (!used) return null;
  return encode(await ctx.startRendering());
}

async function encode(mixed: AudioBuffer): Promise<Mp4Audio> {
  const samples: Uint8Array[] = [];
  const got: { asc?: Uint8Array; error?: Error } = {};
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push(data);
      const d = meta?.decoderConfig?.description;
      if (d && !got.asc) got.asc = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
    },
    error: (e) => {
      got.error = e;
    },
  });
  encoder.configure({ codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 192_000 });
  const [left, right] = [mixed.getChannelData(0), mixed.getChannelData(1)];
  const step = RATE / 10;
  for (let at = 0; at < mixed.length; at += step) {
    const n = Math.min(step, mixed.length - at);
    const data = new Float32Array(n * 2);
    data.set(left.subarray(at, at + n), 0);
    data.set(right.subarray(at, at + n), n);
    const audio = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((at / RATE) * 1e6), data });
    encoder.encode(audio);
    audio.close();
  }
  await encoder.flush();
  encoder.close();
  if (got.error) throw got.error;
  if (!got.asc) throw new Error("소리를 만들지 못했어요.");
  return { asc: got.asc, rate: RATE, channels: 2, samples };
}
