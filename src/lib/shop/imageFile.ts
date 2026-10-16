/**
 * 올린 사진 파일 검사·정리 (서버에서 씀, 순수 함수).
 *
 * 1) 파일 이름·브라우저가 알려 준 종류는 믿지 않고, 파일 앞부분의 "서명(magic bytes)"으로 종류를 정한다.
 *    jpg / png / webp 만 받는다.
 * 2) 파일 구조를 끝까지 읽어 보고, 깨졌거나 이상하면 거절한다. 가로·세로 크기도 확인한다.
 * 3) 사진 속 숨은 정보(촬영 위치 GPS, 기기, 날짜 등 EXIF·XMP·설명 글)를 지운다.
 *    가게 사진은 누구나 볼 수 있는 주소로 공개되기 때문이다.
 *    JPEG 의 "사진 방향(회전)" 값만은 남긴다 (지우면 휴대폰 사진이 옆으로 누워 보임).
 */

export type ImageType = "jpeg" | "png" | "webp";

export interface InspectedImage {
  type: ImageType;
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: "jpg" | "png" | "webp";
  width: number;
  height: number;
  /** 숨은 정보를 지운 파일 */
  data: Buffer;
}

export type InspectResult = { ok: true; image: InspectedImage } | { ok: false; reason: "unsupported" | "broken" | "too_small" | "too_large" };

export const IMAGE_MIN_EDGE = 200;
export const IMAGE_MAX_EDGE = 12000;
export const IMAGE_MAX_PIXELS = 60_000_000;

