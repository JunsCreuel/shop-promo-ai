import type { FontKey } from "./templates";

/** 캔버스에서 쓸 글꼴 이름. sans 는 사이트 글꼴(G마켓 산스, 이름이 빌드마다 바뀜)을 그대로 받는다 */
export function fontFamilyOf(key: FontKey | undefined, sansFamily: string): string {
  if (key === "serif") return '"Noto Serif KR", serif';
  if (key === "round") return '"Gowun Dodum", sans-serif';
  if (key === "gothic") return '"Pretendard Variable", Pretendard, sans-serif';
  if (key === "latin") return '"Cormorant Garamond", "Noto Serif KR", serif';
  if (key === "heavy") return '"Black Han Sans", sans-serif';
  if (key === "bubble") return '"Jua", sans-serif';
  if (key === "display") return '"Do Hyeon", sans-serif';
  if (key === "suit") return '"SUIT Variable", "Pretendard Variable", sans-serif';
  if (key === "wanted") return '"Wanted Sans Variable", "Pretendard Variable", sans-serif';
  // 2026-11-24 사용자 글꼴 세트 (globals.css @font-face, public/fonts)
  if (key === "maru") return '"MaruBuri", "Noto Serif KR", serif';
  if (key === "neo") return '"NanumSquareNeo", "Pretendard Variable", sans-serif';
  if (key === "pen") return '"NanumPen", cursive';
  return sansFamily;
}

/** 명조·둥근 글꼴은 쓰는 글자 묶음만 받아 오므로, 캔버스에 그리기 전에 그 글자를 미리 불러 둔다 */
export function loadFontFor(
  key: FontKey | undefined,
  weight: string,
  text: string,
  italic = false,
): Promise<unknown> {
  if (!key || key === "sans" || typeof document === "undefined") return Promise.resolve();
  const w =
    key === "pen"
      ? "400"
      : key === "maru"
        ? Number(weight) >= 600
          ? "700"
          : "400"
        : key === "neo"
          ? Number(weight) >= 800
            ? "900"
            : Number(weight) >= 600
              ? "700"
              : "400"
          : key === "round" || key === "heavy" || key === "bubble" || key === "display"
            ? "400"
            : key === "gothic" || key === "suit" || key === "wanted"
              ? weight
              : key === "latin"
                ? italic
                  ? "500"
                  : "600"
                : weight === "800"
                  ? "800"
                  : weight === "700"
                    ? "700"
                    : "500";
  return document.fonts
    .load(`${italic ? "italic " : ""}${w} 40px ${fontFamilyOf(key, "")}`, text || "가")
    .catch(() => undefined);
}

/** 캔버스 기본 글꼴(G마켓 산스) 이름. 사이트 본문은 Pretendard 라서 CSS 변수에서 직접 읽는다 */
export function canvasSansFamily(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-gmarket").trim();
  return v || getComputedStyle(document.body).fontFamily;
}

/** G마켓 산스 세 굵기를 미리 받아 둔다 (제목에만 쓰여서 아직 안 받았을 수 있음) */
export function loadCanvasSans(family: string): Promise<unknown> {
  return Promise.all(
    ["300", "500", "700"].map((w) =>
      document.fonts.load(`${w} 40px ${family}`, "가A1").catch(() => undefined),
    ),
  );
}
