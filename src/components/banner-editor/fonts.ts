import type { FontKey } from "./templates";

/** 캔버스에서 쓸 글꼴 이름. sans 는 사이트 글꼴(G마켓 산스, 이름이 빌드마다 바뀜)을 그대로 받는다 */
export function fontFamilyOf(key: FontKey | undefined, sansFamily: string): string {
  if (key === "serif") return '"Noto Serif KR", serif';
  if (key === "round") return '"Gowun Dodum", sans-serif';
  return sansFamily;
}

export const FONT_LABELS: Record<FontKey, string> = { sans: "고딕", serif: "명조", round: "둥근" };

/** 명조·둥근 글꼴은 쓰는 글자 묶음만 받아 오므로, 캔버스에 그리기 전에 그 글자를 미리 불러 둔다 */
export function loadFontFor(key: FontKey | undefined, weight: string, text: string): Promise<unknown> {
  if (!key || key === "sans" || typeof document === "undefined") return Promise.resolve();
  const w = key === "round" ? "400" : weight === "700" ? "700" : "500";
  return document.fonts.load(`${w} 40px ${fontFamilyOf(key, "")}`, text || "가").catch(() => undefined);
}
