import { LOCALES, type Country } from "./locales";

/** 나라별 표기 조각 (나라를 늘릴 때 여기에 한 칸 더한다) */
const WORDS: Record<Country, { intl: string; won: (n: string) => string; free: string; date: (y: number, m: number, d: number, withYear: boolean, weekday: number) => string; until: (date: string) => string; range: (a: string, b: string) => string; phonePrefix: RegExp; phoneRules: { re: RegExp; split: number[] }[] }> = {
  KR: {
    intl: "ko-KR",
    won: (n) => `${n}원`,
    free: "무료",
    // 결과 문구의 날짜 형식은 이것 하나 (2026-11-13 사용자 지시: "11월 30일(일)")
    date: (y, m, d, withYear, wd) => `${withYear ? `${y}년 ` : ""}${m}월 ${d}일(${"일월화수목금토"[wd]})`,
    until: (date) => `${date}까지`,
    range: (a, b) => `${a} ~ ${b}`,
    phonePrefix: /^\s*\+82\s*-?\s*/,
    phoneRules: [
      { re: /^01[016789]\d{8}$/, split: [3, 4, 4] }, // 휴대폰 11자리
      { re: /^01[016789]\d{7}$/, split: [3, 3, 4] }, // 옛 휴대폰 10자리
      { re: /^02\d{8}$/, split: [2, 4, 4] }, // 서울
      { re: /^02\d{7}$/, split: [2, 3, 4] },
      { re: /^0[3-6][1-5]\d{8}$/, split: [3, 4, 4] }, // 지역 번호
      { re: /^0[3-6][1-5]\d{7}$/, split: [3, 3, 4] },
      { re: /^070\d{8}$/, split: [3, 4, 4] }, // 인터넷 전화
      { re: /^050\d{9}$/, split: [4, 4, 4] }, // 안심번호 050X
      { re: /^080\d{7}$/, split: [3, 3, 4] }, // 수신자 부담
      { re: /^1[5689]\d{6}$/, split: [4, 4] }, // 대표번호 1588-0000
    ],
  },
};

/**
 * 가격·날짜·전화번호 표기를 한곳에서 (2026-11-13 사용자 지시: 해외 확장 때 다시 짜지 않도록).
 * 지금은 한국 형식만 있다. 화면 입력을 정리(parse)하는 함수와 결과 문구에 넣을 표기(format)를 같이 둔다.
 * 결과 문구 검증(2단계)은 여기서 만든 표기 문자열이 그대로 들어갔는지 본다.
 */

// ── 가격 ──

/** "39,000", "39000원", " 39 000 " → 39000. 숫자가 아니면 null */
export function parsePrice(raw: string | number | null | undefined, country: Country = "KR"): number | null {
  if (typeof raw === "number") return Number.isInteger(raw) && raw >= 0 ? raw : null;
  const unit = WORDS[country].won("").trim();
  const s = (raw ?? "").replaceAll(unit, "").replace(/[\s,₩]/g, "");
  if (!/^\d{1,9}$/.test(s)) return null;
  return Number(s);
}

/** 39000 → "39,000원", 0 → "무료" */
export function formatPrice(won: number, country: Country = "KR"): string {
  const w = WORDS[country];
  if (won === 0) return w.free;
  return w.won(won.toLocaleString(w.intl));
}

/** 입력 칸에 보여 줄 모양: "39000" → "39,000" (숫자가 아니면 숫자만 남김) */
export function priceInputValue(raw: string, country: Country = "KR"): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
  return digits ? Number(digits).toLocaleString(WORDS[country].intl) : "";
}

/** 정가 → 행사가 할인율. 반올림한 정수 % (2026-11-13 사용자 지시). 정가가 없거나 할인이 아니면 null */
export function discountPercent(regular: number | null, event: number): number | null {
  if (!regular || regular <= 0 || event < 0 || event >= regular) return null;
  const p = Math.round((1 - event / regular) * 100);
  return p >= 1 ? p : null;
}

