/**
 * H.264 프레임들을 MP4 한 파일로 묶는다 (영상 줄 하나, 소리 없음).
 * 브라우저의 VideoEncoder 는 프레임만 주고 파일로 묶어 주지 않는다. 목차(moov)를 앞에 두어 받으면서 바로 재생된다.
 * 상자 구조 = ISO/IEC 14496-12 · 14496-15.
 */
export type Mp4Sample = { data: Uint8Array; key: boolean };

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

export function muxMp4({ width, height, fps, avcc, samples }: { width: number; height: number; fps: number; avcc: Uint8Array; samples: readonly Mp4Sample[] }): Uint8Array<ArrayBuffer> {
  const n = samples.length;
  const scale = fps * TICK;
  const duration = n * TICK;
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));

  const avc1 = box("avc1", zero(6), u16(1), zero(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zero(32), u16(0x18, 0xffff), box("avcC", avcc));
  const moov = (dataAt: number) =>
    box(
      "moov",
      full("mvhd", 0, u32(0, 0, scale, duration, 0x10000), u16(0x100), zero(10), MATRIX, zero(24), u32(2)),
      box(
        "trak",
        full("tkhd", 7, u32(0, 0, 1, 0, duration), zero(16), MATRIX, u32(width * 0x10000, height * 0x10000)),
        box(
          "mdia",
          full("mdhd", 0, u32(0, 0, scale, duration), u16(0x55c4, 0)),
          full("hdlr", 0, u32(0), text.encode("vide"), zero(12), text.encode("VideoHandler\0")),
          box(
            "minf",
            full("vmhd", 1, zero(8)),
            box("dinf", full("dref", 0, u32(1), full("url ", 1))),
            box(
              "stbl",
              full("stsd", 0, u32(1), avc1),
              full("stts", 0, u32(1, n, TICK)),
              full("stss", 0, u32(keys.length, ...keys)),
              full("stsc", 0, u32(1, 1, n, 1)),
              full("stsz", 0, u32(0, n, ...samples.map((s) => s.data.length))),
              full("stco", 0, u32(1, dataAt)),
            ),
          ),
        ),
      ),
    );

  const ftyp = box("ftyp", text.encode("isom"), u32(0x200), text.encode("isomiso2avc1mp41"));
  const head = ftyp.length + moov(0).length;
  const size = samples.reduce((sum, s) => sum + s.data.length, 0);
  return join([ftyp, moov(head + 8), u32(size + 8), text.encode("mdat"), ...samples.map((s) => s.data)]);
}
