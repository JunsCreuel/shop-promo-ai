import { formatPrice, type AiCopy } from "./copy";
import { CREDIT_COST } from "@/lib/credits/plans";
import type { IndustryId } from "./brief";
import type { ShopInput } from "./options";
import { OWNER_LINES, familyOf, situationsFor, type Situation, type SituationText } from "./situations";
import { DRAFT_LAYOUT_IDS, type DraftAspect, type DraftInput, type DraftLayout, type DraftPaletteId, type FullLook } from "@/components/admin/fullDraft";

/**
 * 새 엔진(전체 렌더)을 손님 만들기 화면에 (2026-11-19 사용자 결정, CLAUDE.md "전체 렌더를 손님 화면으로"):
 * 화면용부터 — 포스터(A2 화면용, 3:4)·SNS 피드(1:1). 한 번 만들기 = 서로 다른 기법 4장(무료 체험 2장), 주문서에서 레퍼런스를 보고 기법을 1~4개 고름.
 * 화면·서버가 같이 쓴다 (순수 값·계산만).
 */
// 온라인 크기 (2026-11-20 P-031, 상담 "온라인 수요가 더 클 것"): 블로그·웹 배너(가로 16:9) · 스토리·세로 배너(9:16)
// 인스타 피드 4:5 (2026-11-22 사용자 결정 2 ② "1:1 유지 + 4:5 추가", 리서치: 실제 매장 피드는 4:5 가 더 많음)
export const FULL_SIZE_IDS = ["a2", "sns", "sns45", "web", "story"] as const;
export const FULL_SIZE_ASPECT: Record<(typeof FULL_SIZE_IDS)[number], DraftAspect> = { a2: "3:4", sns: "1:1", sns45: "4:5", web: "16:9", story: "9:16" };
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
export const CUSTOMER_LOOKS = ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block", "minimal"] as const satisfies readonly FullLook[];
/** 기법을 안 고르면 그리는 넷 (짜임이 서로 확실히 다르게: 누끼 + 큰 배경 글자 / 레트로 인쇄 / 아치 틀 / 스티커) */
export const DEFAULT_LOOKS: readonly CustomerLook[] = ["studio", "retro", "arch", "sticker"];
/**
 * 예전 손님 디자인: 고르는 칸에서는 뺐지만 내 디자인에서 다시 열고 다른 디자인 받기는 그대로 되게.
 * 감성 사진·콜라주·사진 콜라주 (2026-11-19~20) · 스플릿·벤토 그리드·영수증 (2026-11-20 배포 ad65cac 에 잠깐 열렸다 뺌)
 */
