import type { IndustryId } from "@/components/auto-banner/brief";
import { SITUATION_REFS } from "@/components/auto-banner/fullEngine";
import { situationsFor } from "@/components/auto-banner/situations";
import { cleanSample } from "@/components/auto-banner/agent/sampleCopy";

/**
 * 첫 화면 "상황별 예시" (2026-11-20 사용자 지적 "레퍼런스 띠 위치가 캠펭과 너무 같아 베꼈다는 느낌" → 흐르는 띠 대신).
 * 업종 탭마다 그 업종의 상황 예시 그림(실제 엔진으로 그린 가짜 가게, public/create/situations/{상황 id}.webp)을 상황 표 순서대로.
 * 그림이 있는 상황만 쓴다 — 업종 예시 그림(디자인 기법 그림)을 상황 이름 아래 끼우면 이름과 그림이 어긋나므로.
 * 상황 예시 그림이 늘면(fullEngine SITUATION_REFS) 여기도 저절로 는다.
 */

/**
 * 탭 순서·짧은 이름 (주문서 업종 이름은 길어서 탭에는 줄여 씀). 열린 업종(situations OPEN_INDUSTRIES)만 — 2026-11-24 음식점 · 카페 · 헬스.
 * 상황 예시 그림이 두 장 넘게 생긴 업종만 탭으로 보인다 (헬스는 상황 예시가 모이면 저절로).
 */
const TAB_ORDER: readonly { id: IndustryId; label: string }[] = [
  { id: "food", label: "음식점" },
  { id: "cafe", label: "카페" },
  { id: "fitness", label: "헬스·필라테스" },
  { id: "skin", label: "에스테틱" },
  { id: "clinic", label: "병원" },
];

/** 한 탭에 보여 줄 최대 장수 (휴대폰 2열 · PC 3열로 두 줄) */
export const GALLERY_MAX = 6;

export type GalleryItem = { id: string; label: string; src: string; w: number; h: number };

/**
 * 상황 예시 그림이 아직 없는 업종에서, 업종 예시 그림 가운데 그 상황을 그대로 그린 것 (2026-11-25 P-001 #5: 열린 업종 헬스만 탭이 없었음).
 * 그림 속 문구가 상황 이름과 같은 것만: 헬스 "회원권 할인"(사진 + 강조 띠, 체크·가격 줄은 맨 위 회전목마에 있어 겹치지 않게) · "체험 수업"(1:1 체험 레슨, 풀 사진)
 */
const LOOK_AS_SITUATION: Partial<Record<string, string>> = {
  // 2026-11-29 대표 "칭찬 줄 든 견본도 홈에서 같이 빼 줘": 상황 그림에 칭찬 줄 · 문장이 있으면 그림 속 홍보 이름이 같은 깨끗한 견본으로 (P-021 새 견본, 디자인·UX팀이 열어 봄, 그림 0장)
  "food-new": "/create/looks/food/callout.webp", // 신메뉴 출시 · 치즈 돈가스
  "food-sale": "/create/looks/food/block.webp", // 신메뉴 할인 · 제육 덮밥
  "food-lunch": "/create/looks/food/darktable.webp", // 점심 특선·세트 · 고등어 구이 정식
  "food-open": "/create/looks/food/glyph.webp", // 오픈 안내 · 냄비 우동
  "food-season": "/create/looks/food/bleed.webp", // 시즌 한정 메뉴 · 굴국밥
  // 대표 선택 (2026-11-29 "그 카페는 매거진 커버 예전에 했던 거"): 11-20 매거진 커버 유자 에이드를 기록에서 되살림 (예전 looks/cafe/studio.webp, 2a9fd8f 전).
  // 그림 속 "따뜻한 햇살을 담아 상큼한 유자의 선물" 줄이 있지만 대표가 보고 고른 것 — 칭찬 줄 표(PRAISE_SAMPLES)에는 넣지 않는다
  "cafe-new": "/create/looks/cafe/studio-yuja.webp", // 신메뉴·시즌 음료 · 유자 에이드 (YUZU)
  "cafe-limited": "/create/looks/cafe/serif.webp", // 한정 디저트 · 얼그레이 케이크
  "cafe-goods": "/create/looks/cafe/bleed.webp", // 원두·굿즈 판매 · 에티오피아 원두
  "fitness-membership": "/create/looks/fitness/promoband.webp",
  // 2026-11-29 P-021: 풀 사진 견본이 "회원권 할인"으로 바뀌어 체험 수업은 3단 나눔 견본("체험 수업 · PT 체험 1회")으로
  "fitness-trial": "/create/looks/fitness/triptych.webp",
  "skin-new": "/create/looks/skin/estcare.webp",
  "skin-welcome": "/create/looks/skin/estcard.webp",
  "skin-season": "/create/looks/skin/estface.webp",
  "skin-price": "/create/looks/skin/estprice.webp",
  "skin-holiday": "/create/looks/skin/estquiet.webp",
  "skin-anniversary": "/create/looks/skin/eststill.webp",
  "clinic-holiday": "/create/looks/clinic/mednotice.webp",
  "clinic-hours": "/create/looks/clinic/medgrid.webp",
  "clinic-parking": "/create/looks/clinic/medchart.webp",
  "clinic-checkup": "/create/looks/clinic/medmodel.webp",
};

export function galleryFor(industry: IndustryId): GalleryItem[] {
  return situationsFor(industry)
    .map((s): GalleryItem | null => {
      // 상황 그림 → 칭찬 줄 · 문장이 있으면(sampleCopy PRAISE_SAMPLES · SENTENCE_SAMPLES) 같은 홍보의 깨끗한 견본 → 그것도 없으면 뺌
      const own = SITUATION_REFS.has(s.id) ? `/create/situations/${s.id}.webp` : null;
      if (own && cleanSample(own)) return { id: s.id, label: s.label, src: own, w: 394, h: 525 };
      const look = LOOK_AS_SITUATION[s.id];
      return look && cleanSample(look) ? { id: s.id, label: s.label, src: look, w: 504, h: 672 } : null;
    })
    .filter((x): x is GalleryItem => x !== null)
    .slice(0, GALLERY_MAX);
}

export const GALLERY_TABS: readonly { id: IndustryId; label: string }[] = TAB_ORDER.filter((t) => galleryFor(t.id).length >= 2);
