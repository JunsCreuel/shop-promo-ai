import type { SetItem } from "@/components/auto-banner/compose";
import type { BannerSize } from "@/components/banner-editor/templates";

/**
 * 코드 템플릿 디자인 (2026-11-22 밤샘 리서치 새 기법 카드 2-1-6 · 2-3-6, 사용자 "숫자와 정보가 정확해야 하는 홍보물은 템플릿화가 낫다").
 * 그림 AI 를 쓰지 않고 화면이 글과 도형만으로 그린다 — 글자는 적은 그대로라 글자 검사가 필요 없다.
 * 결과 4칸 가운데 한 칸으로 들어간다 (FullResults, 칸마다 AI 그림 대신 이 함수가 그림). 모든 템플릿이 같은 입력을 받는다.
 *
 * 지킬 것 (테스트로 확인):
 *   - 입력에 없는 글·숫자를 지어내지 않는다. 비어 있는 칸은 그리지 않는다 (자리만 남기지 않는다).
 *   - 가게 이름·제목·항목 이름·가격·기간은 그림에 한 번씩만 (가게 이름은 한 번).
 *   - 모든 글은 그림 안에, 글끼리 겹치지 않게. 길면 fit() 으로 줄인다.
 *   - 세로(3:4 · 4:5 · 9:16) · 정사각(1:1) · 가로(16:9) 모두 그린다.
 */
export type CodeItem = {
  /** 메뉴·시술 이름 (적은 그대로) */
  name: string;
  /** 판매가 (이미 "55,000원" 처럼 다듬어 옴) */
  price: string;
  /** 정가 (있을 때만, 가운데 줄을 긋는다) */
  was?: string;
};

export type CodePalette = {
  /** 바탕 */
  bg: string;
  /** 카드·막대 같은 판 (보통 흰색) */
  panel: string;
  /** 글 */
  ink: string;
  /** 작은 글 · 가는 선 */
  sub: string;
  /** 강조 (가격·추천 테두리 한 곳) */
  accent: string;
  /** 강조색 위 글 */
  onAccent: string;
};

export type CodeLookInput = {
  shop: string;
  /** 작은 머리글 (빈 글이면 안 그림) */
  label: string;
  /** 큰 제목. 줄바꿈(\n)으로 두 줄까지 */
  headline: string;
  /** 사장님이 적은 줄 (상황 칸 값 · 혜택 · 조건 등, 최대 5줄). 메뉴 줄과 기간은 들어 있지 않다 */
  lines: string[];
  /** 메뉴·시술 (0~8개) */
  items: CodeItem[];
  /** 기간 (빈 글이면 안 그림) */
  period: string;
  phone: string;
  address: string;
  palette: CodePalette;
  /** 상황 칸 값 (예: 헤어 가격표의 기장 추가 요금 "lengths"), 템플릿마다 쓰는 것만 */
  extras?: Record<string, string>;
};

export type CodeLookCompose = (p: CodeLookInput, size: BannerSize) => SetItem;
