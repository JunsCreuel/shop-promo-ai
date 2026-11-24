import type { IndustryId } from "@/components/auto-banner/brief";
import { SITUATION_REFS } from "@/components/auto-banner/fullEngine";
import { situationsFor } from "@/components/auto-banner/situations";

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
  { id: "fitness", label: "헬스" },
];

/** 한 탭에 보여 줄 최대 장수 (휴대폰 2열 · PC 3열로 두 줄) */
export const GALLERY_MAX = 6;

export type GalleryItem = { id: string; label: string; src: string; w: number; h: number };

export function galleryFor(industry: IndustryId): GalleryItem[] {
  return situationsFor(industry)
    .filter((s) => SITUATION_REFS.has(s.id))
    .slice(0, GALLERY_MAX)
    .map((s) => ({ id: s.id, label: s.label, src: `/create/situations/${s.id}.webp`, w: 394, h: 525 }));
}

export const GALLERY_TABS: readonly { id: IndustryId; label: string }[] = TAB_ORDER.filter((t) => galleryFor(t.id).length >= 2);
