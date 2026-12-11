import "server-only";
import type { TasteId, TasteStyle } from "./tastes";

/** 가게 취향을 그리는 말로 (서버에만). 그림에 글자로 찍히지 않게 영어로 */
const DRAW: Record<TasteStyle, string> = {
  "bg-light": "a bright, light-toned background, never a dark one",
  "bg-dark": "a dark, deep-toned background",
  "type-big": "large, easy-to-read lettering",
  "type-bold": "heavy, bold lettering",
  "type-thin": "thin, light lettering",
  "type-hand": "a handwritten lettering style for the headline",
  "type-clean": "plain, upright sans-serif lettering (no handwriting)",
  calm: "a calm, muted color palette",
  vivid: "a vivid, saturated color palette",
  warm: "warm color tones",
  cool: "cool, fresh color tones",
  simple: "a simple composition with generous empty space and few decorations",
  rich: "a full, lively composition without large empty areas",
};

function phrase(id: TasteId): string {
  if (id.startsWith("like-")) return `${id.slice(5)} as the main design color`;
  if (id.startsWith("no-")) return `no ${id.slice(3)} in the background, panels or lettering`;
  return DRAW[id as TasteStyle];
}

/** 새로 그리는 홍보물에 붙는 한 줄 (이번 주문에서 고른 배경 · 색은 뒤 줄이 이긴다) */
export function tasteLine(picks: readonly TasteId[]): string {
  if (!picks.length) return "";
  return `Standing design preferences of this shop owner: ${picks.map(phrase).join("; ")}. Follow them even where a background, color or lettering rule above says otherwise. They describe the design and are never written on the poster; the product and any photograph given by the owner keep their real colors.`;
}

/** 사진 먼저 (글자 없는 음식 사진)의 배경 밝기 */
export const tasteGround = (picks: readonly TasteId[]): "light" | "dark" | null =>
  picks.includes("bg-light") || picks.includes("like-white")
    ? "light"
    : picks.includes("bg-dark") || picks.includes("like-black")
      ? "dark"
      : null;
