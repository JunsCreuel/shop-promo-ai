import { formatPrice, type AiCopy } from "./copy";
import { toPosterLine } from "./posterLine";
import { PRICE_CUT, amount, priceCut } from "./priceCut";
import { CREDIT_COST } from "@/lib/credits/plans";
import { INDUSTRIES, INDUSTRY_TILES, type IndustryId } from "./brief";
import type { ShopInput } from "./options";
import {
  OWNER_LINES,
  familyOf,
  situationsFor,
  type Situation,
  type SituationText,
} from "./situations";
import {
  DRAFT_LAYOUT_IDS,
  WEB_LOOKS,
  WEB_REAL_LOOKS,
  draftTexts,
  type DraftAspect,
  type DraftInput,
  type DraftLayout,
  type DraftPaletteId,
  type FullLook,
} from "@/components/admin/fullDraft";

/**
 * 새 엔진(전체 렌더)을 손님 만들기 화면에 (2026-11-19 사용자 결정, CLAUDE.md "전체 렌더를 손님 화면으로"):
 * 화면용부터 — 포스터(A2 화면용, 3:4)·SNS 피드(1:1). 한 번 만들기 = 서로 다른 기법 4장(무료 체험 2장), 주문서에서 레퍼런스를 보고 기법을 1~4개 고름.
 * 화면·서버가 같이 쓴다 (순수 값·계산만).
 */
// 온라인 크기 (2026-11-20 P-031, 상담 "온라인 수요가 더 클 것"): 블로그·웹 배너(가로 16:9) · 스토리·세로 배너(9:16)
// 인스타 피드 4:5 (2026-11-22 사용자 결정 2 ② "1:1 유지 + 4:5 추가", 리서치: 실제 매장 피드는 4:5 가 더 많음)
export const FULL_SIZE_IDS = ["a2", "sns", "sns45", "web", "story"] as const;
export const FULL_SIZE_ASPECT: Record<(typeof FULL_SIZE_IDS)[number], DraftAspect> = {
  a2: "3:4",
  sns: "1:1",
  sns45: "4:5",
  web: "16:9",
  story: "9:16",
};
export function isFullSize(sizeId: string | undefined): sizeId is (typeof FULL_SIZE_IDS)[number] {
  return (FULL_SIZE_IDS as readonly string[]).includes(sizeId ?? "");
}

/** 손님이 고르는 기법 넷 (시험 화면의 G·E·지금·D). 손님에게는 기법 이름 대신 레퍼런스 그림과 짧은 이름 */
/**
 * 손님이 고르는 디자인 네 가지 (2026-11-20 사용자 "텍스트 비하인드 매거진 디자인 빼고 나머지 3개는 별로" → 매거진 커버만 남기고 셋을 새로):
 * 매거진 커버(누끼 + 큰 배경 글자) · 풀 사진(사진이 화면 가득) · 컬러 블록(진한 단색 + 도형 밖으로 튀어나온 상품) · 미니멀(여백).
 */
// 2026-11-20 사용자 기법 설명 묶음의 8가지를 더함 (TECH_LOOKS, 선택 A) → 카페 12장을 보고 스플릿·벤토 그리드·영수증은 뺌 (사용자 "뺄 디자인 3, 6, 8")
// → 디자이너 추천 레트로를 더함 (사용자 "이런 감성도 좋대, 요새 유행하는 레트로 기법"): 고르는 칸 = 10가지
export const CUSTOMER_LOOKS = [
  "studio",
  "retro",
  "arch",
  "sticker",
  "annotate",
  "duotone",
  "pattern",
  "bleed",
  "block",
  "minimal",
] as const satisfies readonly FullLook[];
/** 기법을 안 고르면 그리는 넷 (짜임이 서로 확실히 다르게: 누끼 + 큰 배경 글자 / 레트로 인쇄 / 아치 틀 / 스티커) */
export const DEFAULT_LOOKS: readonly CustomerLook[] = ["studio", "retro", "arch", "sticker"];
/**
 * 예전 손님 디자인: 고르는 칸에서는 뺐지만 내 디자인에서 다시 열고 다른 디자인 받기는 그대로 되게.
 * 감성 사진·콜라주·사진 콜라주 (2026-11-19~20) · 스플릿·벤토 그리드·영수증 (2026-11-20 배포 ad65cac 에 잠깐 열렸다 뺌)
 */
export const LEGACY_LOOKS = [
  "free",
  "now",
  "real",
  "halves",
  "bento",
  "receipt",
] as const satisfies readonly FullLook[];
export type CustomerLook =
  | (typeof CUSTOMER_LOOKS)[number]
  | (typeof LEGACY_LOOKS)[number]
  | (typeof MEDICAL_LOOKS)[number]
  | (typeof EXTRA_LOOKS)[number]
  | (typeof WEB_LOOKS)[number]
  | (typeof WEB_REAL_LOOKS)[number];
/**
 * 업종마다 정해 두는 디자인 (2026-11-22 밤샘 리서치 새 기법 + 사용자 "레퍼런스를 하나하나 읽고 기법을 정리해서 포스터 디자인을 더 다양하게"):
 * 레퍼런스 213개에서 뽑은 기법 — 근거·레퍼런스 번호 docs/design/reference-techniques.md. 어느 업종에 나오는지는 INDUSTRY_LOOKS.
 */
