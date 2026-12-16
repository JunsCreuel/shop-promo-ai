/** 화면 글자 다루기: *별표* 강조와 줄 나누기 (그리는 곳과 떼어 두어 캔버스 없이 시험한다) */
export type Run = { text: string; hot: boolean };
/** 낱말 하나 = 강조가 섞일 수 있는 조각들 ("*예약*은") */
export type Word = Run[];

/** 별표 짝이 맞지 않으면 강조 없이 읽는다 */
export function toWords(text: string): Word[] {
  const marks = text.split("*").length - 1;
  const source = marks % 2 ? text.replace(/\*/g, "") : text;
  const words: Word[] = [];
  let word: Word = [];
  source.split("*").forEach((part, i) => {
    part.split(/(\s+)/).forEach((piece) => {
      if (!piece) return;
      if (/^\s+$/.test(piece)) {
        if (word.length) words.push(word);
        word = [];
      } else word.push({ text: piece, hot: i % 2 === 1 });
    });
  });
  if (word.length) words.push(word);
  return words;
}

export const wordText = (w: Word) => w.map((r) => r.text).join("");
export const lineText = (line: readonly Word[]) => line.map(wordText).join(" ");

/** 낱말 단위로 줄을 나눈다. 두 줄 이상이면 한 낱말만 남지 않게 줄 길이를 고르게 */
export function breakLines(words: readonly Word[], width: (text: string) => number, max: number): Word[][] {
  const fill = (limit: number) => {
    const lines: Word[][] = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last && width(lineText([...last, w])) <= limit) last.push(w);
      else lines.push([w]);
    }
    return lines;
  };
  let best = fill(max);
  if (best.length < 2) return best;
  const count = best.length;
  for (let limit = max * 0.96; limit > max * 0.4; limit -= max * 0.04) {
    const next = fill(limit);
    if (next.length > count || next.some((l) => width(lineText(l)) > limit)) break;
    best = next;
  }
  return best;
}
