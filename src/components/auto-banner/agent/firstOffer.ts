import { withJosa } from "@/lib/shop/korean";
import type { IndustryId } from "../brief";
import { OPEN_INDUSTRIES, isOpenIndustry } from "../situations";

/**
 * 먼저 제안 (2026-12-04 대표 "3번도 진행해" — "크리스마스가 3주 남았어요. 작년처럼 케이크 예약 포스터 제작을 원하시나요?").
 * 만들기 첫 화면에서 PROMO 가 다가오는 날에 맞는 홍보물 하나를 먼저 권한다. 누르면 한 줄 부탁과 같은 길로 빠진 것만 묻는다.
 * 글 AI 없이 이 표로만. 다가오는 것이 없으면 권하지 않는다. 앱 밖으로 보내는 알림은 없다.
 */
export type FirstOffer = {
  ask: string;
  /** 손님 말풍선에 들어갈 부탁 ("크리스마스 케이크 예약") */
  what: string;
  industry: IndustryId;
  situation: string;
  /** 포스터에 넣을 글 틀 ([ ] = 손님에게 물을 빈칸) */
  line: string;
  menu?: string;
};

/** 지난 홍보물 하나 (at = 만든 때, 홍보 종류는 2026-12-04 부터 저장) */
export type PastOrder = { industry: string; situation: string; menu: string; at: string };

type Offer = { situation: string; what: string; line: string; menu?: string };
/** 날짜는 해마다 [월, 일]. within = 며칠 전부터 권할지 */
type Season = {
  name: string;
  on: (year: number) => readonly [number, number] | undefined;
  within?: number;
  offers: Partial<Record<IndustryId, Offer>>;
};

const DAY = 86_400_000;
const WITHIN = 35;
const YEARLY = (m: number, d: number) => () => [m, d] as const;
/** 음력 명절 (해마다 다름 — 표가 끝나면 그 명절은 권하지 않음) */
const SEOL: Readonly<Record<number, readonly [number, number]>> = {
  2027: [2, 7],
  2028: [1, 27],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
};
const CHUSEOK: Readonly<Record<number, readonly [number, number]>> = {
  2027: [9, 15],
  2028: [10, 3],
  2029: [9, 22],
  2030: [9, 12],
  2031: [10, 1],
};

const closed = (what: string, ex: string): Season["offers"] =>
  Object.fromEntries(
    [...OPEN_INDUSTRIES].map((i) => [
      i,
      {
        situation: `${i}-holiday`,
        what: `${what} ${i === "clinic" ? "휴진" : "휴무"} 안내`,
        line: `${what} [${ex}] ${i === "clinic" ? "휴진" : "휴무"}`,
      },
    ]),
  );