export function formatPercent(p: number, country: Country = "KR"): string {
  return `${p.toLocaleString(WORDS[country].intl)}%`;
}

// ── 전화번호 ──

/** 입력값에서 숫자만 꺼내 규칙에 맞으면 숫자 문자열, 아니면 null */
export function parsePhone(raw: string | null | undefined, country: Country = "KR"): string | null {
  const w = WORDS[country];
  const digits = (raw ?? "").replace(w.phonePrefix, "0").replace(/\D/g, "");
  return w.phoneRules.some((p) => p.re.test(digits)) ? digits : null;
}

/** "01012345678" → "010-1234-5678" (규칙에 안 맞으면 받은 그대로) */
export function formatPhone(digits: string, country: Country = "KR"): string {
  const rule = WORDS[country].phoneRules.find((p) => p.re.test(digits));
  if (!rule) return digits;
  const out: string[] = [];
  let i = 0;
  for (const n of rule.split) {
    out.push(digits.slice(i, i + n));
    i += n;
  }
  return out.join("-");
}

// ── 날짜 ──

/** "2026-11-30" 이 실제로 있는 날짜인지 */
export function isIsoDate(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * 날짜·시간 표시 "11월 19일 오후 05:33" (2026-11-19: 내 디자인 날짜가 서버 시간 UTC 로 보이던 것 — 서버에서 그리는 화면은 꼭 이걸로).
 * 빈 값·잘못된 값은 빈 글.
 */
export function formatDateTime(iso: string, country: Country = "KR"): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(WORDS[country].intl, { timeZone: LOCALES[country].timeZone, month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** 그 나라 시간으로 오늘 날짜 "YYYY-MM-DD" */
export function todayIn(country: Country = "KR", now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: LOCALES[country].timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** "2026-11-30" → 요일 (0 = 일요일) */
export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "2026-11-30" → "11월 30일(월)" (withYear 면 "2026년 11월 30일(월)") */
export function formatDate(iso: string, withYear = false, country: Country = "KR"): string {
  const [y, m, d] = iso.split("-").map(Number);
  return WORDS[country].date(y, m, d, withYear, weekdayOf(iso));
}

/**
 * 행사 기간 표기. 시작일이 있으면 "11월 1일(일) ~ 11월 30일(월)", 없으면 "11월 30일(월)까지".
 * 해가 바뀌는 기간은 두 날짜 모두 연도를 붙인다.
 */
export function formatPeriod(start: string | null, end: string, country: Country = "KR"): string {
  const w = WORDS[country];
  if (!start) return w.until(formatDate(end, false, country));
  const crossYear = start.slice(0, 4) !== end.slice(0, 4);
  return w.range(formatDate(start, crossYear, country), formatDate(end, crossYear, country));
}

// ── 소요 시간 · 지역 (2.1 피드 문구 보강, 2026-11-13) ──

/** 60 → "60분" */
export function formatDuration(min: number, _country: Country = "KR"): string {
  void _country;
  return `${min}분`;
}

/**
 * 주소에서 해시태그용 지역을 뽑는다. "부산광역시 남구 용호로 100" → "부산 남구", "서울 마포구 망원로" → "서울 마포구".
 * 시·도 이름은 줄여 쓰고, 구·군·시 하나까지만. 주소가 없거나 알아볼 수 없으면 null.
 */
export function regionOf(address: string | null | undefined, _country: Country = "KR"): string | null {
  void _country;
  const tokens = (address ?? "").trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  const top = tokens[0]
    .replace(/(특별자치시|특별자치도|특별시|광역시|자치시|자치도)$/, "")
    .replace(/^(경)상(남|북)도$|^(전)라(남|북)도$|^(충)청(남|북)도$/, (...g: string[]) => `${g[1] ?? g[3] ?? g[5]}${g[2] ?? g[4] ?? g[6]}`)
    .replace(/도$/, "");
  const sub = tokens.slice(1, 3).find((t) => /(구|군|시)$/.test(t));
  const out = [top, sub].filter(Boolean).join(" ");
  return out || null;
}