export const EXTRA_LOOKS = [
  "darktable",
  "callout",
  "macro",
  "bodycrop",
  "triptych",
  "mono",
  "serif",
  "glyph",
  "brushv",
  "riso",
  "diner",
  "popcollage",
  "scrapbook",
  "datebig",
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
  "estquiet",
] as const satisfies readonly FullLook[];
/** 메뉴 이름·가격을 칸·줄마다 따로 받는 기법 — 글은 gridTexts 로 이름·가격을 따로 넣고, 서버에 items 를 보낸다 */
export const ITEM_LOOKS: ReadonlySet<string> = new Set([
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
]);
/** 상업 레이아웃 (2026-11-24 사용자 레퍼런스: 헬스장·피부 시장가 29,000~160,000원) — 아래 띠에 전화·주소를 넣는다 */
export const CONTACT_LOOKS: ReadonlySet<string> = new Set([
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estprice",
  "estcare",
  "medgrid",
  "medchart",
  "mednotice",
  "medclean",
  "medmodel",
  "medface",
  "medframe",
  "medprofile",
]);
/** 의료 업종군(병원·한의원·치과) 디자인 (2026-11-20 P-029). medclean(사물 화보)은 2026-12-04 대표 "한의원 견본 저거는 빼버려"로 고르는 목록에서 뺌 (예전 디자인 다시 열기용으로만 남음) */
export const MEDICAL_LOOKS = [
  "medgrid",
  "medchart",
  "mednotice",
  "medclean",
  "medmodel",
  "medface",
  "medframe",
  "medprofile",
] as const satisfies readonly FullLook[];
/** 시술 · 진료 홍보에만 쓰는 디자인 (얼굴에 부위를 짚는 짜임이라 휴진 · 진료 시간 안내에는 맞지 않음) */
const TREATMENT_LOOKS: ReadonlySet<string> = new Set(["medface", "medframe"]);
/** 웹배너 디자인 틀 (P-027, 16:9 전용 · 업종 목록에는 없고 이벤트 종류로 고름 — webEvents.ts) */
export { WEB_LOOKS, WEB_REAL_LOOKS };
export const ALL_CUSTOMER_LOOKS = [
  ...CUSTOMER_LOOKS,
  ...LEGACY_LOOKS,
  ...MEDICAL_LOOKS,
  ...EXTRA_LOOKS,
  ...WEB_LOOKS,
  ...WEB_REAL_LOOKS,
] as const;
/** img = 기본 레퍼런스 그림 (없으면 null → 짜임 그림 LookSketch, 배포 뒤 실제 결과로 채움) */
export const LOOK_INFO: Record<CustomerLook, { name: string; img: string | null }> = {
  // 기본 그림 (업종 안 고름·기타) = 음식점 예시. 2026-11-22 버거 9장 → 한식 9가지(굴국밥·순대국·비빔밥·떡볶이·김치찌개·칼국수·만두·삼겹살·제육, 가짜 가게, 사용자 결정 9), 없는 것은 카페 예시
  studio: { name: "매거진 커버", img: "/create/looks/cafe/studio.webp" },
  bleed: { name: "풀 사진", img: "/create/looks/food/bleed.webp" },
  block: { name: "컬러 블록", img: "/create/looks/food/block.webp" },
  minimal: { name: "미니멀", img: "/create/looks/fitness/minimal.webp" },
  arch: { name: "아치 프레임", img: "/create/looks/food/arch.webp" },
  halves: { name: "스플릿", img: null },
  bento: { name: "벤토 그리드", img: null },
  sticker: { name: "스티커 배지", img: "/create/looks/food/sticker.webp" },
  annotate: { name: "손글씨 메모", img: "/create/looks/food/annotate.webp" },
  duotone: { name: "듀오톤", img: "/create/looks/food/duotone.webp" },
  receipt: { name: "영수증", img: null },
  pattern: { name: "반복 패턴", img: "/create/looks/food/pattern.webp" },
  retro: { name: "레트로", img: "/create/looks/food/retro.webp" },
  free: { name: "감성 사진", img: "/create/looks/free.webp" },
  // 의료 업종군 (2026-11-20 P-029) — 예시 그림은 실제 시험 뒤 채움
  medgrid: { name: "진료 안내판", img: null },
  medchart: { name: "의학 그래픽", img: null },
  mednotice: { name: "달력 안내", img: null },
  medclean: { name: "사물 화보", img: null },
  medmodel: { name: "건강 인물", img: null },
  medface: { name: "시술 포인트", img: null },
  medframe: { name: "시술 화보", img: null },
  medprofile: { name: "의료진 프로필", img: null },
  darktable: { name: "한상 다크", img: null },
  callout: { name: "메뉴 라벨", img: null },
  // 2026-11-22 레퍼런스 기법 — 예시 그림은 실제 엔진으로 그린 뒤 채움 (지금은 짜임 그림 LookSketch)
  macro: { name: "질감 접사", img: null },
  bodycrop: { name: "부분 클로즈업", img: null },
  triptych: { name: "3단 나눔", img: null },
  mono: { name: "흑백 + 한 색", img: null },
  serif: { name: "세리프 화보", img: null },
  glyph: { name: "큰 한 글자", img: null },
  brushv: { name: "세로 붓글씨", img: null },
  riso: { name: "리소 그림", img: null },
  diner: { name: "다이너", img: null },
  popcollage: { name: "팝 콜라주", img: null },
  scrapbook: { name: "스크랩북", img: null },
  datebig: { name: "큰 날짜", img: null },
  // 2026-11-24 사용자가 가져온 피부·헬스 프로모션 포스터의 짜임 (위 주인공 + 큰 제목, 아래 정보 패널, 맨 아래 연락처 띠)
  infopanel: { name: "정보 패널", img: null },
  // 2026-11-24 상업 레이아웃 (사용자 "난 이런 퀄리티를 원하는 게 아니야" → 헬스장·피부 레퍼런스 짜임)
  promohero: { name: "모델 크게", img: null },
  promolist: { name: "체크·가격 줄", img: null },
  promoband: { name: "사진 + 강조 띠", img: null },
  // 2026-12-04 에스테틱 디자인 세트 (대표 레퍼런스 세트 215장의 짜임 E1~E6)
  estcard: { name: "인물 + 가격 카드", img: null },
  estface: { name: "얼굴 클로즈업", img: null },
  estprice: { name: "인물 가격표", img: null },
  eststill: { name: "정물 한 컷", img: null },
  estcare: { name: "관리 장면", img: null },
  estquiet: { name: "여백 안내", img: null },
  // 2026-12-01 P-027 웹배너 (대표 레퍼런스 9장의 짜임) — 예시 그림은 실제 엔진으로 그린 뒤 채움
  wbside: { name: "글 + 상품 한쪽", img: null },
  wbcenter: { name: "가운데 제목", img: null },
  wbsplit: { name: "반반", img: null },
  // 2026-12-01 대표 레퍼런스 10 · 11: 실물 사진 + 큰 할인 숫자 · 파스텔 기획전 띠 · 배달앱 진한 바탕 + 아래로 잘린 음식
  wbsale: { name: "할인 크게", img: null },
  wbweek: { name: "기획전 띠", img: null },
  wbdeliver: { name: "배달앱 띠", img: null },
  // 2026-12-01 대표 레퍼런스 12 · 13: 톤온톤 문양 + 명조 · 낙관 · 사진 가득 + 붓글씨 · 어두운 질감 + 색 테두리 원형 사진 · 광택 숫자 + 빛 번짐
  wbmotif: { name: "문양 바탕", img: null },
  wbphoto: { name: "사진 + 붓글씨", img: null },
  wbcircle: { name: "원형 사진", img: null },
  wbglow: { name: "빛나는 숫자", img: null },
  // P-030 2026-12-01 대표 레퍼런스: 진한 단색 · 가운데 기울인 상품 · 양쪽 두 열 큰 글 · 가는 선
  wbbridge: { name: "양쪽 글 + 가운데 상품", img: null },
  now: { name: "콜라주", img: "/create/looks/now.webp" },
  real: { name: "사진 콜라주", img: "/create/looks/real.webp" },
};
export function isCustomerLook(v: unknown): v is CustomerLook {
  return typeof v === "string" && (ALL_CUSTOMER_LOOKS as readonly string[]).includes(v);
}
/**
 * 업종별 레퍼런스 (2026-11-20 테스터 의견 "업종을 고르면 디자인을 고를 때 그 업종에서 쓴 레퍼런스가 보여야 하고 싶은 생각이 든다").
 * 그림 = public/create/looks/{업종}/{기법}.webp (가짜 가게 이름·숫자로 만든 우리 결과물만). 여기 적힌 것만 쓰고, 없으면 기본 레퍼런스.
 * 지금: 콜라주는 업종 예시 8개(시험 화면 콜라주), 매거진 커버·감성 사진·사진 콜라주는 기본 그림의 업종만 — 나머지는 새 엔진으로 만들어 채운다.
 */
export const INDUSTRY_LOOK_REFS: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 2026-11-22~24 레퍼런스 기법 예시 (실제 사이트 시험 결과, 가짜 가게): 음식점 한상 다크·세로 붓글씨 · 네일 질감 접사 · 헤어 세리프 화보 · 헬스 부분 클로즈업·흑백·3단·글자 채우기 · 카페 리소·스크랩북·다이너·팝 콜라주
  // 2026-11-20 업종별 예시 (실제 사이트 엔진, 가짜 가게, 디자인 8가지 × 7업종 — 사용자 "나머지 7개 업종도 완성시켜줘").
  // 헤어 = 얼굴이 보이는 모델 · 네일 = 시술 받은 손 (사용자 지적으로 다시 그림). 빠진 칸은 흠이 있어 뺀 것(짜임 그림으로 보임).
  // 2026-12-04 에스테틱 열림: 예전 피부 견본 17장은 칭찬 줄("빛나는 피부를 위한 첫 걸음" 등)이 있어 모두 빼고, 새 디자인 세트 견본만
  skin: ["estcard", "estface", "estprice", "eststill", "estcare", "estquiet"],
  nail: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "macro",
  ],
  hair: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "minimal",
    "serif",
  ],
  // 2026-11-25 P-002 팀장 결정 ④: 헬스 칸에 필라테스 그림(1:1 체험 레슨) 13장이 섞여 헬스장 사장님에게 용도와 안 맞았음 → 헬스장 그림 3장만, 나머지는 짜임 그림
  // 같은 날 헬스장 규칙으로 풀 사진·컬러 블록 2장을 새로 그림 (관리자 한 칸 모드, 가짜 가게 단단 피트니스)
  // 2026-11-29 P-021 견본 채우기 (대표 "디자인 목록 견본 그림 더 채우는 거 진행해줘", 관리자 시험 화면 · 업종 규칙 · 상황 · 한 번만, 가짜 가게 단단 피트니스): 풀 사진·컬러 블록 다시 · 부분 클로즈업 · 흑백 · 3단 (예전 필라테스 그림 자리)
  fitness: [
    "infopanel",
    "promolist",
    "promoband",
    "bleed",
    "block",
    "bodycrop",
    "mono",
    "triptych",
  ],
  // 2026-12-04 병원 열림: 예전 병원 견본(일반 기법 9장)은 의료 디자인이 아니라 빼고, 사진이 주인공인 새 디자인 세트 견본만
  // 같은 날 대표 "병원 마케팅 담당자라 생각하고 · 피부과에서 하는 관리를 홍보하기 위한 포스터": 시술 홍보 견본 넷이 먼저
  clinic: ["medface", "medframe", "medchart", "medmodel", "mednotice", "medgrid"],
  academy: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "minimal",
  ],
  store: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
  // 2026-11-20 카페 시험 12장 중 9장 (스티커 배지 = 원 배지 아래 글자 뒤집힘 · 손글씨 메모 = 검사 탈락 · 미니멀 = 글 두 번 → 지시문 고친 뒤 다시)
  // 2026-11-29 P-021: 매거진 커버·풀 사진·컬러 블록·아치·스티커 다시 + 미니멀·질감 접사·콜아웃·세리프 화보 (칭찬 줄 없는 새 그림)
  cafe: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "riso",
    "scrapbook",
    "diner",
    "popcollage",
    "minimal",
    "macro",
    "callout",
    "serif",
  ],
  // 2026-11-20 버거 시험 10장 중 8장 (상품 크게 바꾼 뒤, 듀오톤·미니멀은 목업으로 그려져 뺌 → 지시문 고친 뒤 다시)
  // 2026-11-29 P-021: 풀 사진·한상 다크·세로 붓글씨·컬러 블록·레트로·손글씨 메모 다시 + 미니멀·큰 한 글자·콜아웃·다이너 (칭찬 줄 없는 새 그림)
  food: [
    "studio",
    "retro",
    "arch",
    "sticker",
    "annotate",
    "duotone",
    "pattern",
    "bleed",
    "block",
    "darktable",
    "brushv",
    "minimal",
    "glyph",
    "callout",
    "diner",
  ],
};

