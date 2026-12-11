import { INDUSTRIES, type IndustryId } from "../brief";
import { OPEN_INDUSTRIES, formFor, situationById, situationsFor } from "../situations";
import { fillOf } from "../situationExamples";
import { cutSaid } from "../priceCut";

/**
 * 진짜 문답 (P-023 2단계, 2026-11-29 대표 "오픈 이벤트 포스터 만들고 싶어라고 하면 문답을 해 주면서", 안 = docs/design/ux-review-2026-11-26/agent-qa.md).
 * 사장님이 자유롭게 적은 글을 글 AI(/api/auto/understand, claude-haiku-5-5)가 칸에 나눠 넣는다. 이 파일은 서버·화면이 같이 쓰는 순수 부분:
 * - 글 AI 에게 보여 줄 고를 수 있는 업종 · 상황 · 칸 목록 (우리 표 situations.ts 에서)
 * - 글 AI 가 돌려준 값 검사: 표에 없는 id · 사장님 글에 없는 숫자 · 글에 없는 이름은 버린다 (지어 넣지 않음)
 * 질문 순서 · 질문 말 · "이렇게 만들게요" 카드 문장은 우리 표(chatFlow.ts)가 정한다 — 글 AI 는 칸 채우기만.
 */

/** 손님에게 엶 (2026-12-01 대표 "손님이 문답하는 형식으로 진행할 거야"): 로그인 전에도 — 횟수 제한은 서버 /api/auto/understand (같은 연결 하루 30 · 계정 100 · 전체 3,000) */
export const UNDERSTAND_OPEN = true;
/** 한 번에 읽는 글 길이 */
export const UNDERSTAND_MAX = 400;

export type UnderstandGoods = "a2" | "a4" | "web" | "sns";
const GOODS: readonly UnderstandGoods[] = ["a2", "a4", "web", "sns"];

/** 글 AI 가 돌려주는 날 값 (서버 zod 로 꼴만 본 것) */
export type UnderstandRaw = {
  industry: string;
  situation: string;
  goods: string;
  shopName: string;
  menuName: string;
  price: string;
  date: string;
  benefit: string;
  people: string;
  extra: { key: string; value: string }[];
  fixes: { from: string; to: string }[];
};

/** 검사를 거친 값 (빈 칸은 빠짐) */
export type Understood = {
  industry?: IndustryId;
  situation?: string;
  goods?: UnderstandGoods;
  shopName?: string;
  menuName?: string;
  price?: string;
  date?: string;
  benefit?: string;
  people?: string;
  extra?: Record<string, string>;
  /** 흔한 오타로 보이는 낱말 — 말없이 고치지 않고 손님에게 묻는다 ("혹시 '쯔유'인가요?") */
  fixes?: { from: string; to: string }[];
};

/**
 * 글 AI 에게 줄 표: 열린 업종과 그 상황 · 상황마다 칸 (짧은 줄로).
 * 업종이 정해져 있어도 열린 업종 전부 (그 업종이 먼저) — 글에 다른 업종이 적혀 있으면 글이 이긴다 (P-029 A 1, 2026-12-01 손님 시험: 카페로 정해진 채 헬스 글을 쓰면 카페 상황만 골랐음)
 */
const INDUSTRY_NOTE: Partial<Record<IndustryId, string>> = {
  skin: " — 에스테틱 · 피부관리실. 피부과는 clinic",
  clinic: " — 의사가 진료하는 곳: 피부과 · 성형외과 · 치과 · 한의원 · 정형외과 · 안과 · 내과",
};
export function candidateTable(industry: IndustryId | ""): string {
  const inds = [...OPEN_INDUSTRIES].sort((a, b) => Number(b === industry) - Number(a === industry));
  const lines: string[] = [];
  for (const ind of inds) {
    lines.push(
      `# ${ind} (${INDUSTRIES.find((i) => i.id === ind)?.label ?? ind})${INDUSTRY_NOTE[ind] ?? ""}`,
    );
    for (const s of situationsFor(ind)) {
      const f = formFor(s, ind);
      const fields = [
        f.menus ? "menuName/price" : "",
        f.offer ? "benefit/date" : "",
        ...f.extras.map((x) => `${x.key}=${x.label}${x.date ? "(날짜)" : ""}`),
      ]
        .filter(Boolean)
        .join(", ");
      lines.push(`- ${s.id} | ${s.label} | ${fields}`);
    }
  }
  return lines.join("\n");
}

