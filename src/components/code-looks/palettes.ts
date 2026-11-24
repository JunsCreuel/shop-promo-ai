import type { IndustryId } from "@/components/auto-banner/brief";
import type { CodePalette } from "./types";

/**
 * 코드 템플릿 색 (2026-11-22 밤샘 리서치 2-x-3 업종별 팔레트 3가지 중 밝은 바탕만 — 흰 카드·막대 위 글이 읽히게).
 * 칸마다 variant 로 돌린다 (같은 주문의 다시 받기 = 다음 색). 손님 화면 코드라 그림 지시문과 따로 둔다.
 */
const P = (bg: string, accent: string, ink: string, sub: string, panel = "#FFFFFF", onAccent = "#FFFFFF"): CodePalette => ({ bg, panel, ink, sub, accent, onAccent });

export const CODE_PALETTES: Record<IndustryId, readonly CodePalette[]> = {
  skin: [P("#EADCCB", "#B07A55", "#3B2B22", "#8C7B6E"), P("#D9E8F5", "#2F4E86", "#1B2A3A", "#6B7C8F"), P("#EEF0E8", "#6E7A64", "#2E2E2A", "#7E8576")],
  nail: [P("#F3E1DC", "#C8858F", "#5A3A3A", "#9B7F7F"), P("#E3E2F3", "#8E9BD0", "#2C3566", "#7A7FA3"), P("#F4EFE6", "#B9A58F", "#1A1A1A", "#8A8378")],
  hair: [P("#E9E4DC", "#4E5A3C", "#2A2A2A", "#86827A"), P("#E6D9CC", "#7A5C48", "#3B2A22", "#8F7F72"), P("#F5F2EC", "#C9A24A", "#111111", "#7D7A74")],
  food: [P("#F6D7C3", "#B23A1E", "#3A1F1A", "#8D6E62"), P("#F4EBD8", "#C8102E", "#2A1E16", "#8C7B66"), P("#FFF4E0", "#E8A54B", "#3A1F1A", "#8D7A62", "#FFFFFF", "#3A1F1A")],
  cafe: [P("#F2D6D3", "#8E2A3A", "#3A2226", "#957C7F"), P("#E9EFE0", "#5E7A3A", "#2E3324", "#7F8873"), P("#F4EFE6", "#9E1B22", "#2B2118", "#8A8077")],
  fitness: [P("#EDE3D6", "#6B4F3A", "#2E2A26", "#8A8076"), P("#E6EBE0", "#5E7A5A", "#2E2E2A", "#7E8579"), P("#F2F2F0", "#1F1F1F", "#111111", "#77777A")],
  clinic: [P("#EEF4FA", "#2F4E86", "#1B2A3A", "#6B7C8F")],
  academy: [P("#F4F1EA", "#23395D", "#1B2433", "#727A86"), P("#EEF3E6", "#3F7A4A", "#22301F", "#76806F")],
  store: [P("#F4E4E1", "#A8505E", "#3A2A2A", "#957F7F"), P("#F5F1EA", "#2B2B2B", "#2B2B2B", "#8A8378")],
  etc: [P("#F4EBDD", "#C4501A", "#2B2118", "#8A7D70"), P("#F5F1EA", "#2B2B2B", "#2B2B2B", "#8A8378")],
};

export function codePalette(industry: IndustryId | "", variant = 0): CodePalette {
  const list = CODE_PALETTES[industry || "etc"];
  return list.at(Math.max(0, variant) % list.length) ?? list[0];
}