/**
 * 디자인 고르는 칸에 보일 레퍼런스 그림 (2026-11-20 사용자 "디자인 기법은 어떤 업종이든 정해져 있고, 예시 사진이 그 업종 주제로 그 디자인을 설명해야 한다"):
 * 업종을 골랐으면 그 업종의 그 기법 그림, 없으면 짜임 그림(null) — 다른 업종 그림을 보여 주면 "이 업종 = 이 디자인"처럼 보여서.
 * 업종을 안 골랐거나 기타면 기본 그림.
 */
export function lookImage(look: CustomerLook, industry: IndustryId | ""): string | null {
  if (!industry || industry === "etc") return LOOK_INFO[look].img;
  return INDUSTRY_LOOK_REFS[industry]?.includes(look)
    ? `/create/looks/${industry}/${look}.webp`
    : null;
}

/** 무료 체험(2장)에서 기법을 안 골랐을 때 */
/** 테스터 의견대로 1번 = 누끼(매거진 커버), 2번 = 사진이 배경을 덮은 것(풀 사진) */
export const TRIAL_LOOKS: readonly CustomerLook[] = ["studio", "bleed"];

/**
 * 고른 기법으로 장수만큼 채운다 (고른 게 장수보다 적으면 돌아가며).
 * 안 고르면: 상황이 있으면 그 상황에 어울리는 넷(무료 체험은 앞 둘, 2026-11-20 상황별 홍보물), 없으면 기본 넷 · 무료 체험 매거진 커버 + 풀 사진.
 */
/**
 * 4칸 규칙 (2026-11-22 사용자 결정 13 ① "같은 기법으로 4칸을 채우지 않기", 리서치 5-4: 123국밥 결과가 4칸 모두 스티커 배지).
 * 고른 디자인이 칸보다 적으면 되풀이하지 않고 상황(없으면 기본)의 디자인 → 그 업종에서 고를 수 있는 디자인 순서로 다른 것을 채운다.
 * 고를 수 있는 디자인이 칸보다 적을 때만 되풀이한다.
 */
export function slotLooks(
  chosen: readonly CustomerLook[],
  count: number,
  situation?: { looks: readonly CustomerLook[] },
  pool: readonly CustomerLook[] = [],
): CustomerLook[] {
  const fill = situation ? situation.looks : count <= 2 ? TRIAL_LOOKS : DEFAULT_LOOKS;
  const out: CustomerLook[] = [];
  for (const l of [...chosen, ...fill, ...pool])
    if (out.length < count && !out.includes(l)) out.push(l);
  for (let i = 0; out.length < count && out.length > 0; i++) out.push(out[i]);
  return out;
}

/** 밑그림 배치: 장마다 다르게 (콜라주·실사 콜라주는 밑그림 배치를 따라가므로 같은 기법이 두 번 나와도 다르게 보이게) */
export function slotLayout(i: number): DraftLayout {
  const order: DraftLayout[] = ["right", "left", "center", "split", "heroTop", "card"];
  return order[i % order.length] ?? DRAFT_LAYOUT_IDS[0];
}

/** 업종마다 밑그림 색 (밑그림 색은 콜라주·실사 콜라주의 색감으로 이어짐) */
const INDUSTRY_PALETTE: Record<IndustryId, DraftPaletteId> = {
  skin: "rose",
  nail: "rose",
  hair: "mocha",
  food: "chicken",
  cafe: "berry",
  fitness: "navy",
  clinic: "sky",
  academy: "navy",
  store: "sage",
  etc: "coral",
};
export function paletteFor(industry: IndustryId | "", i = 0): DraftPaletteId {
  const base = industry ? INDUSTRY_PALETTE[industry] : "cream";
  // 같은 기법이 두 번 나오면 둘째는 다른 색으로
  return i < 4 ? base : "cream";
}

/**
 * 큰 제목 고르기 (2026-11-22 사용자 결정 12 ① "결과물 제목은 내용에서"): 분석이 상황 이름("첫 방문 할인", "휴무 안내")을 제목으로 되풀이하면
 * 결과가 다 같아 보인다 → 상황 이름과 같은 후보는 건너뛰고 다음 후보. 모두 같으면 첫 후보 그대로 (지어내지 않음).
 */
export function pickTitle(titles: readonly string[], situationLabel = ""): string {
  const key = (t: string) => t.replace(/[\s·.,!?~\n]/g, "");
  const sit = key(situationLabel);
  return titles.find((t) => t.trim() && (!sit || key(t) !== sit)) ?? titles[0] ?? "";
}

/**
 * 줄이 길면 띄어쓰기 자리에서만 자른다 (낱말·숫자 중간 금지). 띄어쓰기가 없으면 그대로 둔다 — 밑그림이 글자 크기를 줄여 맞춘다 (fullDraft).
 * 2026-11-25 실제 사이트 닭볶음탕: 12자에서 잘라 "2인 한 냄비 29,0"이 되어 그림은 끝까지 그리고 글자 검사는 "빠진 글"로 탈락.
 */
export function clipWords(line: string, max: number): string {
  if (line.length <= max) return line;
  const cut = line.slice(0, max + 1).lastIndexOf(" ");
  return cut > 0 ? line.slice(0, cut).trim() : line;
}
/**
 * 큰 제목 두 줄 (2026-11-29 팀장 "사장님 글의 낱말이 말없이 빠지는 건 다른 게 실행되는 것"): 줄바꿈이 있으면 두 줄까지 그대로,
 * 너무 긴 한 줄은 낱말 사이에서 두 줄로 — 두 줄 다 들어가는 자리 가운데 첫 줄이 둘째 줄보다 짧지 않고 길이가 가장 비슷한 곳
 * ("쯔유 오뎅탕 2,000원 / 새로 나왔어요" · "주말에만 굽는 바스크 치즈케이크 / 한정 판매 시작"). 두 줄로도 안 들어가면 그때만 둘째 줄을 낱말 끝에서 자른다.
 */
export function headLines(title: string, max: number): string[] {
  const rows = title
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (rows.length !== 1 || rows[0].length <= max)
    return rows.slice(0, 2).map((l) => clipWords(l, max));
  const line = rows[0];
  const splits = [...line.matchAll(/ +/g)].map(
    (m) =>
      [line.slice(0, m.index).trim(), line.slice((m.index ?? 0) + m[0].length).trim()] as const,
  );
  const fits = splits.filter(([a, b]) => a && b && a.length <= max && b.length <= max);
  const gap = ([a, b]: readonly [string, string]) => Math.abs(a.length - b.length);
  const pick =
    fits.filter(([a, b]) => a.length >= b.length).sort((x, y) => gap(x) - gap(y))[0] ??
    [...fits].sort(
      (x, y) => Math.max(x[0].length, x[1].length) - Math.max(y[0].length, y[1].length),
    )[0];
  if (pick) return [pick[0], pick[1]];
  const first = clipWords(line, max);
  const rest = line.slice(first.length).trim();
  return rest ? [first, clipWords(rest, max)] : [first];
}
/** 큰 제목 한 줄 최대 글자 (밑그림이 가장 긴 줄에 맞춰 글자를 줄이므로 넉넉히) */
const HEAD_LINE_MAX = 18;

