import type { CustomerLook } from "@/components/auto-banner/fullEngine";

/**
 * 가게 취향 (2026-12-04 대표 "2번도 진행해": 고른 시안과 수정 요청에서 취향을 기억해 다음 홍보물에 반영, 사장님이 보고 지울 수 있게).
 * 손님이 적은 글은 저장하지 않고 아래 정해진 항목으로만 남긴다 — 그림 지시문에 남의 글이 섞이지 않고, 서로 반대되는 취향은 새 것이 이긴다.
 * 화면 · 서버가 같이 쓰는 순수 부분. 그리는 말(영어)은 서버에만 (tasteDraw.ts).
 */

/** axes = 같은 축이면 새 것이 예전 것을 밀어냄 · said = 손님 말에 이 말이 있어야 남김 (지어내지 않게) */
type Style = { label: string; axes: readonly string[]; said: RegExp };

const STYLES = {
  "bg-light": { label: "밝은 배경", axes: ["bg"], said: /밝|환하|환한|화사|어두|어둡|칙칙/ },
  "bg-dark": { label: "어두운 배경", axes: ["bg"], said: /어두|어둡|다크|밝/ },
  "type-big": { label: "큰 글씨", axes: ["size"], said: /크게|큰|크기|키워|작아|작은/ },
  "type-bold": { label: "굵은 글씨", axes: ["weight"], said: /굵|두껍|두꺼|얇|가는|가늘/ },
  "type-thin": { label: "가는 글씨", axes: ["weight"], said: /얇|가는|가늘|굵|두껍|두꺼/ },
  "type-hand": { label: "손글씨 느낌", axes: ["shape"], said: /손글씨|붓글씨|캘리/ },
  "type-clean": {
    label: "반듯한 글씨",
    axes: ["shape"],
    said: /반듯|고딕|또박|손글씨|붓글씨|캘리/,
  },
  calm: {
    label: "차분한 색감",
    axes: ["tone"],
    said: /차분|은은|잔잔|연하|연한|튀|진하|진한|촌스/,
  },
  vivid: { label: "선명한 색감", axes: ["tone"], said: /선명|쨍|진하|진한|강렬|튀|연하|연한|밋밋/ },
  warm: { label: "따뜻한 색감", axes: ["temp"], said: /따뜻|따듯|포근|차가|차갑/ },
  cool: { label: "시원한 색감", axes: ["temp"], said: /시원|차가|차갑|따뜻|따듯/ },
  simple: {
    label: "단순한 구성",
    axes: ["room"],
    said: /단순|심플|깔끔|여백|복잡|정신없|지저분|장식/,
  },
  rich: { label: "풍성한 구성", axes: ["room"], said: /풍성|화려|꽉|채워|허전|비어|심심|밋밋/ },
} as const satisfies Record<string, Style>;

const COLORS = {
  red: { label: "빨간색", said: /빨강|빨간|빨갛|붉|레드/ },
  orange: { label: "주황색", said: /주황|오렌지/ },
  yellow: { label: "노란색", said: /노랑|노란|노랗|옐로/ },
  green: { label: "초록색", said: /초록|녹색|그린/ },
  blue: { label: "파란색", said: /파랑|파란|파랗|하늘색|남색|네이비|블루/ },
  purple: { label: "보라색", said: /보라|퍼플/ },
  pink: { label: "분홍색", said: /분홍|핑크/ },
  brown: { label: "갈색", said: /갈색|브라운/ },
  beige: { label: "베이지색", said: /베이지|아이보리|크림색/ },
  black: { label: "검은색", said: /검정|검은|까만|블랙/ },
  white: { label: "흰색", said: /흰|하양|하얀|화이트/ },
  gold: { label: "금색", said: /금색|골드|금빛/ },
} as const satisfies Record<string, { label: string; said: RegExp }>;

export type TasteStyle = keyof typeof STYLES;
export type TasteColor = keyof typeof COLORS;
export type TasteId = TasteStyle | `like-${TasteColor}` | `no-${TasteColor}`;

/** 검정 · 흰색 위주는 배경 밝기까지 정하는 말 */
const GROUND: ReadonlySet<string> = new Set(["black", "white"]);

const ALL: ReadonlyMap<string, Style> = new Map<string, Style>([
  ...Object.entries(STYLES),
  ...Object.entries(COLORS).flatMap(([id, c]): [string, Style][] => [
    [
      `like-${id}`,
      {
        label: `${c.label} 위주`,
        axes: ["main", `color:${id}`, ...(GROUND.has(id) ? ["bg"] : [])],
        said: c.said,
      },
    ],
    [`no-${id}`, { label: `${c.label} 빼기`, axes: [`color:${id}`], said: c.said }],
  ]),
]);

export const TASTE_IDS = [...ALL.keys()] as TasteId[];
export const isTasteId = (v: unknown): v is TasteId => typeof v === "string" && ALL.has(v);
export const tasteLabel = (id: TasteId): string => ALL.get(id)?.label ?? "";

/** 한 가게의 취향: 수정 대화에서 남은 것 · 마지막으로 받은 디자인 */
export type ShopTaste = { picks: TasteId[]; look: CustomerLook | null };
export const EMPTY_TASTE: ShopTaste = { picks: [], look: null };
export const TASTE_MAX = 8;

/** 글 AI 가 고른 취향 중 손님 말에 있는 것만 */
export function checkTastes(raw: readonly string[], text: string): TasteId[] {
  return [...new Set(raw)]
    .filter((id): id is TasteId => Boolean(ALL.get(id)?.said.test(text)))
    .slice(0, 3);
}

/** 새 취향을 더한다. 같은 축의 예전 취향은 빠진다 (밝은 배경 ↔ 어두운 배경) */
export function addTastes(cur: readonly TasteId[], add: readonly TasteId[]): TasteId[] {
  let out = [...cur];
  for (const id of add) {
    const axes = ALL.get(id)?.axes ?? [];
    out = [
      ...out.filter((x) => x !== id && !(ALL.get(x)?.axes ?? []).some((a) => axes.includes(a))),
      id,
    ];
  }
  return out.slice(-TASTE_MAX);
}

/** 저장된 값 읽기 (모르는 항목은 버림) */
export function readTaste(
  d: { picks?: unknown; look?: unknown } | undefined,
  isLook: (v: string) => boolean,
): ShopTaste {
  return {
    picks: Array.isArray(d?.picks) ? d.picks.filter(isTasteId).slice(0, TASTE_MAX) : [],
    look: typeof d?.look === "string" && isLook(d.look) ? (d.look as CustomerLook) : null,
  };
}

/** 저장한 날부터 손님에게 여는 날 (개인정보처리방침 제16조: 시행 7일 전 공고 — 2026-12-04 공고). 관리자는 바로 */
export const TASTE_FROM = "2026-12-11";
export function tasteOpen(role: string | undefined, now: Date): boolean {
  return role === "manager" || now.getTime() >= Date.parse(`${TASTE_FROM}T00:00:00+09:00`);
}