const squash = (s: string) => s.replace(/\s+/g, "");
const KO_NUM: Readonly<Record<string, number>> = {
  일: 1,
  이: 2,
  삼: 3,
  사: 4,
  오: 5,
  육: 6,
  칠: 7,
  팔: 8,
  구: 9,
};
/** 말로 적은 금액 → 숫자 ("9천원" · "3만 8천원" · "만오천원" → 9000 · 38000 · 15000). 2026-12-04 운영 시험: "9천원, 온기국밥"의 가격이 빠졌음 */
export function spokenAmounts(text: string): string[] {
  const re =
    /(?:(\d+(?:\.\d+)?|[일이삼사오육칠팔구])?\s*(만)\s*)?(?:(\d+(?:\.\d+)?|[일이삼사오육칠팔구])?\s*(천)\s*)?(?:(\d+(?:\.\d+)?|[일이삼사오육칠팔구])?\s*(백)\s*)?(\d{1,4})?\s*(원)?/g;
  const num = (v: string | undefined) => (v === undefined ? 1 : (KO_NUM[v] ?? Number(v)));
  return Array.from(text.matchAll(re)).flatMap((m) => {
    if (!(m[2] || m[4] || m[6]) || !(m[8] || /\d/.test(m[0]))) return [];
    const sum =
      (m[2] ? num(m[1]) * 10000 : 0) +
      (m[4] ? num(m[3]) * 1000 : 0) +
      (m[6] ? num(m[5]) * 100 : 0) +
      Number(m[7] ?? 0);
    return [String(Math.round(sum))];
  });
}
/** 값 속 숫자가 모두 사장님 글에 있나 (가격 · 날짜 · 할인율을 지어내면 버림) */
export function numbersIn(value: string, text: string): boolean {
  const have = new Set([...(text.replace(/,/g, "").match(/\d+/g) ?? []), ...spokenAmounts(text)]);
  return (value.replace(/,/g, "").match(/\d+/g) ?? []).every((n) => have.has(n));
}
/**
 * 업종을 부르는 말이지 가게 이름이 아닌 것 ("국밥집인데 …" · "헬스장 PT 할인"). 2026-12-04 운영 시험: "국밥집"이 가게 이름으로 들어가 뒤에 적은 "온기국밥"이 무시됐음.
 * 이름으로 잘못 넣는 것보다 다시 묻는 편이 낫다
 */
const GENERIC_SHOP =
  /^(?:우리|저희|동네|작은)?(?:(?:국밥|고기|고깃|빵|밥|술|치킨|피자|분식|커피|케이크|디저트|떡볶이|김밥|국수|냉면|족발|보쌈|횟|회|찻|꽃|옷|라멘|파스타|돈가스|떡)(?:집|가게|점|전문점)|가게|매장|카페|커피숍|식당|음식점|레스토랑|베이커리|제과점|포차|호프집?|헬스장?|짐|피티샵|PT샵|필라테스(?:샵|센터)?|요가(?:원|센터)?)$/i;
export const genericShop = (name: string) => GENERIC_SHOP.test(squash(name));
/** 글에 "카페 온도"라고 적었는데 "온도"만 돌아오면 앞에 붙은 업종 말까지 (2026-12-04 실서버 4번 중 3번) */
const fullName = (name: string, text: string) => {
  const at = text.indexOf(name);
  const kind =
    at > 0
      ? /(?:^|[\s,.])((?:카페|식당|분식|포차|주점|베이커리|필라테스|요가)\s)$/.exec(
          text.slice(0, at),
        )
      : null;
  return kind ? `${kind[1].trim()} ${name}` : name;
};
/** 이름 · 낱말이 사장님 글에 그대로 있나 (띄어쓰기는 무시) */
export const wordIn = (value: string, text: string) => squash(text).includes(squash(value));