/**
 * 정가 → 판매가 ("9,000원 → 8,000원" · "9,000원에서 8,000원", P-029 B 2026-12-01 운영 국밥 포스터: 이 줄이 특징 줄에 글 그대로 들어가
 * 정가가 줄 긋기 대신 화살표로, 8,000원이 큰 제목과 두 번 그려짐). 정가가 판매가보다 클 때만 (오른 가격은 다른 뜻이라 그대로).
 */
// 판단은 priceCut.ts 한 곳 (문답과 같이 씀, P-029 A 후속 3)
export { priceCut };
/** 뜻 없이 붙는 말 — 앞 두 낱말이 같은 줄 뒤에 이것만 남으면 같은 줄 ("오픈 기념 순대국밥" 다음 "오픈 기념 할인") */
const BARE_TAIL = /^(?:할인|이벤트|행사|혜택|특가|진행|안내|중|세일)+$/;
/** 줄의 첫 두 낱말 — 뒤에 빈 말만 남는 줄만 (다른 숫자 · 낱말이 있으면 다른 정보라 견주지 않음: "등록하면 PT 1회 무료" · "2회 무료") */
function lead2(l: string): string {
  const w = l
    .split(/[\s·]+/)
    .map(squash)
    .filter(Boolean);
  return w.length >= 2 ? `${w[0]}|${w[1]}` : "";
}
const bareAfterLead = (l: string) => {
  const w = l
    .split(/[\s·]+/)
    .map(squash)
    .filter(Boolean);
  return w.length >= 3 && BARE_TAIL.test(w.slice(2).join(""));
};

/** 밑그림에 들어갈 글 (머리글 · 큰 제목 두 줄 · 특징 두 줄 · 가격 · 가게 이름). 가격은 첫 메뉴 가격, 없으면 혜택 */
/** sit =상황 칸에 적은 값 (situationText): 머리글과 특징 줄 앞자리에 그대로 넣어 글자 검사가 포스터에 있는지 확인하게 한다 (2026-11-20) */
/** more = 정가 → 판매가를 찾을 다른 글 (넣을 글 — 정가가 손님 글에만 있을 때, P-029 A 후속 3) */
export function draftFrom(
  shop: ShopInput,
  copy: AiCopy | null,
  title: string,
  sit?: SituationText | null,
  more: readonly string[] = [],
): DraftInput {
  const priced = shop.menus.filter((m) => m.name.trim() && m.price.trim());
  // 메뉴가 둘 넘으면 가격 자리 대신 "이름 가격" 줄로 모두 (2026-11-20 메뉴판 예시: 메뉴 셋 중 첫 가격만 나옴)
  const menuLines =
    priced.length > 1
      ? priced.slice(0, OWNER_LINES).map((m) => `${m.name.trim()} ${formatPrice(m.price)}`)
      : [];
  const menu = priced.length === 1 ? priced[0] : undefined;
  // 사장님 문장은 끝맺음만 이름꼴로 (P-026 2026-11-29 대표 "포스터에는 문장을 넣지 마") — 디자인·UX팀과 같은 posterLine.ts toPosterLine
  // 정가 → 판매가 줄이 있으면 (P-029 B): 판매가는 가격 칸, 정가는 정가 칸(밑그림 · 그림 지시가 줄을 긋는다 — STRIKE_RULE), 줄에서는 그 금액 쌍을 뺀다
  const cut = priceCut([
    title,
    shop.benefit,
    ...(copy?.subs ?? []),
    ...(copy?.points ?? []),
    ...more,
  ]);
  const strip = (l: string) =>
    cut
      ? l
          .replace(new RegExp(PRICE_CUT.source, "g"), (m, a: string, b: string) =>
            amount(a) === amount(cut.was) && amount(b) === amount(cut.now) ? " " : m,
          )
          .replace(/\s{2,}/g, " ")
          .replace(/^[\s,·:]+|[\s,·:]+$/g, "")
      : l;
  const benefit = toPosterLine(strip(shop.benefit.trim()));
  // 가격 자리 = 메뉴 하나면 그 가격, 정가 → 판매가 줄이 있으면 판매가, 메뉴가 없으면 혜택 (14자 안일 때만 — 길면 잘리지 않게 특징 줄로)
  const price = menu
    ? formatPrice(menu.price)
    : menuLines.length
      ? ""
      : cut
        ? formatPrice(cut.now)
        : benefit.length <= 14
          ? benefit
          : "";
  const was = cut && amount(price) === amount(cut.now) ? formatPrice(cut.was) : "";
  // 가격 칸 · 정가 칸에 든 금액 — AI 특징 줄 · 큰 제목이 같은 금액을 다시 쓰면 뺀다 (같은 금액 두 번)
  const shownAmounts = new Set(was ? [amount(price), amount(was)] : []);
  const repeatsAmount = (l: string) =>
    (l.match(/(?:\d{1,3}(?:,\d{3})+|\d+)\s*원/g) ?? []).some((t) => shownAmounts.has(amount(t)));
  // 사장님이 적은 줄 = 상황 칸 값 + 메뉴 여러 개 + 가격 자리에 못 들어간 혜택 + 기간 (2026-11-20 상황별 시험: 할인·기간이 포스터에서 빠짐) → 특징 줄 앞자리에 그대로
  // 특징 줄은 네 줄까지라 혜택·기간이 먼저 자리를 잡고 메뉴 줄이 남은 자리만 (2026-11-24 피부·헬스 시험: 메뉴 셋 + 혜택 + 기간 = 다섯 줄이라 기간이 잘려
  // 날짜가 포스터에서 빠짐, 큰 날짜가 엉뚱한 숫자를 키움). 정보 패널·격자 카탈로그는 메뉴를 이름·가격으로 따로 받으니 메뉴가 빠지지 않는다 (gridItems)
  // 정가 → 판매가를 가격 칸으로 옮겼으면 큰 제목의 그 금액 쌍 · 그 가격만 있는 줄은 뺀다 (P-029 B 큰 제목 "순대국밥 / 8,000원")
  const headRows = title
    .replace(/\\n/g, "\n")
    .split("\n")
    .map((l) => toPosterLine(strip(l)))
    .filter((l) => !(/^[\d,\s원]+$/.test(l) && shownAmounts.has(amount(l))));
  const headline = headLines(headRows.join("\n"), HEAD_LINE_MAX).join("\n");
  // 큰 제목에 이미 들어간 사장님 줄은 특징 줄에 다시 넣지 않는다 (2026-11-24 헤어 시험: 제목 "펌·염색 / 20% 할인" 바로 밑에 혜택 줄 "펌·염색 20% 할인"이 또,
  // 헬스 시험: 제목 "회원권 등록하면 / PT 1회 무료" + 혜택 줄 "등록하면 PT 1회 무료" → 글자 검사 "2번 나옴"으로 네 칸 모두 탈락)
  // 낱말 순서만 바꾼 줄도 (P-022 2026-11-29 "즈유": 제목 "오픈이벤트 오뎅탕 맛보기 / 2,000원" + 혜택 "오픈이벤트 맛보기 오뎅탕 2000원" → 2,000원이 두 번).
  // 낱말은 통째로 견줌 ("12월 한 달"의 "한"이 제목 "한정"에 걸리지 않게), 쉼표·가운뎃점은 squash 가 지움
  // 금액 낱말은 숫자만 견줌 ("2000" = "2,000원", P-023 1단계 메뉴 칸 "쯔유 오뎅탕 2000" ↔ 제목 "쯔유 오뎅탕 2,000원")
  const word = (w: string) => (/^\d+원?$/.test(w) ? w.replace(/원$/, "") : w);
  const headWords = new Set(
    headline
      .split(/[\s·]+/)
      .map(squash)
      .filter(Boolean)
      .map(word),
  );
  const inHead = (l: string) => {
    if (squash(l).length >= 4 && squash(headline).includes(squash(l))) return true;
    const words = l
      .split(/[\s·]+/)
      .map(squash)
      .filter(Boolean)
      .map(word);
    return words.length >= 2 && words.every((w) => headWords.has(w));
  };
  const sitPts = (sit?.points ?? []).map(toPosterLine).filter((l) => !inHead(l));
  // 혜택 · 기간이 계절 낱말 하나("연말")면: 머리글 · 큰 제목에 이미 있으면 빼고, 없으면 "연말 기간" (말하지 않은 "한정"을 붙이지 않음)
  const seen = `${headline} ${toPosterLine(sit?.label || ((copy?.own ? copy.label : copy?.tag) ?? "").trim())}`;
  const tail = [
    ...(benefit && benefit !== price ? [seasonLine(benefit, seen)] : []),
    seasonLine(toPosterLine(shop.period.trim()), seen),
  ].filter((l) => l && !inHead(l));
  const room = Math.max(1, OWNER_LINES - sitPts.length - tail.length);
  // 내가 쓴 문구의 부제 = 사장님이 확인한 글 → 특징 줄 맨 앞에 그대로 (2026-11-25 사진 먼저 시험: 밑그림이 부제를 받지 않아 "2인 한 냄비"가 포스터에서 빠졌고 글자 검사도 몰랐음)
  const ownSub = copy?.own ? copy.subs.map(toPosterLine).filter((s) => s && !inHead(s)) : [];
  const ownAll = [
    ...ownSub,
    ...sitPts,
    ...menuLines.filter((l) => !inHead(l)).slice(0, room),
    ...tail,
  ]
    .filter(Boolean)
    .map((l) => l.slice(0, OWNER_LINE_MAX));
  // 앞 두 낱말이 같은 줄은 한 번만 (P-029 B "오픈 기념 순대국밥" · "오픈 기념 할인") — 부제 · 상황 칸 · 메뉴 줄은 빼지 않고, 혜택 · 기간 · AI 특징만
  const leads = new Set(
    ownAll
      .filter((l) => !tail.includes(l))
      .map(lead2)
      .filter(Boolean),
  );
  const own = ownAll.filter((l) => {
    if (!tail.includes(l)) return true;
    const k = lead2(l);
    if (k && leads.has(k) && bareAfterLead(l)) return false;
    if (k) leads.add(k);
    return true;
  });
  // AI 특징: 사장님 줄이나 앞 줄과 거의 같은 줄 · 업종 이름만 있는 줄은 뺀다 (2026-11-25 실제 사이트 헬스: "등록하면 PT 1회 무료" 다음에 "등록 시 PT 1회 무료", 그리고 "헬스·필라테스·요가")
  // 손님 글을 그대로 붙이지 않는다 (2026-12-07 대표 "적은 글을 그대로 사진 위에 붙이는 방식이 아니라 내용을 읽고 판단해서 포스터에 어울리는 문구로 — 여러 번 말했다"):
  // 문장 · 긴 줄은 PROMO 가 쓴 문구(제목 · 가격 · 특징)가 그 숫자를 다 담았으면 빼고, PROMO 특징이 있으면 숫자 없는 긴 줄도 뺀다. 숫자가 빠지게 되면 그 줄은 남긴다
  const digits = (t: string) => t.replace(/,/g, "").replace(/(\d+)\s*만/g, "$1");
  const written = copy?.own ? [] : (copy?.points ?? []);
  const covered = digits([headline, price, was, ...written].join(" "));
  const rawLine = (l: string) => l.length > 24 || /[.!?]\s*\S/.test(l) || /(?:요|다)$/.test(l);
  const keepOwn = own.filter((l) => {
    if (!rawLine(l) || copy?.own) return true;
    const nums = digits(l).match(/\d+/g) ?? [];
    return nums.length ? nums.some((n) => !covered.includes(n)) : !written.length;
  });
  const aiPoints: string[] = [];
  // 머리글: 사장님이 쓴 머리글이 아니면, 큰 제목과 같은 뜻만 되풀이할 때 뺀다 (2026-11-28 P-018 C12 "시즌 신메뉴" 위에 "새로 나왔어요")
  const rawLabel = toPosterLine(
    sit?.label || ((copy?.own ? copy.label : copy?.tag) ?? "").trim(),
  ).slice(0, 16);
  const label =
    !sit?.label && copy?.own ? rawLabel : addsNothing(rawLabel, [headline]) ? "" : rawLabel;
  // AI 특징: 큰 제목·머리글에 없는 정보만 (같은 날 "감자 닭볶음탕 신메뉴" — 제목·머리글을 다시 읽는 줄)
  // 정가 → 판매가 금액 쌍은 빼고, 가격 칸 금액을 다시 쓰거나 앞 줄과 앞 두 낱말이 같은 줄은 뺀다 (P-029 B)
  for (const p of (copy?.points ?? []).map((l) => toPosterLine(strip(l))))
    if (
      p &&
      !mentionsIndustry(p) &&
      !contactFiller(p) &&
      !inHead(p) &&
      !repeatsAmount(p) &&
      !(leads.has(lead2(p)) && bareAfterLead(p)) &&
      !addsNothing(p, [headline, label, ...keepOwn]) &&
      !keepOwn.some((o) => nearSame(o, p)) &&
      !aiPoints.some((q) => nearSame(q, p))
    ) {
      aiPoints.push(p);
      if (lead2(p)) leads.add(lead2(p));
    }
  // 큰 제목에 이미 있는 가격은 가격 칸에 또 넣지 않는다 (같은 날 헬스: 제목 "3개월 회원권 / 159,000원" + 가격 159,000원)
  // 가격 칸에 들어간 짧은 혜택 줄도 낱말·금액이 모두 제목에 있으면 뺌 (같은 날 "2000 쯔유 오뎅탕")
  const priceShown =
    price && (squash(headline).includes(squash(price)) || inHead(price)) ? "" : price;
  return {
    shop: shop.name.trim().slice(0, 20) || "우리 가게",
    // 머리글은 한국어만 (영문은 글자 검사가 읽지 않아 늘 "빠진 글"이 됨): 직접 넣기면 적은 머리글, 자동이면 분석의 tag
    label,
    headline,
    // 사장님이 적은 줄이 먼저, 세 줄까지 (없으면 AI 특징 두 줄)
    // AI 특징 가운데 사장님 줄에 이미 들어 있는 것은 뺀다 (2026-11-20 병원 시험: "국가 건강검진 · 위내시경" 다음 줄에 "국가 건강검진"이 또)
    points: [...keepOwn, ...aiPoints.map((p) => clipWords(p, 20))]
      .slice(0, keepOwn.length ? Math.max(3, Math.min(keepOwn.length, OWNER_LINES)) : 3)
      .join("\n"),
    price: priceShown.slice(0, 14),
    // 정가는 판매가가 가격 칸에 있을 때만 (P-029 B — 그림 지시의 STRIKE_RULE 이 붙는 자리)
    was: priceShown ? was.slice(0, 14) : "",
  };
}