export const LEGACY_LOOKS = ["free", "now", "real", "halves", "bento", "receipt"] as const satisfies readonly FullLook[];
export type CustomerLook = (typeof CUSTOMER_LOOKS)[number] | (typeof LEGACY_LOOKS)[number] | (typeof MEDICAL_LOOKS)[number] | (typeof EXTRA_LOOKS)[number];
/** 업종에만 나오는 디자인 (2026-11-22 밤샘 리서치 새 기법: 한상 다크 = 한식, 콜아웃 라벨 = 음식점·카페) */
export const EXTRA_LOOKS = ["darktable", "callout"] as const satisfies readonly FullLook[];
/** 의료 업종군(병원·한의원·치과) 디자인 (2026-11-20 P-029). 일반 디자인 10가지 대신 이것 + 미니멀 */
export const MEDICAL_LOOKS = ["medgrid", "medchart", "mednotice", "medclean", "medprofile"] as const satisfies readonly FullLook[];
export const ALL_CUSTOMER_LOOKS = [...CUSTOMER_LOOKS, ...LEGACY_LOOKS, ...MEDICAL_LOOKS, ...EXTRA_LOOKS] as const;
/** img = 기본 레퍼런스 그림 (없으면 null → 짜임 그림 LookSketch, 배포 뒤 실제 결과로 채움) */
export const LOOK_INFO: Record<CustomerLook, { name: string; img: string | null }> = {
  // 기본 그림 (업종 안 고름·기타) = 음식점 예시. 2026-11-22 버거 9장 → 한식 9가지(굴국밥·순대국·비빔밥·떡볶이·김치찌개·칼국수·만두·삼겹살·제육, 가짜 가게, 사용자 결정 9), 없는 것은 카페 예시
  studio: { name: "매거진 커버", img: "/create/looks/food/studio.webp" },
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
  medgrid: { name: "안내 격자", img: null },
  medchart: { name: "검진·도식", img: null },
  mednotice: { name: "날짜 카드", img: null },
  medclean: { name: "깔끔한 안내", img: null },
  medprofile: { name: "의료진 프로필", img: null },
  darktable: { name: "한상 다크", img: null },
  callout: { name: "메뉴 라벨", img: null },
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
  // 2026-11-20 업종별 예시 (실제 사이트 엔진, 가짜 가게, 디자인 8가지 × 7업종 — 사용자 "나머지 7개 업종도 완성시켜줘").
  // 헤어 = 얼굴이 보이는 모델 · 네일 = 시술 받은 손 (사용자 지적으로 다시 그림). 빠진 칸은 흠이 있어 뺀 것(짜임 그림으로 보임).
  skin: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
  nail: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
  hair: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block", "minimal"],
  fitness: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block", "minimal"],
  clinic: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
  academy: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block", "minimal"],
  store: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
  // 2026-11-20 카페 시험 12장 중 9장 (스티커 배지 = 원 배지 아래 글자 뒤집힘 · 손글씨 메모 = 검사 탈락 · 미니멀 = 글 두 번 → 지시문 고친 뒤 다시)
  cafe: ["studio", "retro", "arch", "sticker", "duotone", "pattern", "bleed", "block"],
  // 2026-11-20 버거 시험 10장 중 8장 (상품 크게 바꾼 뒤, 듀오톤·미니멀은 목업으로 그려져 뺌 → 지시문 고친 뒤 다시)
  food: ["studio", "retro", "arch", "sticker", "annotate", "duotone", "pattern", "bleed", "block"],
};

/**
 * 디자인 고르는 칸에 보일 레퍼런스 그림 (2026-11-20 사용자 "디자인 기법은 어떤 업종이든 정해져 있고, 예시 사진이 그 업종 주제로 그 디자인을 설명해야 한다"):
 * 업종을 골랐으면 그 업종의 그 기법 그림, 없으면 짜임 그림(null) — 다른 업종 그림을 보여 주면 "이 업종 = 이 디자인"처럼 보여서.
 * 업종을 안 골랐거나 기타면 기본 그림.
 */
