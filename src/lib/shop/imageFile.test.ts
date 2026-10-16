import { describe, expect, it } from "vitest";
import { detectImageType, inspectImage, orientationApp1, readExifOrientation } from "./imageFile";

/**
 * 사진 검사 테스트. 진짜 사진 대신 "구조만 맞춘" 작은 파일을 만들어 쓴다
 * (검사기는 그림을 풀지 않고 파일 구조만 읽기 때문).
 */

function seg(marker: number, body: Buffer): Buffer {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
}

function sof(width: number, height: number): Buffer {
  const body = Buffer.alloc(6);
  body[0] = 8;
  body.writeUInt16BE(height, 1);
  body.writeUInt16BE(width, 3);
  body[5] = 1;
  return seg(0xc0, body);
}

function jpeg({ width = 800, height = 600, orientation = 6, trailing = Buffer.alloc(0) } = {}): Buffer {
  const secret = Buffer.from("GPS 37.5,127.0 SECRET-CAMERA", "latin1");
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0", "latin1")),
    orientationApp1(orientation), // 방향 값이 든 EXIF
    seg(0xe1, Buffer.concat([Buffer.from("http://ns.adobe.com/xap/1.0/\0", "latin1"), secret])),
    seg(0xed, secret), // 포토샵·IPTC
    seg(0xfe, Buffer.from("comment SECRET", "latin1")),
    seg(0xdb, Buffer.alloc(65)),
    sof(width, height),
    seg(0xc4, Buffer.alloc(20)),
    seg(0xda, Buffer.from([1, 1, 0, 0, 0x3f, 0])),
    Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]), // 그림 데이터 (FF00 채움, FFD0 재시작)
    Buffer.from([0xff, 0xd9]),
    trailing,
  ]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  return Buffer.concat([len, Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
}

function png(width = 400, height = 300): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("tEXt", Buffer.from("Author\0SECRET", "latin1")),
    pngChunk("eXIf", Buffer.from("SECRET", "latin1")),
    pngChunk("IDAT", Buffer.alloc(10)),
    pngChunk("IEND", Buffer.alloc(0)),
    Buffer.from("TRAILING-SECRET", "latin1"),
  ]);
}

function riffChunk(fourcc: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(fourcc, 0, "latin1");
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
}

function webp(width = 640, height = 480): Buffer {
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x08 | 0x04; // EXIF·XMP 있음
  vp8x.writeUIntLE(width - 1, 4, 3);
  vp8x.writeUIntLE(height - 1, 7, 3);
  const vp8l = Buffer.alloc(9);
  vp8l[0] = 0x2f;
  vp8l.writeUInt32LE(((height - 1) << 14) | (width - 1), 1);
  const body = Buffer.concat([
    Buffer.from("WEBP", "latin1"),
    riffChunk("VP8X", vp8x),
    riffChunk("VP8L", vp8l),
    riffChunk("EXIF", Buffer.from("SECRET", "latin1")),
    riffChunk("XMP ", Buffer.from("SECRET!", "latin1")),
  ]);
  const head = Buffer.alloc(8);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

describe("detectImageType", () => {
  it("파일 이름이 아니라 서명으로 종류를 정한다", () => {
    expect(detectImageType(jpeg())).toBe("jpeg");
    expect(detectImageType(png())).toBe("png");
    expect(detectImageType(webp())).toBe("webp");
    expect(detectImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(detectImageType(Buffer.from("GIF89a......"))).toBeNull();
    expect(detectImageType(Buffer.from("%PDF-1.7"))).toBeNull();
  });
});

describe("inspectImage", () => {
  it("JPEG: 크기를 읽고, EXIF·XMP·IPTC·설명·꼬리 데이터를 지우되 방향 값은 남긴다", () => {
    const result = inspectImage(jpeg({ trailing: Buffer.from("MOTION-PHOTO-VIDEO SECRET", "latin1") }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.image).toMatchObject({ type: "jpeg", mime: "image/jpeg", ext: "jpg", width: 800, height: 600 });
    const out = result.image.data;
    expect(out.includes(Buffer.from("SECRET", "latin1"))).toBe(false);
    expect(out.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
    // 남긴 방향 값
    const app1Start = out.indexOf(Buffer.from([0xff, 0xe1]));
    const len = out.readUInt16BE(app1Start + 2);
    expect(readExifOrientation(out.subarray(app1Start + 4, app1Start + 2 + len))).toBe(6);
    // 그림 데이터는 그대로
    expect(out.includes(Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]))).toBe(true);
  });

  it("JPEG: 방향이 기본값(1)이면 EXIF 를 아예 남기지 않는다", () => {
    const result = inspectImage(jpeg({ orientation: 1 }));
    expect(result.ok && result.image.data.includes(Buffer.from("Exif", "latin1"))).toBe(false);
  });

  it("PNG: 설명 글·EXIF·꼬리 데이터를 지운다", () => {
    const result = inspectImage(png());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.image).toMatchObject({ type: "png", width: 400, height: 300 });
    expect(result.image.data.includes(Buffer.from("SECRET", "latin1"))).toBe(false);
    expect(result.image.data.includes(Buffer.from("IDAT", "latin1"))).toBe(true);
  });

  it("WebP: EXIF·XMP 조각과 표시를 지운다", () => {
    const result = inspectImage(webp());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.image).toMatchObject({ type: "webp", width: 640, height: 480 });
    const out = result.image.data;
    expect(out.includes(Buffer.from("SECRET", "latin1"))).toBe(false);
    expect(out.readUInt32LE(4)).toBe(out.length - 8);
    expect(out[20] & 0x0c).toBe(0); // VP8X 표시
  });

  it("깨진 파일, 너무 작거나 큰 사진은 거절한다", () => {
    expect(inspectImage(jpeg().subarray(0, 60))).toEqual({ ok: false, reason: "broken" });
    expect(inspectImage(png().subarray(0, 40))).toEqual({ ok: false, reason: "broken" });
    expect(inspectImage(jpeg({ width: 100, height: 100 }))).toEqual({ ok: false, reason: "too_small" });
    expect(inspectImage(jpeg({ width: 20000, height: 1000 }))).toEqual({ ok: false, reason: "too_large" });
    expect(inspectImage(png(9000, 9000))).toEqual({ ok: false, reason: "too_large" });
    expect(inspectImage(Buffer.from("hello"))).toEqual({ ok: false, reason: "unsupported" });
  });

  it("JPEG 서명 뒤에 HTML 을 붙인 가짜 파일은 거절한다", () => {
    const fake = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from("<html><script>alert(1)</script></html>")]);
    expect(inspectImage(fake).ok).toBe(false);
  });
});