/**
 * 상황 카드 그림 (2026-11-20 C-3 "상황 카드에 그림"): 그 상황에 어울리는 디자인 넷 중 업종 예시 그림이 있는 것.
 * 같은 업종 안에서 그림이 겹치지 않게 앞 카드가 쓴 그림은 건너뛴다 (다 겹치면 겹쳐도 씀, 하나도 없으면 null).
 */
/**
 * 상황별 예시 그림 (2026-11-20 사용자 "3번 예시 그림" → 선택 "추천 상위 16장"): 실제 엔진으로 그 상황을 한 장씩 그린 그림 (가짜 가게).
 * public/create/situations/{상황 id}.webp. 여기 있는 상황은 그 그림을, 없는 상황은 업종 예시 그림을 쓴다.
 * 휴무 셋 · 카페 1+1 · 피부 첫 방문은 글자 검사 탈락으로 아직 없음.
 */
export const SITUATION_REFS: ReadonlySet<string> = new Set<string>([
  "hair-sale",
  "hair-new",
  "hair-welcome",
  "food-new",
  "food-sale",
  "food-price",
  "cafe-new",
  "cafe-order",
]);
/**
 * 한 번 만들기에 그리는 장수와 크레딧 (2026-11-20 상황별 원가): 무료 체험은 2장 · 안내문 상황(휴무·시간표·가격표 등)은 2장 · 나머지 4장.
 * 서버(/api/auto/analyze)도 같은 규칙으로 크레딧을 뺀다.
 */
export function fullCount(trial: boolean, situation?: Pick<Situation, "renders">): 2 | 4 {
  return trial ? 2 : (situation?.renders ?? 4);
}
export function fullCost(trial: boolean, situation?: Pick<Situation, "renders">): number {
  return trial
    ? CREDIT_COST.fullTrial
    : situation?.renders === 2
      ? CREDIT_COST.fullNotice
      : CREDIT_COST.full;
}

/** 사장님이 적은 줄 한 줄 최대 글자 수 (서버 글 한도 40 안) */
export const OWNER_LINE_MAX = 40;