export const SEASONS: readonly Season[] = [
  {
    name: "새해",
    on: YEARLY(1, 1),
    offers: {
      fitness: {
        situation: "fitness-membership",
        what: "새해 회원권 할인",
        line: "새해 [3개월] 회원권 [20%] 할인",
      },
      skin: {
        situation: "skin-membership",
        what: "새해 관리 패키지",
        line: "새해 관리 [10회] 패키지",
      },
      clinic: { situation: "clinic-holiday", what: "새해 휴진 안내", line: "새해 [1월 1일] 휴진" },
    },
  },
  { name: "설날", on: (y) => SEOL[y], within: 14, offers: closed("설 연휴", "2월 6일~8일") },
  {
    name: "밸런타인데이",
    on: YEARLY(2, 14),
    offers: {
      cafe: {
        situation: "cafe-order",
        what: "밸런타인데이 디저트 예약",
        line: "[밸런타인데이 디저트] 예약",
        menu: "밸런타인데이 디저트",
      },
    },
  },
  {
    name: "봄",
    on: YEARLY(3, 1),
    offers: {
      food: { situation: "food-season", what: "봄 한정 메뉴", line: "봄 한정 [냉이 된장찌개]" },
      cafe: { situation: "cafe-new", what: "봄 한정 메뉴", line: "봄 한정 [딸기 라떼]" },
      fitness: {
        situation: "fitness-membership",
        what: "봄맞이 회원권 할인",
        line: "봄맞이 [3개월] 회원권 [20%] 할인",
      },
      skin: { situation: "skin-season", what: "봄 환절기 관리", line: "봄 환절기 [진정 관리]" },
    },
  },
  {
    name: "화이트데이",
    on: YEARLY(3, 14),
    offers: {
      cafe: {
        situation: "cafe-order",
        what: "화이트데이 디저트 예약",
        line: "[화이트데이 디저트] 예약",
        menu: "화이트데이 디저트",
      },
    },
  },
  {
    name: "어버이날",
    on: YEARLY(5, 8),
    offers: {
      food: {
        situation: "food-group",
        what: "어버이날 가족 모임 예약",
        line: "어버이날 가족 모임 [10명]까지 예약 가능",
      },
      cafe: {
        situation: "cafe-order",
        what: "어버이날 케이크 예약",
        line: "[어버이날 케이크] 예약",
        menu: "어버이날 케이크",
      },
      skin: {
        situation: "skin-anniversary",
        what: "어버이날 관리 할인",
        line: "어버이날 [얼굴 관리] [20%] 할인",
      },
    },
  },
  {
    name: "여름",
    on: YEARLY(6, 1),
    offers: {
      food: { situation: "food-season", what: "여름 한정 메뉴", line: "여름 한정 [물냉면]" },
      cafe: { situation: "cafe-new", what: "여름 한정 메뉴", line: "여름 한정 [수박 주스]" },
      fitness: {
        situation: "fitness-challenge",
        what: "여름맞이 챌린지",
        line: "여름맞이 [30일] 챌린지 모집",
      },
      skin: { situation: "skin-season", what: "여름 진정 관리", line: "여름 [진정 관리]" },
    },
  },
  { name: "8월", on: YEARLY(8, 1), within: 21, offers: closed("여름휴가", "8월 1일~3일") },
  {
    name: "가을",
    on: YEARLY(9, 1),
    offers: {
      food: { situation: "food-season", what: "가을 한정 메뉴", line: "가을 한정 [버섯전골]" },
      cafe: { situation: "cafe-new", what: "가을 한정 메뉴", line: "가을 한정 [밤 라떼]" },
      fitness: {
        situation: "fitness-membership",
        what: "가을 회원권 할인",
        line: "가을 [3개월] 회원권 [20%] 할인",
      },
      skin: { situation: "skin-season", what: "가을 환절기 관리", line: "가을 환절기 [수분 관리]" },
    },
  },
  { name: "추석", on: (y) => CHUSEOK[y], within: 14, offers: closed("추석 연휴", "9월 14일~16일") },
  {
    name: "핼러윈",
    on: YEARLY(10, 31),
    offers: {
      cafe: {
        situation: "cafe-limited",
        what: "핼러윈 한정 디저트",
        line: "핼러윈 한정 [호박 케이크]",
      },
    },
  },
  {
    name: "겨울",
    on: YEARLY(12, 1),
    offers: {
      food: { situation: "food-season", what: "겨울 한정 메뉴", line: "겨울 한정 [굴국밥]" },
      cafe: { situation: "cafe-new", what: "겨울 한정 메뉴", line: "겨울 한정 [유자 에이드]" },
      skin: { situation: "skin-season", what: "겨울 보습 관리", line: "겨울 [보습 관리]" },
    },
  },
  {
    name: "크리스마스",
    on: YEARLY(12, 25),
    offers: {
      cafe: {
        situation: "cafe-order",
        what: "크리스마스 케이크 예약",
        line: "[크리스마스 케이크] 예약",
        menu: "크리스마스 케이크",
      },
      skin: {
        situation: "skin-anniversary",
        what: "크리스마스 관리 할인",
        line: "크리스마스 [얼굴 관리] [20%] 할인",
      },
    },
  },
  {
    name: "올해",
    on: YEARLY(12, 31),
    offers: {
      food: { situation: "food-group", what: "송년회 예약", line: "송년회 [20명]까지 예약 가능" },
    },
  },
];

