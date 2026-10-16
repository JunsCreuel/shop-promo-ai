import type { BookingChannel } from "@/lib/types";
import { ROUTE_PATTERNS } from "./lists";
import { compactLower } from "./text";

/**
 * 지역·경로 짐작 검사 (engine-prompts.md "서버 코드 검사 목록 · 지역·경로 짐작").
 * - 문구 속 "~역"·동네 이름이 region 과 searchNames 에 없으면 → 경고 후 P9
 * - booking.channel 과 다른 예약 경로 이름(네이버, 카톡, 전화, DM)이 있으면 → 후보 제거
 */

export interface RegionData {
  city: string;
  district: string;
  neighborhood: string;
  station: string;
  stationExit: string;
  landmark: string;
  searchNames: string[];
}

/** 역 이름처럼 보이지만 역이 아닌 말 */
const NOT_STATION_SUFFIXES = ["지역", "구역", "영역", "권역", "전역", "해역", "광역", "수역", "성역", "무역", "통역", "번역", "직역", "의역", "이역", "상권역"];
/** "~동"으로 끝나지만 동네가 아닌 흔한 말 */
const NOT_NEIGHBORHOOD = new Set([
  "활동", "행동", "감동", "이동", "자동", "운동", "변동", "공동", "충동", "작동", "진동", "연동", "노동", "소동", "출동",
  "발동", "가동", "기동", "파동", "협동", "생동", "율동", "약동", "수동", "능동", "선동", "거동", "난동", "부동", "유동",
  "언동", "오동", "동동", "흔들동", "마을동",
]);

/** 역·동네 뒤에 자주 오는 말 */
const PLACE_FOLLOWERS = "(?:에서|에|과|와|은|는|이|을|를|의|부터|까지|근처|인근|앞|쪽|방면|일대|골목|주민|으로|로)";
const STATION_TOKEN = new RegExp(`([가-힣]{2,})역(?=$|[^가-힣]|${PLACE_FOLLOWERS})`, "g");
const NEIGHBORHOOD_TOKEN = new RegExp(`([가-힣]{1,})동(?=\\s*(?:근처|인근|일대|골목|주민|에서|에 있|쪽))`, "g");

function knownPlaceText(region: RegionData): string {
  return compactLower(
    [region.city, region.district, region.neighborhood, region.station, region.stationExit, region.landmark, ...region.searchNames].join("|"),
  );
}

/** "~역" 처럼 보이는 장소 이름을 가린다 (금지어 검사가 "서면역"의 "면역"을 잘못 잡지 않게) */
export function maskPlaceTokens(text: string): string {
  return text.replace(STATION_TOKEN, (token) => (NOT_STATION_SUFFIXES.some((s) => token.endsWith(s)) ? token : " | "));
}

/** 데이터에 없는 역·동네 이름이 있으면 그 이름을, 없으면 null */
export function findRegionGuess(text: string, region: RegionData): string | null {
  const known = knownPlaceText(region);
  for (const match of text.matchAll(STATION_TOKEN)) {
    const token = `${match[1]}역`;
    if (NOT_STATION_SUFFIXES.some((s) => token.endsWith(s))) continue;
    // "성수역" 이 데이터(역·랜드마크·searchNames 등)에 있으면 괜찮다
    if (known.includes(compactLower(token))) continue;
    return token;
  }
  for (const match of text.matchAll(NEIGHBORHOOD_TOKEN)) {
    const token = `${match[1]}동`;
    if (NOT_NEIGHBORHOOD.has(token) || NOT_NEIGHBORHOOD.has(token.slice(-2))) continue;
    if (known.includes(compactLower(token))) continue;
    return token;
  }
  return null;
}

/** 예약 경로별로 써도 되는 경로 이름 */
const ALLOWED_ROUTES: Record<BookingChannel, Array<keyof typeof ROUTE_PATTERNS>> = {
  naverBooking: ["naver"],
  kakaoChannel: ["kakao"],
  phone: ["phone"],
  instagramDm: ["dm"],
  website: ["website"],
  none: [],
};

/** booking.channel 과 다른 예약 경로 이름이 있으면 그 이름을, 없으면 null */
export function findRouteMismatch(text: string, channel: BookingChannel): string | null {
  const allowed = ALLOWED_ROUTES[channel];
  for (const [key, { pattern, label }] of Object.entries(ROUTE_PATTERNS) as Array<[keyof typeof ROUTE_PATTERNS, { pattern: RegExp; label: string }]>) {
    if (allowed.includes(key)) continue;
    if (pattern.test(text)) return label;
  }
  return null;
}