/** 격자 카탈로그 칸 (2026-11-22 이달의 아트 그리드, 리서치 2-2-6): 이름과 가격을 둘 다 적은 메뉴, 6칸까지 (사장님이 적은 그대로) */
export type GridCell = { name: string; price: string };
export function gridItems(shop: Pick<ShopInput, "menus">): GridCell[] {
  return shop.menus
    .filter((m) => m.name.trim() && m.price.trim())
    .slice(0, 6)
    .map((m) => ({ name: m.name.trim().slice(0, 24), price: formatPrice(m.price).slice(0, 14) }));
}
/**
 * 격자 카탈로그에 넣을 글: 칸마다 이름·가격이 따로 놓이므로 "이름 가격" 한 줄(메뉴 줄)은 빼고 이름과 가격을 따로 넣는다
 * (한 줄로 넣으면 글자 검사가 "빠진 글"로 봄). 같은 가격은 한 번만. 칸이 둘보다 적으면 보통 글 그대로.
 */
export type Contact = { phone: string; address: string };
/** 한 칸에 넣을 글: 메뉴 이름·가격을 따로 받는 기법은 gridTexts, 상업 레이아웃은 아래 띠의 전화·주소까지 (서버 한도 18줄·한 줄 40자) */
export function lookTexts(
  look: string,
  d: DraftInput,
  items: readonly GridCell[],
  contact?: Contact | null,
): string[] {
  const base = ITEM_LOOKS.has(look) ? gridTexts(d, items) : draftTexts(d);
  if (!CONTACT_LOOKS.has(look) || !contact) return base;
  const extra = [contact.phone, contact.address]
    .map((t) => t.trim().slice(0, 40))
    .filter((t) => t && !base.includes(t));
  return [...base, ...extra].slice(0, 18);
}
export function gridTexts(d: DraftInput, items: readonly GridCell[]): string[] {
  if (items.length < 2) return draftTexts(d);
  const isMenuLine = (l: string) => items.some((it) => l.trim().startsWith(it.name));
  const shop = d.shop.trim();
  const base = draftTexts({
    ...d,
    points: d.points
      .split("\n")
      .filter((l) => !isMenuLine(l))
      .join("\n"),
  }).filter((t) => t !== shop);
  const prices = [...new Set(items.map((it) => it.price))];
  return [...base, ...items.map((it) => it.name), ...prices, shop].filter(Boolean).slice(0, 18);
}
/**
 * 밑그림 특징 줄 가운데 사장님이 적은 줄 (상황 칸 값 · 혜택 · 기간). 서버의 같은 글 되풀이 검사가 이 줄은 한 번만 나오게 본다
 * (2026-11-20 상황별 시험: 휴무 날짜 줄이 두 번, 한 번은 끝이 잘림).
 */
export function ownerLines(
  draft: DraftInput,
  shop: ShopInput,
  sit?: SituationText | null,
): string[] {
  const menus = shop.menus
    .filter((m) => m.name.trim() && m.price.trim())
    .map((m) => `${m.name.trim()} ${formatPrice(m.price)}`);
  // draftFrom 이 사장님 줄을 이름꼴로 바꾸므로 같은 꼴로 견줌 (P-026)
  const mine = new Set(
    [...(sit?.points ?? []), ...menus, shop.benefit.trim(), shop.period.trim()]
      .map(toPosterLine)
      .filter(Boolean)
      .map((l) => l.slice(0, OWNER_LINE_MAX)),
  );
  const lines = draft.points.split("\n").filter((l) => mine.has(l));
  // 적은 값 그대로 (예: 날짜) — 앞 낱말만 바꿔 다시 쓴 줄도 되풀이로 잡게 (2026-11-20 병원 시험)
  const values = (sit?.values ?? []).filter(
    (v) => !lines.includes(v) && lines.some((l) => l.includes(v)),
  );
  return [...lines, ...values];
}
const squash = (t: string) => t.replace(/[\s·,]/g, "");
/** 업종 이름만 있는 줄 (특징 줄에서 뺌) */
const INDUSTRY_LABELS = [...INDUSTRIES.map((i) => i.label), ...INDUSTRY_TILES.map((t) => t.label)];
const INDUSTRY_NAMES: ReadonlySet<string> = new Set(INDUSTRY_LABELS.map(squash));
/** 여러 업종을 묶은 칸 이름 ("헬스·필라테스·요가") — 이 이름이 든 줄은 가게가 셋 다 하는 것처럼 읽혀 뺀다 (2026-11-25 "헬스·필라테스·요가 한곳에서") */
const INDUSTRY_GROUPS = INDUSTRY_LABELS.filter((l) => l.includes("·")).map(squash);
/** 아래 띠(전화 · 주소)가 이미 하는 말 — "용호동 위치" · "전화 문의" · "예약 문의" (2026-12-07 대표 에스테틱 시험의 채우기 줄) */
export const contactFiller = (line: string) =>
  /(?:위치|문의|연락|오시는\s*길|전화)$/.test(line.trim()) ||
  /^(?:전화|문의|연락처|주소)/.test(line.trim());
/**
 * 혜택 · 기간이 계절 낱말 하나("연말")일 때의 줄: 머리글 · 큰 제목(seen)에 이미 있으면 빈 줄(뺌), 없으면 "연말 기간".
 * 예전에는 "연말 한정"을 붙였는데 손님이 말하지 않은 "한정"이 들어가고, 머리글 "연말 시즌 관리"와 함께 "연말"이 세 번 나왔다.
 */
export const seasonLine = (l: string, seen: string): string => {
  const w = l.trim();
  if (!/^(?:연말|연초|크리스마스|새해|설날?|추석|봄|여름|가을|겨울)$/.test(w)) return l;
  return squash(seen).includes(w) ? "" : `${w} 기간`;
};
const mentionsIndustry = (line: string) =>
  INDUSTRY_NAMES.has(squash(line)) || INDUSTRY_GROUPS.some((g) => squash(line).includes(g));
/**
 * 같은 뜻 묶음 (2026-11-28 P-018 C12, 카피·디자인 기준집 3장 "뜻 중복": 머리글 "시즌 신메뉴" · 제목 "감자 닭볶음탕 / 새로 나왔어요" · 특징 "감자 닭볶음탕 신메뉴").
 * 띄어쓰기를 뺀 낱말로 찾는다.
 */
const SAME_MEANING: readonly (readonly string[])[] = [
  ["신메뉴", "새메뉴", "새로나왔", "출시", "신상"],
  ["할인", "특가", "세일"],
  ["오픈", "개업", "새로열"],
  ["휴무", "휴진", "쉬어요", "쉽니다"],
];
/** 머리글에 흔히 붙는 빈 말 — 이것만 남으면 더하는 정보가 없다 */
const EMPTY_WORDS = ["시즌", "기념", "안내", "소식", "알림", "이벤트", "기간", "진행", "한정"];
/**
 * 이 줄이 다른 줄(큰 제목 등)에 없는 정보를 더하는지: 다른 줄에 있는 낱말(두 자 넘게) · 다른 줄에 나온 뜻 묶음의 말 · 빈 말을 빼고
 * 한글·영문·숫자가 두 자 안 남으면 더하는 것이 없다 ("배달·포장 안내" / "배달·포장 주문 받아요" → 뺌, "단체·회식 예약" / "회식 20명까지 예약 받아요" → 남김).
 */
export function addsNothing(line: string, others: string[]): boolean {
  const other = squash(others.join(" "));
  let rest = squash(line);
  if (!rest) return false;
  for (const g of SAME_MEANING)
    if (g.some((w) => other.includes(w))) for (const w of g) rest = rest.split(w).join("");
  const words = others
    .flatMap((o) => o.split(/[\s·,/]+/))
    .map(squash)
    .filter((w) => w.length >= 2)
    .sort((a, b) => b.length - a.length);
  for (const w of [...words, ...EMPTY_WORDS]) rest = rest.split(w).join("");
  return rest.replace(/[^가-힣A-Za-z0-9]/g, "").length < 2;
}

/**
 * 거의 같은 줄 (2026-11-25 "등록하면 PT 1회 무료" ≈ "등록 시 PT 1회 무료"): 한쪽이 다른 쪽을 품거나,
 * 숫자가 같고 두 글자씩 묶음이 70% 넘게 겹치면 ("AI 특징 하나"·"AI 특징 둘"은 67%라 다른 줄). 숫자가 다르면 비슷해도 다른 줄 (1회 ≠ 2회).
 */
