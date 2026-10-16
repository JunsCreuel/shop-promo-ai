/**
 * 글꼴 파일(OTF/TTF)에 어떤 글자가 들어 있는지 읽는다 (cmap 표).
 *
 * 왜 필요한가: next/og 는 글꼴에 없는 글자(이모지·한자 등)를 만나면 그 글자를 그리려고
 * 그리는 그 자리에서 인터넷(구글 글꼴·이모지 CDN)에 글을 담아 요청한다.
 * 가게 글이 밖으로 나가지 않고 배너가 늘 같은 모양이 되도록, 글꼴에 없는 글자는 그리기 전에 뺀다.
 */

export interface FontCoverage {
  /** 이 글자(코드 포인트)를 글꼴이 그릴 수 있는지 */
  has(codePoint: number): boolean;
}

/** [시작, 끝] 코드 포인트 구간 목록 (정렬됨) */
type Range = [number, number];

function readRanges(view: DataView): Range[] {
  const numTables = view.getUint16(4);
  let cmapOffset = -1;
  for (let i = 0; i < numTables; i++) {
    const record = 12 + i * 16;
    const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => view.getUint8(record + k)));
    if (tag === "cmap") cmapOffset = view.getUint32(record + 8);
  }
  if (cmapOffset < 0) throw new Error("글꼴에 cmap 표가 없어요.");

  const subtableCount = view.getUint16(cmapOffset + 2);
  let format12 = -1;
  let format4 = -1;
  for (let i = 0; i < subtableCount; i++) {
    const offset = cmapOffset + view.getUint32(cmapOffset + 8 + i * 8);
    const format = view.getUint16(offset);
    if (format === 12) format12 = offset;
    if (format === 4 && format4 < 0) format4 = offset;
  }

  const ranges: Range[] = [];
  if (format12 >= 0) {
    // 형식 12: [시작, 끝, 첫 글리프] 묶음. 글리프 0(빈 네모)은 없는 글자다.
    const groups = view.getUint32(format12 + 12);
    for (let i = 0; i < groups; i++) {
      const base = format12 + 16 + i * 12;
      const start = view.getUint32(base);
      const end = view.getUint32(base + 4);
      const glyph = view.getUint32(base + 8);
      ranges.push([glyph === 0 ? start + 1 : start, end]);
    }
  } else if (format4 >= 0) {
    // 형식 4: 기본 다국어 판(BMP)만. 끝이 0xFFFF 인 마지막 구간은 표시용이라 뺀다.
    const segCount = view.getUint16(format4 + 6) / 2;
    const endsAt = format4 + 14;
    const startsAt = endsAt + segCount * 2 + 2;
    for (let i = 0; i < segCount; i++) {
      const end = view.getUint16(endsAt + i * 2);
      const start = view.getUint16(startsAt + i * 2);
      if (start !== 0xffff) ranges.push([start, end]);
    }
  } else {
    throw new Error("읽을 수 있는 cmap 형식이 없어요.");
  }
  return ranges.filter(([s, e]) => s <= e).sort((a, b) => a[0] - b[0]);
}

/** 글꼴 파일 내용 → FontCoverage */
export function readFontCoverage(data: Uint8Array): FontCoverage {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const ranges = readRanges(view);
  return {
    has(codePoint: number) {
      let lo = 0;
      let hi = ranges.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const [start, end] = ranges[mid];
        if (codePoint < start) hi = mid - 1;
        else if (codePoint > end) lo = mid + 1;
        else return true;
      }
      return false;
    },
  };
}

/** 글꼴에 없는 글자를 뺀다 (공백은 남김). 빠진 자리 때문에 생긴 겹친 공백은 하나로. */
export function keepCoveredChars(text: string, coverage: FontCoverage): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === " " || coverage.has(code)) out += ch;
  }
  return out.replace(/ {2,}/g, " ").trim();
}