const MIME: Record<ImageType, InspectedImage["mime"]> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const EXT: Record<ImageType, InspectedImage["ext"]> = { jpeg: "jpg", png: "png", webp: "webp" };

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** 서명으로 종류 알아내기 */
export function detectImageType(data: Uint8Array): ImageType | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpeg";
  if (data.length >= 8 && Buffer.from(data.subarray(0, 8)).equals(PNG_SIGNATURE)) return "png";
  if (
    data.length >= 12 &&
    Buffer.from(data.subarray(0, 4)).toString("latin1") === "RIFF" &&
    Buffer.from(data.subarray(8, 12)).toString("latin1") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

/** 사진 검사 + 숨은 정보 지우기 */
export function inspectImage(input: Uint8Array): InspectResult {
  const data = Buffer.from(input);
  const type = detectImageType(data);
  if (!type) return { ok: false, reason: "unsupported" };

  let parsed: { width: number; height: number; data: Buffer } | null;
  try {
    parsed = type === "jpeg" ? cleanJpeg(data) : type === "png" ? cleanPng(data) : cleanWebp(data);
  } catch {
    parsed = null;
  }
  if (!parsed || parsed.width <= 0 || parsed.height <= 0) return { ok: false, reason: "broken" };

  const { width, height } = parsed;
  if (width < IMAGE_MIN_EDGE || height < IMAGE_MIN_EDGE) return { ok: false, reason: "too_small" };
  if (width > IMAGE_MAX_EDGE || height > IMAGE_MAX_EDGE || width * height > IMAGE_MAX_PIXELS) {
    return { ok: false, reason: "too_large" };
  }
  return { ok: true, image: { type, mime: MIME[type], ext: EXT[type], width, height, data: parsed.data } };
}

// ─────────────────────────────────────────────────────────────
// JPEG
// ─────────────────────────────────────────────────────────────

/** 크기 정보가 든 SOF 표시 (C4 허프만표, C8, CC 는 아님) */
const SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
/**
 * 남기는 APP 조각: APP0(JFIF), APP2(ICC 색 정보), APP14(Adobe 색 변환).
 * 지우는 것: APP1(EXIF·XMP), APP3~APP13·APP15(카메라·포토샵·IPTC 정보), COM(설명 글)
 */
const KEEP_APP = new Set([0xe0, 0xe2, 0xee]);

/**
 * JPEG 를 조각(segment)별로 읽으며 필요한 조각만 남긴다.
 * 그림 끝 표시(EOI) 뒤에 붙은 데이터(예: 일부 휴대폰의 "움직이는 사진" 영상)도 버린다.
 */
function cleanJpeg(data: Buffer): { width: number; height: number; data: Buffer } | null {
  const parts: Buffer[] = [data.subarray(0, 2)]; // SOI
  let offset = 2;
  let width = 0;
  let height = 0;
  let orientation: number | null = null;
  let sawScan = false;

  while (offset < data.length) {
    if (data[offset] !== 0xff) return null;
    // 채움 바이트(FF FF ...) 건너뛰기
    let marker = data[offset + 1];
    while (marker === 0xff && offset + 2 < data.length) {
      offset++;
      marker = data[offset + 1];
    }
    if (marker === undefined) return null;
    if (marker === 0xd9) {
      // EOI: 그림 끝. 뒤에 붙은 것은 버린다.
      if (!sawScan || !width || !height) return null;
      parts.push(Buffer.from([0xff, 0xd9]));
      if (orientation && orientation !== 1) parts.splice(1, 0, orientationApp1(orientation));
      return { width, height, data: Buffer.concat(parts) };
    }
    if (marker === 0x01 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) return null; // 여기 오면 안 되는 표시

    if (offset + 4 > data.length) return null;
    const length = data.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > data.length) return null;
    const segment = data.subarray(offset, offset + 2 + length);
    const body = data.subarray(offset + 4, offset + 2 + length);

    if (marker === 0xda) {
      // SOS: 머리 조각 뒤로 그림 데이터가 이어진다. 다음 표시(FF xx)까지 그대로 붙인다.
      // 그림 데이터 안의 FF 00(채움), FF D0~D7(재시작 표시)은 표시가 아니다.
      if (!width || !height) return null;
      let p = offset + 2 + length;
      for (;;) {
        p = data.indexOf(0xff, p);
        if (p < 0 || p + 1 >= data.length) return null; // 끝 표시 없이 끝남
        const next = data[p + 1];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          p += 2;
          continue;
        }
        if (next === 0xff) {
          p += 1;
          continue;
        }
        break;
      }
      parts.push(data.subarray(offset, p));
      sawScan = true;
      offset = p;
      continue;
    }

    if (SOF_MARKERS.has(marker)) {
      if (body.length < 5) return null;
      height = body.readUInt16BE(1);
      width = body.readUInt16BE(3);
      parts.push(segment);
    } else if (marker === 0xe1) {
      orientation = orientation ?? readExifOrientation(body);
    } else if (marker >= 0xe0 && marker <= 0xef) {
      if (KEEP_APP.has(marker)) parts.push(segment);
    } else if (marker !== 0xfe) {
      parts.push(segment); // DQT, DHT, DRI 등 그림에 필요한 조각
    }
    offset += 2 + length;
  }
  return null;
}

/** APP1 의 EXIF 에서 방향(Orientation, 태그 0x0112) 값을 읽는다. 없으면 null. */
export function readExifOrientation(body: Buffer): number | null {
  if (body.length < 14 || body.toString("latin1", 0, 6) !== "Exif\0\0") return null;
  const tiff = body.subarray(6);
  const order = tiff.toString("latin1", 0, 2);
  if (order !== "II" && order !== "MM") return null;
  const little = order === "II";
  const u16 = (at: number) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at: number) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  if (u16(2) !== 42) return null;
  const ifd = u32(4);
  if (ifd + 2 > tiff.length) return null;
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) return null;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

/** 방향 값 하나만 든 아주 작은 EXIF 조각 (APP1) */
export function orientationApp1(orientation: number): Buffer {
  const tiff = Buffer.alloc(26);
  tiff.write("MM", 0, "latin1");
  tiff.writeUInt16BE(42, 2);
  tiff.writeUInt32BE(8, 4); // 첫 IFD 위치
  tiff.writeUInt16BE(1, 8); // 항목 1개
  tiff.writeUInt16BE(0x0112, 10); // Orientation
  tiff.writeUInt16BE(3, 12); // SHORT
  tiff.writeUInt32BE(1, 14); // 개수 1
  tiff.writeUInt16BE(orientation, 18);
  tiff.writeUInt32BE(0, 22); // 다음 IFD 없음
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const header = Buffer.from([0xff, 0xe1, 0, 0]);
  header.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([header, body]);
}