export function nearSame(a: string, b: string): boolean {
  const x = squash(a);
  const y = squash(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const nums = (t: string) => (t.match(/\d+/g) ?? []).join(",");
  if (nums(x) !== nums(y)) return false;
  const grams = (t: string) =>
    Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2));
  const gx = grams(x);
  const pool = grams(y);
  if (!gx.length || !pool.length) return false;
  const total = gx.length + pool.length;
  let hit = 0;
  for (const g of gx) {
    const j = pool.indexOf(g);
    if (j >= 0) {
      hit++;
      pool.splice(j, 1);
    }
  }
  return (2 * hit) / total >= 0.7;
}

/**
 * 업종별 디자인 규칙 (2026-11-22 밤샘 리서치 2-x-3 · 5-6 스타일 카드 업종 묶음 + 사용자 "업종마다의 디자인 규칙이 정해져 있어야").
 * 업종마다 고를 수 있는 디자인을 계열(사진 · 글자 · 그래픽 · 정보) 순서로 정해 둔다. 표 = docs/design/reference-techniques.md 2장.
 * 여기 없는 업종(기타·업종 안 고름)은 BASE_LOOKS. 병원은 의료 기법만 (lookChoices).
 */
export const LOOK_FAMILY: Record<CustomerLook, "photo" | "type" | "graphic" | "info"> = {
  bleed: "photo",
  macro: "photo",
  bodycrop: "photo",
  triptych: "photo",
  mono: "photo",
  darktable: "photo",
  real: "photo",
  free: "photo",
  studio: "type",
  serif: "type",
  glyph: "type",
  brushv: "type",
  minimal: "type",
  arch: "graphic",
  sticker: "graphic",
  annotate: "graphic",
  duotone: "graphic",
  pattern: "graphic",
  block: "graphic",
  retro: "graphic",
  riso: "graphic",
  diner: "graphic",
  popcollage: "graphic",
  scrapbook: "graphic",
  now: "graphic",
  halves: "graphic",
  bento: "info",
  receipt: "info",
  callout: "info",
  datebig: "info",
  infopanel: "info",
  promohero: "photo",
  promolist: "info",
  promoband: "graphic",
  estcard: "info",
  estface: "photo",
  estprice: "info",
  eststill: "graphic",
  estcare: "photo",
  estquiet: "type",
  wbside: "graphic",
  wbcenter: "graphic",
  wbsplit: "photo",
  wbsale: "type",
  wbweek: "photo",
  wbdeliver: "photo",
  wbmotif: "graphic",
  wbphoto: "photo",
  wbcircle: "photo",
  wbglow: "type",
  wbbridge: "type",
  medgrid: "info",
  medchart: "info",
  mednotice: "info",
  medclean: "info",
  medmodel: "photo",
  medface: "photo",
  medframe: "photo",
  medprofile: "photo",
};
/**
 * 두 시안 합치기에서 바탕(A)으로 쓸 수 있는 디자인 (P-024, 2026-11-29 대표 "추천대로 합치기도 진행해", 약속 docs/agents/round1/P-024-merge.md).
 * 사진 한 장이 바탕인 짜임만 — 시험에서 사진 바탕 + 다른 시안 글자는 됐고, 글자가 박힌 컬러 바탕은 그 시안을 거의 그대로 다시 그리며 옛 글까지 복사했다.
 * 3단 나눔(사진 셋)·모델 크게·사람 소개는 바탕 하나로 보기 어려워 뺀다.
 */
export const MERGE_BG_LOOKS: ReadonlySet<string> = new Set<CustomerLook>([
  "bleed",
  "darktable",
  "macro",
  "mono",
  "bodycrop",
]);
const BASE_LOOKS: readonly CustomerLook[] = [...CUSTOMER_LOOKS, "serif", "datebig"];
export const INDUSTRY_LOOKS: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 매거진 커버(큰 배경 영문)는 카페에만 (2026-11-25 사용자 "CHICKEN 같은 장식 영문은 기본으로 빼, 백그라운드 매거진은 카페에 어울리는 기법"),
  // 예전 2026-11-22 = 식음료 디자인이라 피부·헤어에서 뺌. 대신 굵지 않은 세리프 화보(SC-11)
  // 정보 패널(2026-11-24) = 피부·네일·헤어·헬스의 할인·회원권·가격표
  // 2026-12-04 대표 "에스테틱도 열자, 레퍼런스 참고해서 디자인 세트 세팅해": 레퍼런스 짜임 여섯(est*)이 앞, 결이 다른 스티커 · 손글씨 메모 · 컬러 블록 · 강조 띠 · 큰 날짜는 뺌 (강조 없는 것이 215장 중 187장)
  skin: [
    "estcard",
    "estface",
    "estprice",
    "eststill",
    "estcare",
    "estquiet",
    "promolist",
    "promohero",
    "infopanel",
    "bleed",
    "macro",
    "bodycrop",
    "triptych",
    "serif",
    "minimal",
    "arch",
  ],
  nail: [
    "bleed",
    "macro",
    "bodycrop",
    "serif",
    "minimal",
    "arch",
    "sticker",
    "annotate",
    "scrapbook",
    "retro",
    "block",
    "infopanel",
    "datebig",
  ],
  hair: [
    "bleed",
    "mono",
    "triptych",
    "serif",
    "minimal",
    "arch",
    "annotate",
    "sticker",
    "retro",
    "infopanel",
    "datebig",
  ],
  food: [
    "bleed",
    "darktable",
    "glyph",
    "brushv",
    "minimal",
    "block",
    "retro",
    "sticker",
    "annotate",
    "diner",
    "popcollage",
    "callout",
    "datebig",
  ],
  cafe: [
    "bleed",
    "macro",
    "studio",
    "serif",
    "minimal",
    "block",
    "arch",
    "sticker",
    "retro",
    "riso",
    "diner",
    "popcollage",
    "scrapbook",
    "annotate",
    "callout",
    "datebig",
  ],
  fitness: [
    "promohero",
    "promolist",
    "promoband",
    "infopanel",
    "bleed",
    "bodycrop",
    "mono",
    "triptych",
    "serif",
    "minimal",
    "block",
    "sticker",
    "annotate",
    "datebig",
  ],
  academy: [
    "bleed",
    "mono",
    "glyph",
    "minimal",
    "sticker",
    "annotate",
    "block",
    "retro",
    "arch",
    "duotone",
    "pattern",
    "datebig",
  ],
  store: [
    "bleed",
    "macro",
    "serif",
    "minimal",
    "arch",
    "riso",
    "popcollage",
    "scrapbook",
    "sticker",
    "block",
    "retro",
    "pattern",
    "annotate",
    "datebig",
  ],
};
/** 업종에서 뺀 디자인과 까닭 (기록·테스트용 — 실제로 고르는 칸은 INDUSTRY_LOOKS) */
export const INDUSTRY_AVOID: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 2026-11-22 사용자 "매거진 형식(매거진 커버)은 헤어·피부에 어울리지 않으니 빼, 식음료 쪽 디자인이야"
  skin: [
    "retro",
    "pattern",
    "duotone",
    "studio",
    "riso",
    "popcollage",
    "sticker",
    "annotate",
    "block",
    "promoband",
    "datebig",
  ], // 빈티지 질감은 피부의 깨끗함과 충돌 · 듀오톤은 피부색이 탁해짐 · 리소·팝 콜라주는 고급 피부와 안 맞음
  nail: ["duotone", "pattern", "studio"], // 네일 색이 바뀌면 결과물이 거짓 · 매거진 커버는 카페에만 (2026-11-25)
  hair: ["pattern", "duotone", "block", "studio"], // 머리 색이 바뀜 · 컬러 블록은 머리 결이 묻힘
  food: ["duotone", "pattern", "arch", "mono", "studio"], // 음식이 맛없어 보임 · 아치는 음식이 작아짐 · 매거진 커버(큰 영문 CHICKEN 등)는 카페에만 (2026-11-25)
  cafe: ["pattern", "duotone", "mono"], // 음료 색이 죽음
  fitness: ["pattern", "retro", "studio"], // 레트로 종이는 필라테스와 안 맞음 (SC-16) · 매거진 커버는 카페에만 (2026-11-25)
  store: ["duotone", "studio"],
};
/** 상황 없이 "알아서"면 그리는 넷 — 계열이 서로 다르게 (리서치 5-5 4칸 규칙 1번) */
export const INDUSTRY_PREFER: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 계열이 서로 다르게: 정보 · 사진 · 사진 · 그래픽 (2026-12-04 에스테틱 레퍼런스 세트)
  skin: ["estcard", "estcare", "estface", "eststill"],
  nail: ["arch", "bleed", "infopanel", "macro"],
  hair: ["serif", "bleed", "annotate", "infopanel"],
  food: ["minimal", "block", "darktable", "callout"],
  cafe: ["minimal", "block", "macro", "callout"],
  fitness: ["promohero", "promolist", "infopanel", "promoband"],
  academy: ["glyph", "mono", "sticker", "datebig"],
  store: ["serif", "bleed", "popcollage", "minimal"],
};