/** 글에 만들 것을 말했나 (글 AI 가 빠뜨려도 규칙으로 — 2026-11-29 운영 시험: "포스터 만들고 싶어"인데 상품이 비어 오픈 안내 추천인 전단지로 바뀜) */
export function goodsIn(text: string): UnderstandGoods | undefined {
  const hits: [number, UnderstandGoods][] = (
    [
      [/포스터/, "a2"],
      [/전단/, "a4"],
      [/웹\s*배너|배너/, "web"],
      [/인스타|피드|sns/i, "sns"],
    ] as const
  ).flatMap(([re, g]) => {
    const i = text.search(re);
    return i >= 0 ? [[i, g] as [number, UnderstandGoods]] : [];
  });
  return hits.sort((a, b) => a[0] - b[0])[0]?.[1];
}

/** 홍보물에 넣을 글이 아니라 만들어 달라는 부탁인가 ("오픈 이벤트 포스터 만들고 싶어") — 그러면 글을 그대로 넣지 않고 표의 틀로 짠다 */
export function isRequest(text: string): boolean {
  return (
    /(만들고\s*싶|만들어\s*(줘|주세요|주실|주라)|만들래|만들어야|만들려고|부탁|해\s*줘|해\s*주세요)/.test(
      text,
    ) || goodsIn(text) !== undefined
  );
}

/** 업종이 글에 분명히 적혔나 (정해진 업종을 글 AI 짐작만으로 바꾸지 않게 — 낱말이 있을 때만 바꾼다) */
const INDUSTRY_WORDS: Partial<Record<IndustryId, RegExp>> = {
  skin: /에스테틱|에스테|피부\s*(?:관리|샵)|스킨\s*(?:케어|랩)|(?:얼굴|수분|보습|진정|탄력|모공|윤곽|두피|바디|전신)\s*관리|헤드\s*스파|경락|필링/,
  clinic:
    /병원|의원|한의원|치과|내과|외과|소아과|피부과|안과|이비인후과|산부인과|정형외과|진료|휴진|의료진/,
  fitness: /헬스|PT|피티|필라테스|요가|짐|gym|운동|트레이너|회원권|바디\s*프로필|크로스핏|스피닝/i,
  cafe: /카페|커피|아메리카노|라떼|음료|디저트|베이커리|빵|케이크|쿠키|마카롱|베이글|크루아상|원두|브런치|스무디|에이드/,
  food: /식당|음식점|밥집|국밥|찌개|탕|정식|백반|고기|치킨|피자|분식|라멘|국수|냉면|족발|보쌈|횟집|회식|술집|포차|오뎅|김밥|떡볶이|돈가스|짜장|짬뽕|덮밥|갈비|삼겹살|파스타|한식|중식|일식/,
};
export function industryIn(industry: string, text: string): boolean {
  return Boolean(INDUSTRY_WORDS[industry as IndustryId]?.test(text));
}

/** 손님이 할인을 말했나 */
const DISCOUNT_SAID = /할인|%|세일|반값|1\s*\+\s*1|원\s*플러스\s*원|off/i;
/**
 * 그 상황을 고르면 손님이 말하지 않은 할인이 붙나 (P-029 A 후속, 2026-12-01 운영 시험: "신규 등록하면 PT 2회 무료"가 "회원권 할인"으로 잡혀 넣을 글이 "3개월 회원권 할인"이 됨).
 * 상황 이름(머리글)이나 예시 틀에 할인 · 1+1 이 있는데 글에 할인 낱말이 없으면 true — 그 상황은 고르지 않고 손님에게 묻는다.
 */
export function fakesDiscount(situationId: string, text: string): boolean {
  const s = situationById(situationId);
  if (!s) return false;
  const claims = /할인|1\+1/.test(s.label) || /할인|%|1\+1/.test(fillOf(s.id).text);
  // 가격을 내린 글("9,000원에서 8,000원으로 내렸어요")도 할인을 말한 것 (P-029 A 후속 3)
  return claims && !DISCOUNT_SAID.test(text) && !cutSaid(text);
}

/**
 * 피부과를 에스테틱으로 읽은 답을 병원으로 (2026-12-04 운영 시험 "피부과 초음파 리프팅 포스터 만들어 줘" → skin-new, 가격을 물음).
 * 시술 홍보는 메뉴 이름 대신 시술 이름 칸을 쓴다.
 */
