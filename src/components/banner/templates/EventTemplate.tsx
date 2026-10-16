import type { EventBannerModel } from "@/lib/banner/model";
import { balancedLines, fitText, planWithPhoto, textWidthEm, type StackText } from "@/lib/banner/fit";
import { LINE_HEIGHT, SIZE_LAYOUTS, pillHeight } from "./layout";
import { Frame, Photo, Pill, Txt, footerText } from "./parts";

/**
 * 이벤트 배너 (가운데 정렬).
 *   가게 이름(또는 사진) → [이벤트] → 제목·부제(AI) → 혜택 상자(혜택·대상·기간 = 가게 데이터) → ※ 조건 줄(데이터)
 *   → 예약 안내(AI) 단추 → 위치·전화
 */
export function EventTemplate({ model, photoSrc }: { model: EventBannerModel; photoSrc: string | null }) {
  const L = SIZE_LAYOUTS[model.size];
  const p = model.palette;
  const f = L.font;
  const gap = L.gap;
  const contentWidth = model.width - L.padX * 2;
  const contentHeight = model.height - L.padTop - L.padBottom;
  // 맨 위 가게 이름은 한 줄로 (길면 글씨를 줄인다)
  const shopNameSize = fitText(model.shopName, { maxWidth: contentWidth, maxLines: 1, maxSize: f.shopName, minSize: 20, letterSpacingEm: 0.06 }).fontSize;

  // 혜택 상자 안쪽
  const cardPad = Math.round(gap * 1.5);
  const cardInner = contentWidth - cardPad * 2;
  const metaRows = [
    { label: "대상", value: model.target },
    { label: "기간", value: model.period },
  ].filter((row) => row.value.length > 0);
  const hasCard = model.benefit.length > 0 || metaRows.length > 0;
  const metaLabelWidth = Math.ceil(textWidthEm("대상") * f.meta) + 20;

  // 아래쪽: 예약 안내 단추 + (사진이 있으면 가게 이름) · 위치 · 전화
  const cta = fitText(model.ctaLine, { maxWidth: contentWidth - f.cta * 2, maxLines: 1, maxSize: f.cta, minSize: 22, letterSpacingEm: 0.02 });
  const ctaHeight = model.ctaLine ? pillHeight(cta.fontSize) : 0;
  const footerFor = (withShopName: boolean) => {
    const text = footerText([withShopName ? model.shopName : "", model.location, model.phone]);
    const fit = fitText(text, { maxWidth: contentWidth, maxLines: 2, maxSize: f.footer, minSize: 20 });
    return { text, fit, height: Math.ceil(fit.lines * fit.fontSize * LINE_HEIGHT.body) };
  };

  // 글 칸들 (planStack 이 높이 안에 들어가게 글씨를 같이 줄인다)
  const texts: StackText[] = [
    { id: "title", text: model.title, maxWidth: contentWidth, maxLines: 2, maxSize: f.title, minSize: 56, lineHeight: LINE_HEIGHT.title, letterSpacingEm: -0.02 },
    { id: "subtitle", text: model.subtitle, maxWidth: contentWidth, maxLines: 2, maxSize: f.subtitle, minSize: 26, lineHeight: LINE_HEIGHT.body },
    { id: "benefit", text: model.benefit, maxWidth: cardInner, maxLines: 2, maxSize: f.benefit, minSize: 34, lineHeight: LINE_HEIGHT.tight },
    ...metaRows.map((row, i) => ({
      id: `meta${i}`,
      text: row.value,
      maxWidth: cardInner - metaLabelWidth,
      maxLines: 2,
      maxSize: f.meta,
      minSize: 22,
      lineHeight: LINE_HEIGHT.body,
    })),
    {
      id: "conditions",
      text: model.conditions ? `※ ${model.conditions}` : "",
      maxWidth: contentWidth,
      maxLines: model.conditionsTooLong ? 4 : 2,
      maxSize: f.conditions,
      minSize: 20,
      lineHeight: LINE_HEIGHT.body,
    },
  ];
  // 사진 높이 → 고정 높이 (사진이 없으면 맨 위에 가게 이름 한 줄)
  const fixedFor = (photoHeight: number) =>
    (photoHeight > 0 ? photoHeight + gap : Math.ceil(f.shopName * 1.3) + gap) +
    pillHeight(f.badge) + Math.round(gap * 0.8) +
    (model.subtitle ? Math.round(gap * 0.5) : 0) +
    (hasCard ? Math.round(gap * 1.3) + cardPad * 2 + (model.benefit && metaRows.length ? gap + 2 : 0) + metaRows.length * 8 : 0) +
    (model.conditions ? Math.round(gap * 0.8) : 0) +
    gap + ctaHeight + Math.round(gap * 0.5) + footerFor(photoHeight > 0).height;
  const layout = planWithPhoto(texts, contentHeight, photoSrc ? L.photoHeight : 0, fixedFor);
  const plan = layout.items;
  const photoHeight = layout.photoHeight;
  const footer = footerFor(photoHeight > 0);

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
          alignItems: "center",
        }}
      >
        {photoSrc && photoHeight > 0 ? (
          <Photo src={photoSrc} width={contentWidth} height={photoHeight} />
        ) : (
          <Txt text={model.shopName} size={shopNameSize} weight={700} color={p.heading} align="center" lineHeight={1.3} letterSpacing="0.06em" />
        )}

        {/* 가운데: 남는 높이 안에서 세로 가운데 */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            flexGrow: 1,
            width: contentWidth,
            paddingTop: gap,
          }}
        >
          <Pill text={model.badge} size={f.badge} color={p.heading} background="transparent" border={p.accent} />
          <Txt
            text={model.title}
            lines={balancedLines(model.title, contentWidth, plan.title.fontSize, -0.02)}
            size={plan.title.fontSize}
            weight={700}
            color={p.heading}
            align="center"
            lineHeight={LINE_HEIGHT.title}
            breakAll={plan.title.breakAll}
            letterSpacing="-0.02em"
            style={{ marginTop: Math.round(gap * 0.8), maxWidth: contentWidth }}
          />
          {model.subtitle ? (
            <Txt
              text={model.subtitle}
              lines={balancedLines(model.subtitle, contentWidth, plan.subtitle.fontSize)}
              size={plan.subtitle.fontSize}
              color={p.muted}
              align="center"
              lineHeight={LINE_HEIGHT.body}
              breakAll={plan.subtitle.breakAll}
              style={{ marginTop: Math.round(gap * 0.5), maxWidth: contentWidth }}
            />
          ) : null}

          {hasCard ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: contentWidth,
                marginTop: Math.round(gap * 1.3),
                padding: cardPad,
                borderRadius: 36,
                backgroundColor: p.primary,
                color: p.onPrimary,
              }}
            >
              {model.benefit ? (
                <Txt
                  text={model.benefit}
                  lines={balancedLines(model.benefit, cardInner, plan.benefit.fontSize)}
                  size={plan.benefit.fontSize}
                  weight={700}
                  color={p.onPrimary}
                  align="center"
                  lineHeight={LINE_HEIGHT.tight}
                  breakAll={plan.benefit.breakAll}
                  style={{ maxWidth: cardInner }}
                />
              ) : null}
              {model.benefit && metaRows.length > 0 ? (
                <div style={{ width: cardInner, height: 2, marginTop: Math.round(gap / 2), marginBottom: Math.round(gap / 2), backgroundColor: p.onPrimary, opacity: 0.28 }} />
              ) : null}
              {metaRows.map((row, i) => (
                <div key={row.label} style={{ display: "flex", justifyContent: "center", alignItems: "flex-start", marginTop: i === 0 ? 0 : 8, maxWidth: cardInner }}>
                  <div style={{ fontSize: plan[`meta${i}`].fontSize, fontWeight: 700, lineHeight: LINE_HEIGHT.body, opacity: 0.75, marginRight: 20, flexShrink: 0 }}>
                    {row.label}
                  </div>
                  <Txt
                    text={row.value}
                    size={plan[`meta${i}`].fontSize}
                    color={p.onPrimary}
                    align="left"
                    lineHeight={LINE_HEIGHT.body}
                    breakAll={plan[`meta${i}`].breakAll}
                    style={{ maxWidth: cardInner - metaLabelWidth }}
                  />
                </div>
              ))}
            </div>
          ) : null}

          {model.conditions ? (
            <Txt
              text={`※ ${model.conditions}`}
              lines={balancedLines(`※ ${model.conditions}`, contentWidth, plan.conditions.fontSize)}
              size={plan.conditions.fontSize}
              color={p.muted}
              align="center"
              lineHeight={LINE_HEIGHT.body}
              breakAll={plan.conditions.breakAll}
              style={{ marginTop: Math.round(gap * 0.8), maxWidth: contentWidth }}
            />
          ) : null}
        </div>

        {/* 아래: 예약 안내 + 위치·전화 */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: gap, width: contentWidth }}>
          {model.ctaLine ? <Pill text={model.ctaLine} size={cta.fontSize} color={p.onAccent} background={p.accent} /> : null}
          {footer.text ? (
            <Txt
              text={footer.text}
              size={footer.fit.fontSize}
              color={p.muted}
              align="center"
              lineHeight={LINE_HEIGHT.body}
              breakAll={footer.fit.breakAll}
              style={{ marginTop: Math.round(gap * 0.5), maxWidth: contentWidth }}
            />
          ) : null}
        </div>
      </div>
    </Frame>
  );
}
