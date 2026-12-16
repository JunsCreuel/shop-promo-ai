/**
 * H.264 프레임과 AAC 소리를 MP4 한 파일로 묶는다 (소리는 없어도 된다).
 * 브라우저의 VideoEncoder · AudioEncoder 는 조각만 주고 파일로 묶어 주지 않는다. 목차(moov)를 앞에 두어 받으면서 바로 재생된다.
 * 상자 구조 = ISO/IEC 14496-12 · 14496-14 · 14496-15.
 */
export type Mp4Sample = { data: Uint8Array; key: boolean };
/** asc = AudioSpecificConfig (AudioEncoder 가 주는 description). 조각 하나 = 1024 표본 */
export type Mp4Audio = { asc: Uint8Array; rate: number; channels: number; samples: readonly Uint8Array[] };

const text = new TextEncoder();

function join(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const u16 = (...v: number[]) => Uint8Array.from(v.flatMap((n) => [(n >>> 8) & 255, n & 255]));
const u32 = (...v: number[]) => Uint8Array.from(v.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]));
const zero = (n: number) => new Uint8Array(n);
const box = (type: string, ...parts: Uint8Array[]) => {
  const body = join(parts);
  return join([u32(body.length + 8), text.encode(type), body]);
};
const full = (type: string, flags: number, ...parts: Uint8Array[]) => box(type, u32(flags), ...parts);

const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
/** 프레임 하나 = 1000 눈금 */
const TICK = 1000;
const AAC_FRAME = 1024;

type Track = {
  id: number;
  handler: string;
  size: [number, number];
  /** 영화 눈금으로 잰 길이 */
  movie: number;
  scale: number;
  delta: number;
  media: Uint8Array;
  entry: Uint8Array;
  sizes: readonly number[];
  keys?: readonly number[];
};

function trak(t: Track, dataAt: number): Uint8Array {
  const n = t.sizes.length;
  const sound = t.handler === "soun";
  return box(
    "trak",
    full("tkhd", 7, u32(0, 0, t.id, 0, t.movie), zero(8), u16(0, sound ? 1 : 0, sound ? 0x100 : 0, 0), MATRIX, u32(t.size[0] * 0x10000, t.size[1] * 0x10000)),
    box(
      "mdia",
      full("mdhd", 0, u32(0, 0, t.scale, n * t.delta), u16(0x55c4, 0)),
      full("hdlr", 0, u32(0), text.encode(t.handler), zero(12), text.encode(sound ? "SoundHandler\0" : "VideoHandler\0")),
      box(
        "minf",
        t.media,
        box("dinf", full("dref", 0, u32(1), full("url ", 1))),
        box(
          "stbl",
          full("stsd", 0, u32(1), t.entry),
          full("stts", 0, u32(1, n, t.delta)),
          ...(t.keys ? [full("stss", 0, u32(t.keys.length, ...t.keys))] : []),
          full("stsc", 0, u32(1, 1, n, 1)),
          full("stsz", 0, u32(0, n, ...t.sizes)),
          full("stco", 0, u32(1, dataAt)),
        ),
      ),
    ),
  );
}

const tag = (id: number, body: Uint8Array) => join([Uint8Array.of(id, body.length), body]);

function aacEntry({ asc, rate, channels }: Mp4Audio): Uint8Array {
  const decoder = tag(0x04, join([Uint8Array.of(0x40, 0x15, 0, 0, 0), u32(0, 0), tag(0x05, asc)]));
  const esds = full("esds", 0, tag(0x03, join([u16(2), Uint8Array.of(0), decoder, tag(0x06, Uint8Array.of(2))])));
  return box("mp4a", zero(6), u16(1), zero(8), u16(channels, 16, 0, 0), u32(rate * 0x10000), esds);
}

export function muxMp4({ width, height, fps, avcc, samples, audio }: { width: number; height: number; fps: number; avcc: Uint8Array; samples: readonly Mp4Sample[]; audio?: Mp4Audio | null }): Uint8Array<ArrayBuffer> {
  const scale = fps * TICK;
  const duration = samples.length * TICK;
  const video: Track = {
    id: 1,
    handler: "vide",
    size: [width, height],
    movie: duration,
    scale,
    delta: TICK,
    media: full("vmhd", 1, zero(8)),
    entry: box("avc1", zero(6), u16(1), zero(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zero(32), u16(0x18, 0xffff), box("avcC", avcc)),
    sizes: samples.map((s) => s.data.length),
    keys: samples.flatMap((s, i) => (s.key ? [i + 1] : [])),
  };
  const sound: Track | null = audio?.samples.length
    ? {
        id: 2,
        handler: "soun",
        size: [0, 0],
        movie: Math.min(duration, Math.round((audio.samples.length * AAC_FRAME * scale) / audio.rate)),
        scale: audio.rate,
        delta: AAC_FRAME,
        media: full("smhd", 0, zero(4)),
        entry: aacEntry(audio),
        sizes: audio.samples.map((s) => s.length),
      }
    : null;

  const videoSize = video.sizes.reduce((a, b) => a + b, 0);
  const soundSize = sound ? sound.sizes.reduce((a, b) => a + b, 0) : 0;
  const moov = (dataAt: number) =>
    box("moov", full("mvhd", 0, u32(0, 0, scale, duration, 0x10000), u16(0x100), zero(10), MATRIX, zero(24), u32(sound ? 3 : 2)), trak(video, dataAt), ...(sound ? [trak(sound, dataAt + videoSize)] : []));

  const ftyp = box("ftyp", text.encode("isom"), u32(0x200), text.encode("isomiso2avc1mp41"));
  const head = ftyp.length + moov(0).length;
  return join([ftyp, moov(head + 8), u32(videoSize + soundSize + 8), text.encode("mdat"), ...samples.map((s) => s.data), ...(sound && audio ? audio.samples : [])]);
}