function clinicFix(raw: UnderstandRaw, t: string): UnderstandRaw {
  const wrong = raw.industry === "skin" && industryIn("clinic", t) && !industryIn("skin", t);
  const r = wrong ? { ...raw, industry: "clinic", situation: "clinic-treatment" } : raw;
  if (
    r.situation !== "clinic-treatment" ||
    !r.menuName.trim() ||
    r.extra.some((x) => x.key === "treatment")
  )
    return r;
  return { ...r, menuName: "", extra: [...r.extra, { key: "treatment", value: r.menuName }] };
}

/** 관리 이름 앞의 몸 부위까지 ("에스테틱 등 관리 60분"의 "등"을 "그 밖에"로 읽어 "관리 60분"만 남았음) */
function withPart(name: string, t: string): string {
  const at = t.indexOf(name);
  const part =
    at > 0 && /^(?:관리|케어|마사지|테라피|제모)/.test(name)
      ? /(?:^|\s)((?:등|목|얼굴|어깨|팔|다리|복부|두피|전신|허리|손|발)\s+)$/.exec(t.slice(0, at))
      : null;
  return part ? `${part[1].trim()} ${name}` : name;
}
export function checkUnderstood(
  said: UnderstandRaw,
  text: string,
  current: { industry: IndustryId | ""; situation: string },
): Understood {
  const out: Understood = {};
  const t = text.slice(0, UNDERSTAND_MAX);
  const raw = clinicFix(said, t);
  const open = OPEN_INDUSTRIES.has(raw.industry as IndustryId);
  // 글에서 읽은 업종이 지금 업종을 이긴다 — 업종이 비었거나, 글에 그 업종 낱말이 분명할 때 (P-029 A 1)
  const switched =
    open &&
    Boolean(current.industry) &&
    raw.industry !== current.industry &&
    industryIn(raw.industry, t);
  if (open && (!current.industry || switched)) out.industry = raw.industry as IndustryId;
  const ind = (out.industry || current.industry || raw.industry) as IndustryId;
  const curSit = switched ? "" : current.situation;
  const sitId = curSit || raw.situation;
  if (
    !curSit &&
    situationsFor(ind).some((s) => s.id === raw.situation) &&
    !fakesDiscount(raw.situation, t)
  )
    out.situation = raw.situation;
  if (GOODS.includes(raw.goods as UnderstandGoods)) out.goods = raw.goods as UnderstandGoods;
  else if (goodsIn(t)) out.goods = goodsIn(t);
  const s = (v: string, max: number) => v.trim().slice(0, max);
  if (raw.shopName.trim() && wordIn(raw.shopName, t) && !genericShop(raw.shopName))
    out.shopName = s(fullName(raw.shopName.trim(), t), 40);
  if (raw.menuName.trim() && wordIn(raw.menuName, t))
    out.menuName = s(withPart(raw.menuName.trim(), t), 40);
  const price = raw.price.replace(/[^\d]/g, "");
  if (price && numbersIn(price, t)) out.price = price;
  // 날짜 · 혜택 · 인원은 숫자가 글에 있을 때만 (숫자 없는 "이번 주말" 같은 말은 글에 그대로 있어야)
  for (const k of ["date", "benefit", "people"] as const) {
    const v = raw[k].trim();
    if (v && (/\d/.test(v) ? numbersIn(v, t) : wordIn(v, t))) out[k] = s(v, 60);
  }
  const keys = new Set(formFor(situationById(sitId), ind).extras.map((x) => x.key));
  const extra = Object.fromEntries(
    raw.extra
      .filter(
        (x) =>
          keys.has(x.key) &&
          x.value.trim() &&
          (/\d/.test(x.value) ? numbersIn(x.value, t) : wordIn(x.value, t)),
      )
      .map((x) => [x.key, s(x.value, 200)]),
  );
  if (Object.keys(extra).length) out.extra = extra;
  // 오타 제안: 바꿀 낱말이 글에 있고, 고친 말에 새 숫자가 없고, 짧을 때만 (두 개까지)
  const fixes = raw.fixes
    .filter(
      (f) =>
        f.from.trim() &&
        f.to.trim() &&
        f.from !== f.to &&
        t.includes(f.from) &&
        f.to.length <= 20 &&
        !/\d/.test(f.to),
    )
    .slice(0, 2);
  if (fixes.length) out.fixes = fixes.map((f) => ({ from: f.from.trim(), to: f.to.trim() }));
  return out;
}
