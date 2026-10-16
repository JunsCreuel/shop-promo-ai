import type { MenuBoardModel, MenuBoardRow } from "@/lib/banner/model";
import { fitText, planStack, textWidthEm } from "@/lib/banner/fit";
import { LINE_HEIGHT, SIZE_LAYOUTS, pillHeight } from "./layout";
import { Frame, Photo, Pill, Txt, footerText } from "./parts";

const SIGNATURE_LABEL = "대표";
const NO_PRICE_LABEL = "문의";

/**
 * 메뉴·가격표 배너 (왼쪽 정렬).
 *   가게 이름 + [가격표] → 머리말·한 줄 소개(AI) → 메뉴 표(이름·소요 시간·가격 = 가게 데이터) → 영업시간·전화
 */
export function MenuBoardTemplate({ model, photoSrc }: { model: MenuBoardModel; photoSrc: string | null }) {
  const L = SIZE_LAYOUTS[model.size];
  const p = model.palette;
  const f = L.font;
  const gap = L.gap;
  const contentWidth = model.width - L.padX * 2;
  const contentHeight = model.height - L.padTop - L.padBottom;
  const hasPhoto = photoSrc !== null;

  // ── 메뉴 표: 모든 줄을 같은 글씨 크기로. 가장 긴 이름이 한 줄에 들어가는 크기를 고르되,
  //    너무 작아지지 않게(최대의 80%까지만) 하고 그래도 긴 이름은 두 줄로 쓴다.
  const rowGap = 18; // 이름·시간·가격 사이
  const rowPadY = Math.round(gap * 0.62);
  const tableFor = (rows: MenuBoardRow[]) => {
    const sizingAt = (size: number) => {
      const badgeWidth = Math.ceil(textWidthEm(SIGNATURE_LABEL) * size * 0.72) + 36;
      const durationWidth = Math.ceil(Math.max(0, ...rows.map((r) => textWidthEm(r.duration) * size * 0.9)));
      const priceWidth = Math.ceil(Math.max(0, ...rows.map((r) => textWidthEm(r.price || NO_PRICE_LABEL) * size)));
      const nameWidth = contentWidth - durationWidth - priceWidth - rowGap * 2 - (rows.some((r) => r.isSignature) ? badgeWidth : 0);
      return { durationWidth, priceWidth, nameWidth };
    };
    const minRowSize = Math.round(f.menuRow * 0.8);
    let size = f.menuRow;
    while (size > minRowSize && !rows.every((r) => textWidthEm(r.name) * size <= sizingAt(size).nameWidth)) size -= 2;
    const sizing = sizingAt(size);
    // 이름이 길면 줄을 바꾼다. 띄어쓰기 없는 긴 이름은 글자 단위로(breakAll) 바꿔 옆 칸을 침범하지 않게.
    const names = rows.map((r) => fitText(r.name, { maxWidth: sizing.nameWidth, maxLines: 3, maxSize: size, minSize: size }));
    const height = names.reduce((sum, n) => sum + Math.ceil(Math.max(1, n.lines) * size * LINE_HEIGHT.tight) + rowPadY * 2 + 2, 0);
    return { size, sizing, height, breakAll: names.map((n) => n.breakAll) };
  };

  // ── 아래쪽: 영업시간 · 위치 · 전화
  const footerLines = [model.hours, footerText([model.location, model.phone])].filter((t) => t.length > 0);

  // 표를 뺀 나머지의 높이 (메뉴 수와 상관없는 부분)
  const otherFixed =
    (hasPhoto ? L.menuPhotoHeight + gap : 0) +
    pillHeight(f.badge) + gap +
    (model.tagline ? Math.round(gap * 0.4) : 0) +
    gap + Math.ceil(f.footer * LINE_HEIGHT.body) + 12 + // "외 N개 메뉴" 자리
    Math.round(gap * 1.2) + (footerLines.length > 1 ? 6 : 0);
  // 머리말·소개·아래쪽 글을 가장 작게 썼을 때의 높이
  const minTexts = 48 * LINE_HEIGHT.title + (model.tagline ? 24 * LINE_HEIGHT.body : 0) + footerLines.length * 20 * LINE_HEIGHT.body;

  // 높이가 모자라면 뒤에서부터 메뉴를 뺀다 (빠진 수는 "외 N개 메뉴"로 표시)
  let rows = model.rows;
  let table = tableFor(rows);
  while (rows.length > 1 && otherFixed + table.height + minTexts > contentHeight) {
    rows = rows.slice(0, -1);
    table = tableFor(rows);
  }
  const moreCount = model.moreCount + (model.rows.length - rows.length);
  const moreText = moreCount > 0 ? `외 ${moreCount}개 메뉴` : "";
  const rowSize = table.size;
  const sizing = table.sizing;

  const texts = [
    { id: "header", text: model.header, maxWidth: contentWidth, maxLines: 2, maxSize: f.header, minSize: 48, lineHeight: LINE_HEIGHT.title, letterSpacingEm: -0.02 },
    { id: "tagline", text: model.tagline, maxWidth: contentWidth, maxLines: 2, maxSize: f.tagline, minSize: 24, lineHeight: LINE_HEIGHT.body },
    ...footerLines.map((text, i) => ({ id: `footer${i}`, text, maxWidth: contentWidth, maxLines: 2, maxSize: f.footer, minSize: 20, lineHeight: LINE_HEIGHT.body })),
  ];
  const fixedHeight = otherFixed + table.height;
  const plan = planStack(texts, contentHeight, fixedHeight).items;

  return (
    <Frame width={model.width} height={model.height} palette={p}>
      <div
        style={{
          position: "absolute",
          top: L.padTop,
          left: L.padX,
          width: contentWidth,
          height: contentHeight,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {hasPhoto ? (
          <div style={{ display: "flex", marginBottom: gap }}>
            <Photo src={photoSrc} width={contentWidth} height={L.menuPhotoHeight} />
          </div>
        ) : null}

        {/* 위: 가게 이름 + 가격표 표시 */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: contentWidth }}>
          <Txt
            text={model.shopName}
            size={fitText(model.shopName, { maxWidth: contentWidth - 220, maxLines: 1, maxSize: f.shopName, minSize: 20, letterSpacingEm: 0.04 }).fontSize}
            weight={700}
            color={p.heading}
            lineHeight={1.3}
            letterSpacing="0.04em"
            style={{ width: contentWidth - 220 }}
          />
          <Pill text={model.badge} size={f.badge} color={p.heading} background="transparent" border={p.accent} />
        </div>

        {/* 가운데: 머리말·소개·메뉴 표 */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1, paddingTop: gap, paddingBottom: gap }}>
          <Txt
            text={model.header}
            size={plan.header.fontSize}
            weight={700}
            color={p.heading}
            lineHeight={LINE_HEIGHT.title}
            breakAll={plan.header.breakAll}
            letterSpacing="-0.02em"
            style={{ width: contentWidth }}
          />
          {model.tagline ? (
            <Txt
              text={model.tagline}
              size={plan.tagline.fontSize}
              color={p.muted}
              lineHeight={LINE_HEIGHT.body}
              breakAll={plan.tagline.breakAll}
              style={{ marginTop: Math.round(gap * 0.4), width: contentWidth }}
            />
          ) : null}

          <div style={{ display: "flex", flexDirection: "column", marginTop: gap, width: contentWidth, borderTop: `3px solid ${p.heading}` }}>
            {rows.map((row, rowIndex) => (
              <div
                key={row.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  width: contentWidth,
                  paddingTop: rowPadY,
                  paddingBottom: rowPadY,
                  borderBottom: `2px solid ${p.line}`,
                }}
              >
                {row.isSignature ? (
                  <div
                    style={{
                      display: "flex",
                      fontSize: Math.round(rowSize * 0.72),
                      fontWeight: 700,
                      color: p.onPrimary,
                      backgroundColor: p.primary,
                      borderRadius: 999,
                      paddingTop: 4,
                      paddingBottom: 4,
                      paddingLeft: 14,
                      paddingRight: 14,
                      marginRight: 16,
                      flexShrink: 0,
                    }}
                  >
                    {SIGNATURE_LABEL}
                  </div>
                ) : null}
                <Txt
                  text={row.name}
                  size={rowSize}
                  weight={700}
                  color={p.ink}
                  lineHeight={LINE_HEIGHT.tight}
                  breakAll={table.breakAll[rowIndex]}
                  style={{ flexGrow: 1, flexShrink: 1, width: sizing.nameWidth }}
                />
                <Txt
                  text={row.duration}
                  size={Math.round(rowSize * 0.9)}
                  color={p.muted}
                  align="right"
                  lineHeight={LINE_HEIGHT.tight}
                  style={{ width: sizing.durationWidth, marginLeft: rowGap, flexShrink: 0 }}
                />
                <Txt
                  text={row.price || NO_PRICE_LABEL}
                  size={rowSize}
                  weight={700}
                  color={row.price ? p.heading : p.muted}
                  align="right"
                  lineHeight={LINE_HEIGHT.tight}
                  style={{ width: sizing.priceWidth, marginLeft: rowGap, flexShrink: 0 }}
                />
              </div>
            ))}
          </div>
          {moreText ? (
            <Txt text={moreText} size={f.footer} color={p.muted} align="right" lineHeight={LINE_HEIGHT.body} style={{ marginTop: 12, width: contentWidth }} />
          ) : null}
        </div>

        {/* 아래: 영업시간 · 위치 · 전화 */}
        <div style={{ display: "flex", flexDirection: "column", width: contentWidth }}>
          {footerLines.map((text, i) => (
            <Txt
              key={text}
              text={text}
              size={plan[`footer${i}`].fontSize}
              weight={i === 0 && model.hours ? 700 : 400}
              color={i === 0 && model.hours ? p.ink : p.muted}
              lineHeight={LINE_HEIGHT.body}
              breakAll={plan[`footer${i}`].breakAll}
              style={{ marginTop: i === 0 ? 0 : 6, width: contentWidth }}
            />
          ))}
        </div>
      </div>
    </Frame>
  );
}
