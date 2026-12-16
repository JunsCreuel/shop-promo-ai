import type { Mp4Audio } from "@/lib/reels/mp4";

/** 소리 조각: 파일의 offset 초부터 seconds 동안을 영상의 start 초에 얹는다 */
export type SoundPart = { url: string; start: number; offset: number; seconds: number; volume: number; /** 꼭 들려야 하는 소리의 이름. 못 읽으면 저장을 멈추고 알린다 */ name?: string; /** 장면의 촬영 소리면 그 번호 */ cut?: number; loop?: boolean; fadeOut?: number; /** 이 구간에서는 작게 (촬영 소리가 들리게) */ dips?: readonly Dip[] };
/** 촬영 소리 아래에 깔릴 때의 음악 크기 */
export const DUCK = 0.3;
const RAMP = 0.2;
type Dip = { from: number; to: number };
/** 이어지거나 거의 붙은 구간은 하나로 (사이에서 음악이 출렁이지 않게) */
export function joinDips(dips: readonly Dip[]): Dip[] {
  const out: Dip[] = [];
  for (const d of [...dips].sort((a, b) => a.from - b.from)) {
    const last = out[out.length - 1];
    if (last && d.from - last.to < RAMP * 3) last.to = Math.max(last.to, d.to);
    else out.push({ ...d });
  }
  return out;
}

/** 때마다의 크기 [영상의 초, 크기]. 사이는 곧게 잇는다. 미리 보기와 저장이 같은 값을 쓴다 */
export function levelsOf(p: Omit<SoundPart, "url" | "offset">, length: number): [number, number][] {
  const end = Math.min(length, p.start + p.seconds);
  // 장면이 바뀌는 곳에서 딱 소리가 나지 않게 아주 짧게 여닫는다
  const soft = Math.min(0.015, p.seconds / 4);
  const out = Math.max(soft, Math.min(p.fadeOut ?? 0, p.seconds / 2));
  const dips = joinDips(p.dips ?? []).flatMap((d): [number, number][] => {
    const [from, to] = [Math.max(p.start + soft, d.from - RAMP), Math.min(end - out, d.to)];
    return to - from <= RAMP * 2 ? [] : [[from, p.volume], [from + RAMP, p.volume * DUCK], [to, p.volume * DUCK], [Math.min(end - out, to + RAMP), p.volume]];
  });
  return [[p.start, 0], [p.start + soft, p.volume], ...dips, [end - out, p.volume], [end, 0]];
}
/** 영상의 시각 t 에서의 크기 */
export function levelAt(levels: readonly (readonly [number, number])[], t: number): number {
  const n = levels.findIndex(([at]) => at > t);
  if (n <= 0) return 0;
  const [[a, x], [b, y]] = [levels[n - 1], levels[n]];
  return x + ((y - x) * (t - a)) / (b - a || 1);
}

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
  const lost: string[] = [];
  for (const p of parts) {
    if (p.volume <= 0 || p.start >= length) continue;
    const buffer = await load(p.url);
    if (!buffer) {
      // 원본에 소리가 없는 것과 파일을 못 읽은 것은 다르다
      if (p.name) lost.push(p.name);
      continue;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = p.loop === true;
    const gain = ctx.createGain();
    const end = Math.min(length, p.start + p.seconds);
    levelsOf(p, length).forEach(([at, level], i) => (i ? gain.gain.linearRampToValueAtTime(level, at) : gain.gain.setValueAtTime(level, at)));
    source.connect(gain).connect(ctx.destination);
    source.start(p.start, p.offset);
    source.stop(end);
    used++;
  }
  if (lost.length) throw new Error(`소리 파일을 읽지 못했어요: ${lost.join(", ")}`);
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
