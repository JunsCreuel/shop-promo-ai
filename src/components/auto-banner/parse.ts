import { formatPrice } from "./copy";
import type { Audience, AutoOptions, MenuItem, Mood, Purpose, ShopInput, Tone } from "./options";

/**
 * 원장님이 입력창에 적은 한 문장에서 가게 정보·옵션을 뽑는다.
 * 1단계는 규칙(낱말 찾기)으로 하고, 다음 단계에서 Claude 가 대신 읽는다.
 * 찾지 못한 값은 비워 두고 화면에서 확인·보충하게 한다 (지어내지 않는다).
 */
export type Parsed = {
  shop: Partial<ShopInput>;
  opt: Partial<AutoOptions>;
  /** 붙여 넣은 주소 (가게 홈페이지·네이버 플레이스) */
  url: { href: string; kind: "naver" | "site" } | null;
  /** 알아낸 것 요약 (화면에 칩으로 보여 줌) */
  found: string[];
};

const PURPOSE_WORDS: [Purpose, RegExp][] = [
  ["holiday", /휴무|쉽니다|쉬어요|휴가|임시\s?휴업/],
  ["price", /가격표|메뉴판|가격\s?안내|메뉴\s?안내/],
  ["membership", /회원권|멤버십|정기권|회차권/],
  ["open", /오픈|개업|새로\s?열|그랜드/],
  ["welcome", /신규|첫\s?방문|처음\s?오/],
  ["event", /이벤트|할인|프로모션|특가|증정/],
];
const MOOD_WORDS: [Mood, RegExp][] = [
  ["luxury", /고급|럭셔리|프리미엄|호텔|우아/],
  ["chic", /시크|세련|블랙|모노|미니멀/],
  ["natural", /자연|내추럴|네추럴|그린|식물|오가닉|숲/],
  ["bright", /화사|귀엽|귀여|핑크|러블리|밝게|사랑스/],
  ["clean", /깔끔|심플|모던|단정/],
  ["warm", /따뜻|포근|아늑|편안/],
];
const TONE_WORDS: [Tone, RegExp][] = [
  ["bold", /강하게|짧게|임팩트|강렬/],
  ["friendly", /친근|편하게|다정|발랄/],
  ["polite", /정중|격식|점잖/],
];
const SIZE_WORDS: [string, RegExp][] = [
  ["xbanner", /x\s?배너|엑스\s?배너/i],
  ["banner3000", /현수막|플래카드|플랜카드/],
  ["a2", /a2/i],
  ["a3", /포스터|a3/i],
  ["a4", /a4|안내문|전단/i],
  ["sns", /인스타|sns|피드|카톡/i],
];

const SHOP_SUFFIX =
  "(?:피부관리실|피부관리|관리실|에스테틱|에스테|스킨케어|스킨랩|스킨|뷰티|살롱|테라피|스파|왁싱|네일|브로우|식당|맛집|분식|떡볶이|김밥|치킨|고깃집|갈비|삼겹살|국밥|해장국|순대|족발|보쌈|횟집|포차|주점|이자카야|카페|베이커리|제과|반점|짬뽕|돈까스|샵|숍)";

/** 7만원 → 70000, 7.5만 → 75000, 70,000원 → 70000 */
function priceToNumber(raw: string): string | null {
  const t = raw.replace(/\s/g, "");
  const man = t.match(/^(\d+(?:\.\d+)?)만(?:원)?$/);
  if (man) return String(Math.round(Number(man[1]) * 10000));
  const won = t.match(/^(\d{1,3}(?:,\d{3})+|\d{4,7})원?$/);
  if (won) return won[1].replace(/,/g, "");
  return null;
}

