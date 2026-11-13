import { parsePhone } from "./format";
import type { Country } from "./locales";

/**
 * 결과 문구에서 가격·할인율·날짜·전화번호를 숫자로 뽑아낸다 (2026-11-13 사용자 지시: 표기 차이로 정상 결과가 실패하지 않게, 숫자만 뽑아 비교).
 * 예: "39,000원" · "3만 9천원" · "3.9만원" → 39000 / "11월 30일(월)" · "11.30" → 11월 30일
 * 나라마다 표기가 달라 나라별로 둔다 (지금은 한국만).
 */

export type FoundDate = { y: number | null; m: number; d: number; weekday: number | null };

type Extractor = {
  /** 소요 시간 (분): "60분" · "1시간 30분" · "1시간" */
  durations(text: string): number[];
  /** 횟수·개수·사람 수: "3회" · "4가지" · "3단계" · "2번" · "100명" */
  counts(text: string): number[];
  prices(text: string): number[];
  percents(text: string): number[];
  dates(text: string): FoundDate[];
  phones(text: string): string[];
  /** 결과 문구에서 예약 방법을 알아보는 낱말 (인스타 본문의 "프로필 링크에서 예약"도 온라인 예약 안내로 본다, 2026-11-13 사용자 예시) */
  bookingWords: { naver: string[]; phone: string[] };
  /** 댓글을 부르는 말 (마무리 문단이 "댓글로 나눠 주세요!"처럼 물음표 없이 끝나도 인정) */
  commentWords: string[];
  /** 0원을 나타내는 말 */
  freeWords: string[];
};

const WEEKDAYS_KR = "일월화수목금토";

const KR: Extractor = {
  durations(text) {
    const out: number[] = [];
    const s = text.replace(/(\d+)\s*시간(?:\s*(\d+)\s*분)?/g, (...g: string[]) => {
      out.push(Number(g[1]) * 60 + (g[2] ? Number(g[2]) : 0));
      return " ";
    });
    for (const m of s.matchAll(/(\d+)\s*분(?!의)/g)) out.push(Number(m[1]));
    return out;
  },
  counts(text) {
    return [...text.matchAll(/(\d+)\s*(?:회|가지|단계|번|명)(?![지길호])/g)].map((m) => Number(m[1]));
  },
  prices(text) {
    const out: number[] = [];
    let s = text;
    const take = (re: RegExp, f: (m: RegExpExecArray) => number) => {
      s = s.replace(re, (...args) => {
        const m = args.slice(0, -2) as unknown as RegExpExecArray;
        const v = f(m);
        if (Number.isFinite(v)) out.push(Math.round(v));
        return " ";
      });
    };
    take(/(\d+)\s*만\s*(\d)\s*천\s*원/g, (m) => Number(m[1]) * 10000 + Number(m[2]) * 1000);
    take(/(\d+(?:\.\d+)?)\s*만\s*원/g, (m) => Number(m[1]) * 10000);
    take(/(\d+)\s*천\s*원/g, (m) => Number(m[1]) * 1000);
    take(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/g, (m) => Number(m[1].replace(/,/g, "")));
    return out;
  },
  percents(text) {
    return [...text.matchAll(/(\d{1,3}(?:\.\d+)?)\s*(?:%|％|퍼센트|프로)/g)].map((m) => Number(m[1]));
  },
  dates(text) {
    const out: FoundDate[] = [];
    const wd = (c: string | undefined) => (c ? WEEKDAYS_KR.indexOf(c) : -1);
    let s = text.replace(/(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:\s*\(\s*([일월화수목금토])\s*\))?/g, (...g: string[]) => {
      const [, y, m, d, w] = g;
      out.push({ y: y ? Number(y) : null, m: Number(m), d: Number(d), weekday: wd(w) >= 0 ? wd(w) : null });
      return " ";
    });
    // "11.30" · "11/30" (가격 3.9만원·전화번호 같은 것은 빼고)
    s = s.replace(/(?<![\d.,])(\d{1,2})\s*[./]\s*(\d{1,2})(?![\d,]|\s*(?:만|천|원|%|퍼센트|프로|점))(?:\s*\(\s*([일월화수목금토])\s*\))?/g, (...g: string[]) => {
      const [, m, d, w] = g;
      out.push({ y: null, m: Number(m), d: Number(d), weekday: wd(w) >= 0 ? wd(w) : null });
      return " ";
    });
    void s;
    return out.filter((x) => x.m >= 1 && x.m <= 12 && x.d >= 1 && x.d <= 31);
  },
  phones(text) {
    const out: string[] = [];
    for (const m of text.matchAll(/(?<!\d)(?:(?:\+82[\s-]?)?\d{2,4}[\s.)-]*\d{3,4}[\s.-]*\d{4}|1[5689]\d{2}[\s.-]*\d{4})(?!\d)/g)) {
      const digits = parsePhone(m[0], "KR");
      if (digits) out.push(digits);
    }
    return out;
  },
  bookingWords: { naver: ["네이버", "프로필"], phone: ["전화", "☎", "📞"] },
  commentWords: ["댓글"],
  freeWords: ["무료"],
};

const EXTRACTORS: Record<Country, Extractor> = { KR };

export function extractorFor(country: Country): Extractor {
  return EXTRACTORS[country];
}

/** 띄어쓰기를 무시하고 들어 있는지 */
export function containsLoose(text: string, part: string): boolean {
  const n = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  return n(part) !== "" && n(text).includes(n(part));
}
