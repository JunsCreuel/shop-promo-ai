/**
 * 배너 글자가 칸을 넘치지 않게 글씨 크기를 고르는 도우미 (순수 함수).
 *
 * 배너 그리기(next/og)는 글씨가 칸보다 길어도 알아서 줄이지 않는다. 그래서 그리기 전에
 * "이 글을 이 너비에 몇 줄로 쓸 수 있는지"를 어림해서 글씨 크기를 정한다.
 *
 * - 글자 너비는 Pretendard 글꼴의 실제 값(한글 0.864em, 숫자 약 0.65em …)보다 조금 넉넉하게 잡는다.
 * - 한국어 줄바꿈은 띄어쓰기 단위(word-break: keep-all)라서, 띄어쓰기로 나눈 낱말이 한 줄을 넘으면 안 된다.
 */

/** 글자 하나의 너비 (글씨 크기 1em 기준). Pretendard Bold 를 재서 조금 넉넉하게 잡은 값. */
export function charWidthEm(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (ch === " ") return 0.26;
  if (/[0-9]/.test(ch)) return 0.68;
  if (/[il.,:;'!|·]/.test(ch)) return 0.32;
  if (/[()[\]{}/\-]/.test(ch)) return 0.46;
  if (/[a-z]/.test(ch)) return 0.62;
  if (/[A-Z]/.test(ch)) return 0.76;
  if (ch === "%" || ch === "@" || ch === "₩") return 0.98;
  if (ch === "~") return 0.68;
  // 한글·한자·그 밖의 문자 (가장 넓은 쪽으로)
  if (code >= 0xac00 && code <= 0xd7a3) return 0.89;
  return 0.92;
}

/** 글 전체의 너비 (em). letterSpacingEm 은 글자 사이 간격(예: -0.02). */
export function textWidthEm(text: string, letterSpacingEm = 0): number {
  let width = 0;
  for (const ch of text) width += charWidthEm(ch) + letterSpacingEm;
  return width;
}

/** 띄어쓰기 기준으로 줄을 나눈다 (keep-all 과 같은 방식). 너무 긴 낱말은 혼자 한 줄. */
export function wrapLines(text: string, maxWidthPx: number, fontSize: number, letterSpacingEm = 0): string[] {
  const words = text.split(" ").filter((w) => w.length > 0);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && textWidthEm(candidate, letterSpacingEm) * fontSize > maxWidthPx) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface FitOptions {
  /** 글을 쓸 수 있는 너비(px) */
  maxWidth: number;
  /** 최대 줄 수 */
  maxLines: number;
  /** 가장 큰 글씨 / 가장 작은 글씨 (px) */
  maxSize: number;
  minSize: number;
  letterSpacingEm?: number;
}

export interface FitResult {
  fontSize: number;
  /** 어림한 줄 수 */
  lines: number;
  /** 가장 작은 글씨로도 낱말 하나가 한 줄을 넘으면 true → 글자 단위로 줄을 바꾼다(word-break: break-all) */
  breakAll: boolean;
}

/** 이 글씨 크기에서 줄 수 (낱말이 한 줄보다 길면 null) */
function linesAt(text: string, size: number, opts: FitOptions): number | null {
  const ls = opts.letterSpacingEm ?? 0;
  const lines = wrapLines(text, opts.maxWidth, size, ls);
  const tooWide = lines.some((line) => textWidthEm(line, ls) * size > opts.maxWidth);
  return tooWide ? null : lines.length;
}

/**
 * maxLines 줄 안에 들어가는 가장 큰 글씨 크기를 고른다.
 * 가장 작은 글씨로도 안 되면 minSize 로, 줄 수는 늘어난 대로 돌려준다(글이 잘리는 것보다 낫다).
 */
export function fitText(text: string, opts: FitOptions): FitResult {
  if (text.length === 0) return { fontSize: opts.maxSize, lines: 0, breakAll: false };
  for (let size = opts.maxSize; size >= opts.minSize; size -= 2) {
    const lines = linesAt(text, size, opts);
    if (lines !== null && lines <= opts.maxLines) return { fontSize: size, lines, breakAll: false };
  }
  const size = opts.minSize;
  const lines = linesAt(text, size, opts);
  if (lines !== null) return { fontSize: size, lines, breakAll: false };
  // 낱말 하나가 너무 길다 → 글자 단위로 나눠 줄 수를 어림한다
  const perLine = Math.max(1, Math.floor(opts.maxWidth / (0.92 * size)));
  return { fontSize: size, lines: Math.ceil([...text].length / perLine), breakAll: true };
}

// ─────────────────────────────────────────────────────────────
// 세로 배치: 여러 글 칸이 정해진 높이 안에 모두 들어가게 크기를 함께 줄인다.
// ─────────────────────────────────────────────────────────────

export interface StackText extends FitOptions {
  id: string;
  text: string;
  /** 줄 높이 배수 (예: 1.25) */
  lineHeight: number;
}

export interface PlannedText extends FitResult {
  id: string;
  /** 이 칸이 차지하는 높이(px) = 줄 수 × 줄 높이 */
  height: number;
}

export interface StackPlan {
  /** 칸 id → 글씨 크기·줄 수·높이 */
  items: Record<string, PlannedText>;
  /** 최대 글씨에서 얼마나 줄였나 (1 = 그대로, 0.4 = 40%) */
  scale: number;
  /** 높이 안에 다 들어갔는지 */
  fits: boolean;
}

/**
 * 글 칸들(texts)과 고정 높이(fixedHeight: 단추·여백 등)를 availableHeight 안에 넣는다.
 * 모든 칸의 글씨를 같은 비율로 조금씩 줄여 가며(위계 유지) 처음으로 들어가는 크기를 고른다.
 * 끝까지 안 되면 가장 작게 줄인 결과를 fits: false 로 돌려준다 (그때도 글은 빠짐없이 그린다).
 */
export function planStack(texts: StackText[], availableHeight: number, fixedHeight = 0): StackPlan {
  let planned: PlannedText[] = [];
  let scale = 1;
  let fits = false;
  for (let step = 0; step <= 12; step++) {
    scale = 1 - step * 0.05; // 1.0, 0.95, … 0.4
    planned = texts.map((t) => {
      // 가장 큰 글씨를 scale 만큼 줄인다. 그 값이 minSize 보다 작아지면 그 크기 하나로 쓴다.
      const maxSize = Math.round(t.maxSize * scale);
      const minSize = Math.min(t.minSize, maxSize);
      const fit = fitText(t.text, { ...t, maxSize, minSize });
      return { ...fit, id: t.id, height: Math.ceil(fit.lines * fit.fontSize * t.lineHeight) };
    });
    const total = fixedHeight + planned.reduce((sum, p) => sum + p.height, 0);
    if (total <= availableHeight) {
      fits = true;
      break;
    }
  }
  return { items: Object.fromEntries(planned.map((p) => [p.id, p])), scale, fits };
}

/**
 * 사진 높이를 줄여 가며 글이 너무 작아지지 않는 배치를 찾는다.
 * 글을 읽을 수 있는 것이 사진보다 중요하다 → 글씨를 minScale 보다 줄여야 하면 사진을 낮춘다(끝내 안 되면 사진 없이).
 * @param fixedFor 사진 높이 → 그때의 고정 높이
 */
export function planWithPhoto(
  texts: StackText[],
  availableHeight: number,
  photoHeight: number,
  fixedFor: (photoHeight: number) => number,
  minScale = 0.8,
): StackPlan & { photoHeight: number } {
  const options = photoHeight > 0 ? [photoHeight, Math.round(photoHeight * 0.8), Math.round(photoHeight * 0.6), 0] : [0];
  let last: StackPlan & { photoHeight: number } = { items: {}, scale: 1, fits: false, photoHeight: 0 };
  for (const height of options) {
    const plan = planStack(texts, availableHeight, fixedFor(height));
    last = { ...plan, photoHeight: height };
    if (plan.fits && plan.scale >= minScale) return last;
  }
  return last;
}

/**
 * 두 줄이 될 글을 고르게 나눈다 (한 줄만 길고 다음 줄에 낱말 하나만 남는 것 막기).
 * 세 줄 이상이면 그냥 앞에서부터 채운다.
 */
export function balancedLines(text: string, maxWidthPx: number, fontSize: number, letterSpacingEm = 0): string[] {
  const greedy = wrapLines(text, maxWidthPx, fontSize, letterSpacingEm);
  if (greedy.length !== 2) return greedy;
  const words = text.split(" ").filter((w) => w.length > 0);
  const widthOf = (s: string) => textWidthEm(s, letterSpacingEm) * fontSize;
  let best = greedy;
  let bestWidth = Math.max(...greedy.map(widthOf));
  for (let i = 1; i < words.length; i++) {
    const first = words.slice(0, i).join(" ");
    const second = words.slice(i).join(" ");
    const widest = Math.max(widthOf(first), widthOf(second));
    if (widest <= maxWidthPx && widest < bestWidth) {
      best = [first, second];
      bestWidth = widest;
    }
  }
  return best;
}
