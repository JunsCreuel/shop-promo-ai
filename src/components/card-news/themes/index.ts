import type { CardTheme } from "../kit";
import { THEME as note } from "./note";
import { THEME as pastel } from "./pastel";
import { THEME as scene } from "./scene";
import { THEME as windowTheme } from "./window";

/**
 * 카드뉴스 테마 (2026-10-23 사용자 레퍼런스: 같은 배경·같은 틀이 반복되는 시리즈).
 * 세트마다 AI 사진 한 장: 메모장·포토 엽서는 모든 장에 까는 배경(bg), 파스텔 프레임·브라우저 창은 누끼로 오릴 주인공(cutout).
 * 레이어 이름 약속: 세트 배경 사진 = "set-bg", 주인공 누끼 = "cutout", 이 장 사진 = "photo" (다시 그릴 때 사진을 찾으려고)
 */
export const CARD_THEMES: Record<string, CardTheme> = {
  card_note: note,
  card_pastel: pastel,
  card_scene: scene,
  card_window: windowTheme,
};
export const CARD_THEME_IDS = ["card_note", "card_pastel", "card_scene", "card_window"] as const;
export type CardThemeId = (typeof CARD_THEME_IDS)[number];
export const THEME_IMAGE: Record<CardThemeId, "bg" | "cutout"> = {
  card_note: "bg",
  card_pastel: "cutout",
  card_scene: "bg",
  card_window: "cutout",
};
/** AI 사진 색 (그림 모델에는 색 이름으로 넘어간다) */
export const THEME_PALETTE: Record<CardThemeId, string[]> = {
  card_note: ["#e6d7c3", "#c8743a"],
  card_pastel: ["#ffffff", "#b4aef0"],
  card_scene: ["#7ec8e3", "#f5d76e"],
  card_window: ["#ffffff", "#2346f0"],
};
export const isCardTheme = (id: string): id is CardThemeId =>
  (CARD_THEME_IDS as readonly string[]).includes(id);