/** 14일 · 21일처럼 딱 떨어지면 "3주", 아니면 날수 그대로 */
const left = (days: number) => (days >= 14 && days % 7 === 0 ? `${days / 7}주` : `${days}일`);

/**
 * 다가오는 날 중 가장 가까운 것 하나. 업종을 모르면 마지막으로 만든 홍보물의 업종으로.
 * 같은 홍보를 이미 만들었으면 다음 것으로, 작년 이맘때 만들었으면 "작년처럼" (그때 메뉴 이름도 — 가격은 바뀌었을 수 있어 다시 묻는다).
 */
export function firstOffer(
  known: string,
  past: readonly PastOrder[],
  now: Date,
): FirstOffer | null {
  const latest = [...past].sort((a, b) => b.at.localeCompare(a.at)).find((o) => o.industry);
  const industry = (known || latest?.industry || "") as IndustryId | "";
  if (!industry || !isOpenIndustry(industry)) return null;
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const year = kst.getUTCFullYear();
  const today = Date.UTC(year, kst.getUTCMonth(), kst.getUTCDate());
  const next = SEASONS.flatMap((s) => {
    const o = s.offers[industry];
    return o
      ? [year, year + 1].flatMap((y) => {
          const on = s.on(y);
          const day = on ? Date.UTC(y, on[0] - 1, on[1]) : 0;
          const days = Math.round((day - today) / DAY);
          return days >= 3 && days <= (s.within ?? WITHIN) ? [{ s, o, day, days }] : [];
        })
      : [];
  }).sort((a, b) => a.days - b.days);
  /** 그 날을 앞두고 만든 같은 홍보 */
  const madeFor = (situation: string, day: number) =>
    past.find(
      (p) =>
        p.situation === situation &&
        Date.parse(p.at) <= day &&
        Date.parse(p.at) > day - (WITHIN + 5) * DAY,
    );
  const pick = next.find(({ o, day }) => !madeFor(o.situation, day));
  if (!pick) return null;
  const { s, o, day, days } = pick;
  const before = madeFor(o.situation, day - 365 * DAY);
  const menu = before?.menu || o.menu;
  // "크리스마스가 … 크리스마스 케이크"처럼 같은 말을 되풀이하지 않게 ("봄 한정 메뉴"는 그대로)
  const short =
    o.what.startsWith(`${s.name} `) && !o.what.startsWith(`${s.name} 한정`)
      ? o.what.slice(s.name.length + 1)
      : o.what;
  return {
    ask: `${withJosa(s.name, "이/가")} ${left(days)} 남았어요. ${before ? "작년처럼 " : ""}${short} 포스터 제작을 원하시나요?`,
    what: o.what,
    industry,
    situation: o.situation,
    line: o.line,
    ...(menu ? { menu } : {}),
  };
}

/** 오늘부터 days 일 안의 다가오는 날 (업종에 맞는 홍보가 있으면 그 홍보 이름도) — 사장님 앱 홍보 달력이 글 AI 에 주는 사실 */
export function upcomingDays(
  industry: string,
  now: Date,
  days = 45,
): Array<{ name: string; month: number; day: number; what?: string }> {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const year = kst.getUTCFullYear();
  const today = Date.UTC(year, kst.getUTCMonth(), kst.getUTCDate());
  return SEASONS.flatMap((s) =>
    [year, year + 1].flatMap((y) => {
      const on = s.on(y);
      if (!on) return [];
      const left = Math.round((Date.UTC(y, on[0] - 1, on[1]) - today) / DAY);
      const what = s.offers[industry as IndustryId]?.what;
      return left >= 0 && left <= days
        ? [{ name: s.name, month: on[0], day: on[1], left, ...(what ? { what } : {}) }]
        : [];
    }),
  )
    .sort((a, b) => a.left - b.left)
    .map(({ left: _left, ...rest }) => rest);
}
