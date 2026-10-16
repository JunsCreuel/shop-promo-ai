/**
 * 배너 템플릿의 크기별 여백·글씨 크기 (px, 1080 너비 기준).
 *
 * 인스타그램 스토리(1080×1920)는 위쪽(프로필 줄)과 아래쪽(답장 칸)이 화면에서 가려지므로
 * 글은 가운데 안전 영역에만 둔다 (위 240, 아래 280 비움).
 */

import type { BannerSize } from "@/lib/types";

export interface SizeLayout {
  /** 왼쪽·오른쪽 여백 */
  padX: number;
  /** 글이 시작하는 위쪽 여백 / 끝나는 아래쪽 여백 */
  padTop: number;
  padBottom: number;
  /** 배경 사진 높이 (사진이 있을 때) */
  photoHeight: number;
  /** 메뉴판 사진 높이 (메뉴 줄 자리를 남기려고 조금 낮게) */
  menuPhotoHeight: number;
  /** 글 칸 사이 기본 간격 */
  gap: number;
  /** 글씨 크기 최댓값 (칸이 좁으면 planStack 이 줄인다) */
  font: {
    shopName: number;
    badge: number;
    title: number;
    subtitle: number;
    benefit: number;
    meta: number;
    conditions: number;
    cta: number;
    footer: number;
    header: number;
    tagline: number;
    menuRow: number;
    noticeDate: number;
    noticeText: number;
  };
}

export const SIZE_LAYOUTS: Record<BannerSize, SizeLayout> = {
  square: {
    padX: 72,
    padTop: 68,
    padBottom: 64,
    photoHeight: 250,
    menuPhotoHeight: 200,
    gap: 24,
    font: {
      shopName: 30,
      badge: 26,
      title: 92,
      subtitle: 38,
      benefit: 62,
      meta: 29,
      conditions: 27,
      cta: 33,
      footer: 26,
      header: 78,
      tagline: 34,
      menuRow: 34,
      noticeDate: 50,
      noticeText: 36,
    },
  },
  portrait: {
    padX: 80,
    padTop: 84,
    padBottom: 80,
    photoHeight: 380,
    menuPhotoHeight: 300,
    gap: 28,
    font: {
      shopName: 32,
      badge: 28,
      title: 100,
      subtitle: 42,
      benefit: 68,
      meta: 31,
      conditions: 29,
      cta: 35,
      footer: 28,
      header: 84,
      tagline: 38,
      menuRow: 36,
      noticeDate: 56,
      noticeText: 40,
    },
  },
  story: {
    padX: 88,
    padTop: 240,
    padBottom: 280,
    photoHeight: 520,
    menuPhotoHeight: 400,
    gap: 34,
    font: {
      shopName: 34,
      badge: 30,
      title: 112,
      subtitle: 46,
      benefit: 76,
      meta: 34,
      conditions: 32,
      cta: 38,
      footer: 30,
      header: 92,
      tagline: 42,
      menuRow: 40,
      noticeDate: 62,
      noticeText: 44,
    },
  },
};

/** 글씨 줄 높이 배수 */
export const LINE_HEIGHT = {
  title: 1.2,
  body: 1.42,
  tight: 1.28,
} as const;

/** 작은 알약 모양 표시의 높이 (글씨 크기 → 높이) */
export function pillHeight(fontSize: number): number {
  return Math.round(fontSize * 1.3 + fontSize * 0.8);
}