/**
 * "직접 고르기"에 보일 디자인 (2026-11-20 P-029 업종군마다 따로): 의료 업종군은 의료 디자인 + 미니멀
 * (의료진 프로필은 사람 소개에서만 — 사진 속 인물이 있어야 그릴 수 있어서), 나머지는 일반 디자인 10가지.
 */
export function lookChoices(
  industry: IndustryId | "",
  situation?: Pick<Situation, "hero">,
  size?: string,
): CustomerLook[] {
  // 업종별 디자인 규칙 (2026-11-22): 업종마다 정해 둔 목록, 없으면 기본
  const all: CustomerLook[] =
    familyOf(industry) !== "medical"
      ? [...((industry && INDUSTRY_LOOKS[industry]) || BASE_LOOKS)]
      : MEDICAL_LOOKS.filter(
          (l) =>
            l !== "medclean" &&
            (l !== "medprofile" || situation?.hero === "person") &&
            !(TREATMENT_LOOKS.has(l) && situation && situation.hero !== "product"),
        );
  return isWideSize(size) ? all.filter((l) => !WIDE_AVOID.has(l)) : all;
}

/**
 * 웹 광고배너(가로 16:9)에서 빼는 기법 (2026-11-28 대표 "웹배너는 웹배너 사이즈에 맞게 나온 디자인이 '디자인: 추천' 해서 떠야"):
 * 세로로만 서는 짜임 — 세로 붓글씨(제목을 세로 글 기둥으로, lib/auto/referenceLooks brushv) · 큰 한 글자(포스터 높이 절반보다 큰 글자 하나, glyph).
 * 나머지는 그리는 쪽이 16:9 를 받아 옆으로 다시 짠다 (fullRender FORMAT_RULES "16:9" = 상품과 글을 옆으로 나란히 · 틀·아치는 높이에 맞게,
 * triptych · infopanel · promohero 는 가로 짜임을 따로 가짐). 고르는 목록(디자인 칩 · 아래 판 · PC 패널)과 추천으로 그리는 칸(briefLooks)이 같이 쓴다.
 * 인스타(1:1 · 4:5)는 견본이 4:5 라 그대로.
 */
export const WIDE_AVOID: ReadonlySet<CustomerLook> = new Set<CustomerLook>(["brushv", "glyph"]);
/** 가로 16:9 상품인가 (웹 광고배너) */
export function isWideSize(size: string | undefined): boolean {
  return isFullSize(size) && FULL_SIZE_ASPECT[size] === "16:9";
}

/**
 * 사진 먼저 작업의 디자인 (2026-11-25 실제 사이트 두 번 다: 미니멀 + 고른 사진이면 글을 하나도 그리지 않아 글자 검사 탈락).
 * 미니멀만 그 업종의 추천 → 고를 수 있는 디자인 순서에서 아직 없는 것으로 바꾼다. 원인(지시문)은 따로 찾는다.
 */
const PHOTO_FIRST_AVOID: ReadonlySet<CustomerLook> = new Set(["minimal"]);
export function photoFirstLooks(
  looks: readonly CustomerLook[],
  industry: IndustryId | "",
  size?: string,
): CustomerLook[] {
  const choices = lookChoices(industry, undefined, size);
  const pool = [
    ...((industry && INDUSTRY_PREFER[industry]) || []).filter((l) => choices.includes(l)),
    ...choices,
  ].filter((l) => !PHOTO_FIRST_AVOID.has(l));
  const out: CustomerLook[] = [];
  for (const l of looks) {
    const pick = PHOTO_FIRST_AVOID.has(l)
      ? pool.find((p) => !looks.includes(p) && !out.includes(p))
      : l;
    if (pick && !out.includes(pick)) out.push(pick);
  }
  return out.length ? out : [...looks];
}

/**
 * 분위기 단어로 고르기 (2026-11-22 사용자 결정 14 ③ "분위기 단어를 기본으로, 기법은 직접 고르기로 접기", 리서치 5-5):
 * 사장님은 기법 이름 대신 느낌으로 고르고, 단어마다 어울리는 디자인 묶음을 그린다. 업종에서 쓰면 안 되는 조합은 뺀다
 * (음식·카페 = 듀오톤이면 음식 색이 죽음, 헤어·네일 = 시술 색이 실제와 달라 보임).
 */
export const MOODS = [
  // 2026-11-22 레퍼런스 기법을 단어마다 (리서치 5-5: 따뜻하게 SC-03·16·18 · 깔끔하게 SC-06·11·13 · 눈에 띄게 SC-08·10·19 · 고급스럽게 SC-05·07·11 · 재미있게 SC-17·20·21)
  {
    id: "warm",
    name: "따뜻하게",
    looks: [
      "estcare",
      "eststill",
      "retro",
      "bleed",
      "macro",
      "annotate",
      "brushv",
      "riso",
      "arch",
      "darktable",
      "scrapbook",
    ],
  },
  {
    id: "clean",
    name: "깔끔하게",
    looks: [
      "estprice",
      "estcard",
      "estquiet",
      "minimal",
      "serif",
      "arch",
      "triptych",
      "studio",
      "callout",
      "datebig",
      "duotone",
    ],
  },
  {
    id: "bold",
    name: "눈에 띄게",
    looks: [
      "estface",
      "promolist",
      "promohero",
      "block",
      "glyph",
      "popcollage",
      "sticker",
      "studio",
      "pattern",
      "retro",
      "bleed",
    ],
  },
  {
    id: "luxe",
    name: "고급스럽게",
    looks: [
      "estcare",
      "estprice",
      "estface",
      "eststill",
      "serif",
      "mono",
      "minimal",
      "triptych",
      "darktable",
      "studio",
      "bodycrop",
      "arch",
      "bleed",
    ],
  },
  {
    id: "fun",
    name: "재미있게",
    looks: [
      "sticker",
      "diner",
      "popcollage",
      "scrapbook",
      "datebig",
      "annotate",
      "pattern",
      "block",
      "eststill",
      "estcard",
    ],
  },
] as const satisfies readonly { id: string; name: string; looks: readonly CustomerLook[] }[];
export type MoodId = (typeof MOODS)[number]["id"];
/** 의료 업종군에서 상황을 안 골랐을 때 그리는 넷 */
const MEDICAL_DEFAULT: Pick<Situation, "looks"> = {
  looks: ["medface", "medchart", "medframe", "medmodel"],
};
/**
 * 주문서 값으로 장마다 디자인 정하기 (2026-11-20 P-029): 고른 디자인 중 이 업종군에서 쓸 수 있는 것만,
 * 안 고르면 상황의 넷, 상황도 없으면 업종군 기본(의료면 MEDICAL_DEFAULT).
 */
export function briefLooks(
  chosen: readonly CustomerLook[],
  count: number,
  industry: IndustryId | "",
  situation?: Situation,
  size?: string,
): CustomerLook[] {
  const choices = lookChoices(industry, situation, size);
  const ok = chosen.filter((l) => choices.includes(l));
  // 업종 추천 넷도 고를 수 있는 것만 (웹배너면 세로 짜임이 빠짐 — 다른 크기는 모두 목록 안이라 그대로)
  const prefer = industry
    ? INDUSTRY_PREFER[industry]?.filter((l) => choices.includes(l))
    : undefined;
  // 상황 디자인도 업종 규칙으로 거른다 (예: 음식점 "신메뉴 출시"의 아치 → 빼고 업종 묶음으로 채움, 2026-11-22)
  // 무료 체험(2장)·기본 넷도 업종 규칙으로 거른다 (2026-11-22 헤어·피부는 매거진 커버를 빼서 체험 기본 "매거진 커버 + 풀 사진"이 그대로면 안 됨)
  const base = situation
    ? { looks: situation.looks.filter((l) => choices.includes(l)) }
    : familyOf(industry) === "medical"
      ? MEDICAL_DEFAULT
      : count > 2 && prefer
        ? { looks: prefer }
        : { looks: (count <= 2 ? TRIAL_LOOKS : DEFAULT_LOOKS).filter((l) => choices.includes(l)) };
  return slotLooks(ok, count, base, [...(prefer ?? []), ...choices]);
}