// ─────────────────────────────────────────────────────────────
// PNG
// ─────────────────────────────────────────────────────────────

/** 지우는 PNG 조각: 설명 글(tEXt, zTXt, iTXt), EXIF(eXIf), 수정 시각(tIME) */
const PNG_DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);

function cleanPng(data: Buffer): { width: number; height: number; data: Buffer } | null {
  const parts: Buffer[] = [PNG_SIGNATURE];
  let offset = 8;
  let width = 0;
  let height = 0;
  let first = true;
  let sawData = false;

  while (offset + 12 <= data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.toString("latin1", offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (!/^[A-Za-z]{4}$/.test(type) || end > data.length) return null;

    if (first) {
      if (type !== "IHDR" || length < 8) return null;
      width = data.readUInt32BE(offset + 8);
      height = data.readUInt32BE(offset + 12);
      first = false;
    }
    if (type === "IDAT") sawData = true;
    if (!PNG_DROP.has(type)) parts.push(data.subarray(offset, end));
    offset = end;
    if (type === "IEND") {
      return sawData ? { width, height, data: Buffer.concat(parts) } : null;
    }
  }
  return null; // IEND 없이 끝남
}

// ─────────────────────────────────────────────────────────────
// WebP
// ─────────────────────────────────────────────────────────────

function cleanWebp(data: Buffer): { width: number; height: number; data: Buffer } | null {
  const riffSize = data.readUInt32LE(4);
  if (riffSize + 8 > data.length || riffSize < 12) return null;
  const end = riffSize + 8;
  const chunks: Buffer[] = [];
  let offset = 12;
  let width = 0;
  let height = 0;
  let vp8xIndex = -1;

  while (offset + 8 <= end) {
    const fourcc = data.toString("latin1", offset, offset + 4);
    const size = data.readUInt32LE(offset + 4);
    const padded = size + (size % 2);
    const chunkEnd = offset + 8 + padded;
    if (chunkEnd > end + (size % 2) || offset + 8 + size > end) return null;
    const body = data.subarray(offset + 8, offset + 8 + size);

    if (fourcc === "VP8X") {
      if (size < 10) return null;
      width = body.readUIntLE(4, 3) + 1;
      height = body.readUIntLE(7, 3) + 1;
      vp8xIndex = chunks.length;
    } else if (fourcc === "VP8 " && !width) {
      // 프레임 태그 3바이트 + 시작 코드 9D 01 2A + 가로·세로(14비트)
      if (size < 10 || body[3] !== 0x9d || body[4] !== 0x01 || body[5] !== 0x2a) return null;
      width = body.readUInt16LE(6) & 0x3fff;
      height = body.readUInt16LE(8) & 0x3fff;
    } else if (fourcc === "VP8L" && !width) {
      if (size < 5 || body[0] !== 0x2f) return null;
      const bits = body.readUInt32LE(1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    }

    if (fourcc !== "EXIF" && fourcc !== "XMP ") {
      chunks.push(Buffer.from(data.subarray(offset, Math.min(chunkEnd, data.length))));
    }
    offset = chunkEnd;
  }
  if (!width || !height || chunks.length === 0) return null;

  if (vp8xIndex >= 0) {
    // VP8X 의 "EXIF 있음(0x08)·XMP 있음(0x04)" 표시를 끈다
    const vp8x = chunks[vp8xIndex];
    vp8x[8] = vp8x[8] & ~0x0c;
  }
  const bodyBuf = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(bodyBuf.length + 4, 4);
  header.write("WEBP", 8, "latin1");
  return { width, height, data: Buffer.concat([header, bodyBuf]) };
}