export function lookImage(look: CustomerLook, industry: IndustryId | ""): string | null {
  if (!industry || industry === "etc") return LOOK_INFO[look].img;
  return INDUSTRY_LOOK_REFS[industry]?.includes(look) ? `/create/looks/${industry}/${look}.webp` : null;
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
export function slotLooks(chosen: readonly CustomerLook[], count: number, situation?: { looks: readonly CustomerLook[] }, pool: readonly CustomerLook[] = []): CustomerLook[] {
  const fill = situation ? situation.looks : count <= 2 ? TRIAL_LOOKS : DEFAULT_LOOKS;
  const out: CustomerLook[] = [];
  for (const l of [...chosen, ...fill, ...pool]) if (out.length < count && !out.includes(l)) out.push(l);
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

/** 밑그림에 들어갈 글 (머리글 · 큰 제목 두 줄 · 특징 두 줄 · 가격 · 가게 이름). 가격은 첫 메뉴 가격, 없으면 혜택 */
/** sit = 상황 칸에 적은 값 (situationText): 머리글과 특징 줄 앞자리에 그대로 넣어 글자 검사가 포스터에 있는지 확인하게 한다 (2026-11-20) */
export function draftFrom(shop: ShopInput, copy: AiCopy | null, title: string, sit?: SituationText | null): DraftInput {
  const lines = (t: string, n: number, max: number) => t.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, n).map((l) => l.slice(0, max));
  const priced = shop.menus.filter((m) => m.name.trim() && m.price.trim());
  // 메뉴가 둘 넘으면 가격 자리 대신 "이름 가격" 줄로 모두 (2026-11-20 메뉴판 예시: 메뉴 셋 중 첫 가격만 나옴)
  const menuLines = priced.length > 1 ? priced.slice(0, OWNER_LINES).map((m) => `${m.name.trim()} ${formatPrice(m.price)}`) : [];
  const menu = priced.length === 1 ? priced[0] : undefined;
  const benefit = shop.benefit.trim();
  // 가격 자리 = 메뉴 하나면 그 가격, 메뉴가 없으면 혜택 (14자 안일 때만 — 길면 잘리지 않게 특징 줄로)
  const price = menu ? formatPrice(menu.price) : menuLines.length ? "" : benefit.length <= 14 ? benefit : "";
  // 사장님이 적은 줄 = 상황 칸 값 + 메뉴 여러 개 + 가격 자리에 못 들어간 혜택 + 기간 (2026-11-20 상황별 시험: 할인·기간이 포스터에서 빠짐) → 특징 줄 앞자리에 그대로
  const own = [...(sit?.points ?? []), ...menuLines, ...(benefit && benefit !== price ? [benefit] : []), shop.period.trim()].filter(Boolean).map((l) => l.slice(0, OWNER_LINE_MAX));
  return {
    shop: shop.name.trim().slice(0, 20) || "우리 가게",
    // 머리글은 한국어만 (영문은 글자 검사가 읽지 않아 늘 "빠진 글"이 됨): 직접 넣기면 적은 머리글, 자동이면 분석의 tag
    label: sit?.label || ((copy?.own ? copy.label : copy?.tag) ?? "").trim().slice(0, 16),
    headline: lines(title.replace(/\\n/g, "\n"), 2, 12).join("\n"),
    // 사장님이 적은 줄이 먼저, 세 줄까지 (없으면 AI 특징 두 줄)
    // AI 특징 가운데 사장님 줄에 이미 들어 있는 것은 뺀다 (2026-11-20 병원 시험: "국가 건강검진 · 위내시경" 다음 줄에 "국가 건강검진"이 또)
    points: [...own, ...(copy?.points ?? []).map((p) => p.trim()).filter((p) => p && !own.some((o) => squash(o).includes(squash(p)) || squash(p).includes(squash(o)))).map((p) => p.slice(0, 20))].slice(0, own.length ? Math.max(3, Math.min(own.length, OWNER_LINES)) : 2).join("\n"),
    price: price.slice(0, 14),
    was: "",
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
export const SITUATION_REFS: ReadonlySet<string> = new Set<string>(["hair-sale", "hair-new", "hair-welcome", "food-new", "food-sale", "food-price", "cafe-new", "cafe-order", "skin-new", "skin-season", "skin-price"]);
export function situationThumbs(industry: IndustryId | ""): { s: Situation; img: string | null }[] {
  const used = new Set<string>();
  return situationsFor(industry).map((s) => {
    if (SITUATION_REFS.has(s.id)) return { s, img: `/create/situations/${s.id}.webp` };
    const all = [...s.looks, ...CUSTOMER_LOOKS].map((l) => lookImage(l, industry)).filter((x): x is string => Boolean(x));
    const img = all.find((x) => !used.has(x)) ?? all[0] ?? null;
    if (img) used.add(img);
    return { s, img };
  });
}

/**
 * 한 번 만들기에 그리는 장수와 크레딧 (2026-11-20 상황별 원가): 무료 체험은 2장 · 안내문 상황(휴무·시간표·가격표 등)은 2장 · 나머지 4장.
 * 서버(/api/auto/analyze)도 같은 규칙으로 크레딧을 뺀다.
 */
export function fullCount(trial: boolean, situation?: Pick<Situation, "renders">): 2 | 4 {
  return trial ? 2 : (situation?.renders ?? 4);
}
export function fullCost(trial: boolean, situation?: Pick<Situation, "renders">): number {
  return trial ? CREDIT_COST.fullTrial : situation?.renders === 2 ? CREDIT_COST.fullNotice : CREDIT_COST.full;
}

/** 사장님이 적은 줄 한 줄 최대 글자 수 (서버 글 한도 40 안) */
export const OWNER_LINE_MAX = 40;
/**
 * 밑그림 특징 줄 가운데 사장님이 적은 줄 (상황 칸 값 · 혜택 · 기간). 서버의 같은 글 되풀이 검사가 이 줄은 한 번만 나오게 본다
 * (2026-11-20 상황별 시험: 휴무 날짜 줄이 두 번, 한 번은 끝이 잘림).
 */
export function ownerLines(draft: DraftInput, shop: ShopInput, sit?: SituationText | null): string[] {
  const menus = shop.menus.filter((m) => m.name.trim() && m.price.trim()).map((m) => `${m.name.trim()} ${formatPrice(m.price)}`);
  const mine = new Set([...(sit?.points ?? []), ...menus, shop.benefit.trim(), shop.period.trim()].filter(Boolean).map((l) => l.slice(0, OWNER_LINE_MAX)));
  const lines = draft.points.split("\n").filter((l) => mine.has(l));
  // 적은 값 그대로 (예: 날짜) — 앞 낱말만 바꿔 다시 쓴 줄도 되풀이로 잡게 (2026-11-20 병원 시험)
  const values = (sit?.values ?? []).filter((v) => !lines.includes(v) && lines.some((l) => l.includes(v)));
  return [...lines, ...values];
}
const squash = (t: string) => t.replace(/[\s·,]/g, "");

/**
 * 업종별 디자인 규칙 (2026-11-22 사용자 "구글 문서에 각 분야에 맞게 어떤 디자인이 나와야 하는지 정리해 뒀잖아, 그걸 프로모에 적용",
 * 근거 = 밤샘 리서치 2-1-3 ~ 2-9 업종 규칙 · 5-6 업종별 카드 묶음). 그림 지시(주인공·색·글꼴·위계·사진 방향·AI 티)는 서버 lib/auto/industryDesign.ts.
 * AVOID = 그 업종에서 피할 디자인 (고르는 칸·4칸에서 뺌) · EXTRA = 그 업종 전용 새 디자인 · PREFER = 상황을 안 골랐을 때 먼저 그리는 넷 (TOP 3 + 업종 묶음)
 */
export const INDUSTRY_AVOID: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  // 2026-11-22 사용자 "매거진 형식(매거진 커버)은 헤어·피부에 어울리지 않으니 빼, 식음료 쪽 디자인이야"
  skin: ["retro", "pattern", "duotone", "studio"], // 빈티지 질감은 피부의 깨끗함과 충돌 · 듀오톤은 피부색이 탁해짐
  nail: ["duotone", "pattern"], // 네일 색이 바뀌면 결과물이 거짓
  hair: ["pattern", "duotone", "block", "studio"], // 머리 색이 바뀜 · 컬러 블록은 머리 결이 묻힘
  food: ["duotone", "pattern", "arch"], // 음식이 맛없어 보임 · 아치는 음식이 작아짐
  cafe: ["pattern"],
  fitness: ["pattern"],
  store: ["duotone"],
};
export const INDUSTRY_EXTRA: Partial<Record<IndustryId, readonly CustomerLook[]>> = { food: ["darktable", "callout"], cafe: ["callout"] };
export const INDUSTRY_PREFER: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  skin: ["minimal", "arch", "bleed", "annotate"],
  nail: ["arch", "studio", "minimal", "sticker"],
  hair: ["bleed", "minimal", "annotate", "arch"],
  food: ["minimal", "block", "darktable", "callout"],
  cafe: ["minimal", "studio", "block", "callout"],
  fitness: ["studio", "block", "bleed", "minimal"],
  store: ["bleed", "minimal", "studio", "sticker"],
};

/**
 * "직접 고르기"에 보일 디자인 (2026-11-20 P-029 업종군마다 따로): 의료 업종군은 의료 디자인 + 미니멀
 * (의료진 프로필은 사람 소개에서만 — 사진 속 인물이 있어야 그릴 수 있어서), 나머지는 일반 디자인 10가지.
 */
export function lookChoices(industry: IndustryId | "", situation?: Pick<Situation, "hero">): CustomerLook[] {
  if (familyOf(industry) !== "medical") {
    // 업종 규칙 (2026-11-22 밤샘 리서치 2-x-3 "피할 기법" · 새 기법): 그 업종에 맞지 않는 디자인은 빼고, 그 업종 전용 디자인을 더한다
    const avoid = (industry && INDUSTRY_AVOID[industry]) || [];
    return [...CUSTOMER_LOOKS, ...((industry && INDUSTRY_EXTRA[industry]) || [])].filter((l) => !avoid.includes(l));
  }
  return [...MEDICAL_LOOKS.filter((l) => l !== "medprofile" || situation?.hero === "person"), "minimal"];
}

/**
 * 분위기 단어로 고르기 (2026-11-22 사용자 결정 14 ③ "분위기 단어를 기본으로, 기법은 직접 고르기로 접기", 리서치 5-5):
 * 사장님은 기법 이름 대신 느낌으로 고르고, 단어마다 어울리는 디자인 묶음을 그린다. 업종에서 쓰면 안 되는 조합은 뺀다
 * (음식·카페 = 듀오톤이면 음식 색이 죽음, 헤어·네일 = 시술 색이 실제와 달라 보임).
 */
export const MOODS = [
  // 맨 뒤 한상 다크·메뉴 라벨은 음식점·카페에서만 남는다 (INDUSTRY_EXTRA, 2026-11-22 리서치) — 다른 업종은 lookChoices 가 거름
  { id: "warm", name: "따뜻하게", looks: ["retro", "bleed", "annotate", "arch", "darktable"] },
  { id: "clean", name: "깔끔하게", looks: ["minimal", "arch", "studio", "duotone", "callout"] },
  { id: "bold", name: "눈에 띄게", looks: ["block", "sticker", "studio", "pattern", "retro", "bleed"] },
  { id: "luxe", name: "고급스럽게", looks: ["minimal", "studio", "duotone", "arch", "darktable"] },
  { id: "fun", name: "재미있게", looks: ["sticker", "pattern", "annotate", "block"] },
] as const satisfies readonly { id: string; name: string; looks: readonly CustomerLook[] }[];
export type MoodId = (typeof MOODS)[number]["id"];
const NO_DUOTONE: ReadonlySet<IndustryId> = new Set(["food", "cafe", "hair", "nail"]);
/** 분위기 단어 → 그 업종에서 쓸 디자인 (빈 칸은 briefLooks 가 4칸 규칙으로 채움) */
export function moodLooks(mood: MoodId, industry: IndustryId | "", situation?: Pick<Situation, "hero">): CustomerLook[] {
  const choices = lookChoices(industry, situation);
  const m = MOODS.find((x) => x.id === mood);
  return (m?.looks ?? []).filter((l) => choices.includes(l) && !(l === "duotone" && industry && NO_DUOTONE.has(industry))).slice(0, 4);
}
/** 고른 디자인이 어느 분위기 단어 묶음과 같은지 (없으면 null) */
export function moodOf(looks: readonly CustomerLook[], industry: IndustryId | "", situation?: Pick<Situation, "hero">): MoodId | null {
  if (!looks.length) return null;
  return MOODS.find((m) => {
    const ml = moodLooks(m.id, industry, situation);
    return ml.length === looks.length && ml.every((l, i) => l === looks[i]);
  })?.id ?? null;
}

/** 의료 업종군에서 상황을 안 골랐을 때 그리는 넷 */
const MEDICAL_DEFAULT: Pick<Situation, "looks"> = { looks: ["medclean", "medgrid", "medchart", "minimal"] };
/**
 * 주문서 값으로 장마다 디자인 정하기 (2026-11-20 P-029): 고른 디자인 중 이 업종군에서 쓸 수 있는 것만,
 * 안 고르면 상황의 넷, 상황도 없으면 업종군 기본(의료면 MEDICAL_DEFAULT).
 */
export function briefLooks(chosen: readonly CustomerLook[], count: number, industry: IndustryId | "", situation?: Situation): CustomerLook[] {
  const choices = lookChoices(industry, situation);
  const ok = chosen.filter((l) => choices.includes(l));
  const prefer = industry ? INDUSTRY_PREFER[industry] : undefined;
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