export function parsePrompt(text: string): Parsed {
  const out: Parsed = { shop: {}, opt: {}, url: null, found: [] };
  const src = text.trim();
  if (!src) return out;

  // 주소
  const urlM = src.match(
    /https?:\/\/[^\s,]+|(?:naver\.me|m?\.?place\.naver\.com|map\.naver\.com)\/[^\s,]+/i,
  );
  if (urlM) {
    const href = urlM[0].startsWith("http") ? urlM[0] : `https://${urlM[0]}`;
    const kind = /naver\.me|place\.naver\.com|map\.naver\.com/i.test(href) ? "naver" : "site";
    out.url = { href, kind };
    out.found.push(kind === "naver" ? "네이버 플레이스 주소" : "가게 홈페이지 주소");
  }
  const body = urlM ? src.replace(urlM[0], " ") : src;

  // 전화번호
  const tel = body.match(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/);
  if (tel) {
    out.shop.phone = tel[0].replace(/[.\s]/g, "-");
    out.found.push(`전화 ${out.shop.phone}`);
  }

  // 가게 이름 (…피부관리실, …에스테틱 등으로 끝나는 말)
  const name = body.match(
    new RegExp(`([가-힣A-Za-z0-9&]+\\s?){0,2}?[가-힣A-Za-z0-9&]*${SHOP_SUFFIX}`),
  );
  if (name) {
    out.shop.name = name[0].trim();
    out.found.push(`가게 ${out.shop.name}`);
  }

  // 기간 (10.1~10.31, 10월 1일 ~ 10월 31일, ~10.31까지)
  const period =
    body.match(
      /\d{1,2}\s?[./월]\s?\d{1,2}\s?일?\s*[~\-—–]\s*(?:\d{1,2}\s?[./월]\s?)?\d{1,2}\s?일?/,
    ) ?? body.match(/~?\s?\d{1,2}\s?[./월]\s?\d{1,2}\s?일?\s?까지/);
  if (period) {
    out.shop.period = period[0]
      .replace(/\s+/g, " ")
      .replace(/\s?[~\-–]\s?/, " — ")
      .trim();
    out.found.push(`기간 ${out.shop.period}`);
  }

  // 마디로 나눠서 혜택·메뉴 찾기
  const parts = body
    .split(/[,\n/·]|(?<=[.!?])\s/)
    .map((p) => p.trim())
    .filter(Boolean);
  const menus: MenuItem[] = [];
  for (const part of parts) {
    if (
      (!out.shop.benefit &&
        /\d+\s?%|할인|증정|무료|1\+1|반값/.test(part) &&
        !/^\d/.test(part.replace(/[^\d가-힣%]/g, ""))) ||
      (!out.shop.benefit && /(첫\s?방문|신규|오픈\s?기념).*(\d+\s?%|할인|증정|무료)/.test(part))
    ) {
      const m = part.match(
        /((?:첫\s?방문|신규|오픈\s?기념|재방문|회원)\s?)?[^\s]*\s?\d+\s?%\s?(?:할인|off|OFF)?|[^\s]*\s?(?:증정|무료\s?체험|1\+1|반값)/,
      );
      if (m) out.shop.benefit = m[0].trim().replace(/\s+/g, " ");
    }
    // 메뉴 이름 + 가격 (수분관리 7만원, 각질 정돈 60,000원)
    for (const mm of part.matchAll(
      /([가-힣A-Za-z][가-힣A-Za-z·\s]{1,14}?)\s*(\d+(?:\.\d+)?\s?만\s?원?|\d{1,3}(?:,\d{3})+\s?원?|\d{4,7}\s?원)/g,
    )) {
      const price = priceToNumber(mm[2]);
      const nm = mm[1].trim().replace(/^(그리고|및|또|가격은?)\s*/, "");
      if (price && nm && !new RegExp(SHOP_SUFFIX + "$").test(nm)) menus.push({ name: nm, price });
    }
  }
  if (out.shop.benefit) out.found.push(`혜택 ${out.shop.benefit}`);
  if (menus.length) {
    out.shop.menus = menus.slice(0, 8);
    out.found.push(
      `메뉴 ${menus.length}개 (${menus
        .map((m) => `${m.name} ${formatPrice(m.price)}`)
        .slice(0, 2)
        .join(", ")}${menus.length > 2 ? " …" : ""})`,
    );
  }

  // 옵션
  const pick = <T>(list: [T, RegExp][]) => list.find(([, re]) => re.test(body))?.[0];
  const purpose = pick(PURPOSE_WORDS) ?? (menus.length >= 2 ? "price" : undefined);
  if (purpose) out.opt.purpose = purpose;
  const mood = pick(MOOD_WORDS);
  if (mood) out.opt.mood = mood;
  const tone = pick(TONE_WORDS);
  if (tone) out.opt.tone = tone;
  const audience: Audience | undefined = /[2３3]0대|젊은|대학생|mz/i.test(body)
    ? "young"
    : /[45]0대|중년|어머님/.test(body)
      ? "middle"
      : undefined;
  if (audience) out.opt.audience = audience;
  const sizes = SIZE_WORDS.filter(([, re]) => re.test(body)).map(([id]) => id);
  if (sizes.length) out.opt.sizes = sizes;
  return out;
}

/** 🎲 예시 문장 */
export const EXAMPLES = [
  "해운대 피부관리실, 가을 이벤트 현수막 만들어줘. 첫 방문 20% 할인 10.1~10.31",
  "서면 라온에스테틱 가격표 고급스럽게. 수분관리 7만원, 각질 정돈 6만원, 리프팅 9만원",
  "광안리 소이스킨 오픈해요! 오픈 기념 30% 할인, 화사하게 X배너랑 포스터",
  "연산동 숲테라피 10.3~10.5 휴무 공지 깔끔하게",
  "전포동 맛나떡볶이 X배너 강렬하게. 1인세트 12,500원, 풍족세트 27,500원",
  "부산대 앞 화로고깃집 오픈! 생삼겹 1인 15,900원 재밌는 말투로",
  "센텀 미엘뷰티 회원권 10회권 60만원, 20회권 110만원 시크하게",
];

/** 스타일 칸 글에서 분위기 찾기 (없으면 undefined) */
export function moodFrom(text: string): Mood | undefined {
  return MOOD_WORDS.find(([, re]) => re.test(text))?.[0];
}
