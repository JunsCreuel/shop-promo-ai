import type { NoticeBannerModel } from "@/lib/banner/model";
import { balancedLines, fitText, planWithPhoto, type StackText } from "@/lib/banner/fit";
import { LINE_HEIGHT, SIZE_LAYOUTS, pillHeight } from "./layout";
import { Frame, Photo, Pill, Txt, footerText } from "./parts";

/**
 * 공지 배너 (휴무·영업시간 변경, 가운데 정렬).
 *   가게 이름(또는 사진) → [휴무] → 제목·부제(AI) → 날짜 상자(데이터) → 공지 내용 원문(데이터) → 안내 줄(AI, 있을 때만) → 위치·전화
 */
export function NoticeTemplate({ model, photoSrc }: { model: NoticeBannerModel; photoSrc: string | null }) {
  const L = SIZE_LAYOUTS[model.size];
  const p = model.palette;
  const f = L.font;
  const gap = L.gap;
  const contentWidth = model.width - L.padX * 2;
  const contentHeight = model.height - L.padTop - L.padBottom;
  // 맨 위 가게 이름은 한 줄로 (길면 글씨를 줄인다)
  const shopNameSize = fitText(model.shopName, { maxWidth: contentWidth, maxLines: 1, maxSize: f.shopName, minSize: 20, letterSpacingEm: 0.06 }).fontSize;
  const datePadX = Math.round(gap * 1.4);
  const datePadY = Math.round(gap * 0.9);

  // 아래쪽: (사진이 있으면 가게 이름) · 위치 · 전화
  const footerFor = (withShopName: boolean) => {
    const text = footerText([withShopName ? model.shopName : "", model.location, model.phone]);
    const fit = fitText(text, { maxWidth: contentWidth, maxLines: 2, maxSize: f.footer, minSize: 20 });
    return { text, fit, height: Math.ceil(fit.lines * fit.fontSize * LINE_HEIGHT.body) };
  };

  const texts: StackText[] = [
    { id: "title", text: model.title, maxWidth: contentWidth, maxLines: 2, maxSize: f.title, minSize: 56, lineHeight: LINE_HEIGHT.title, letterSpacingEm: -0.02 },
    { id: "subtitle", text: model.subtitle, maxWidth: contentWidth, maxLines: 2, maxSize: f.subtitle, minSize: 26, lineHeight: LINE_HEIGHT.body },
    { id: "date", text: model.period, maxWidth: contentWidth - datePadX * 2, maxLines: 2, maxSize: f.noticeDate, minSize: 30, lineHeight: LINE_HEIGHT.tight },
    { id: "text", text: model.text, maxWidth: contentWidth, maxLines: 4, maxSize: f.noticeText, minSize: 24, lineHeight: LINE_HEIGHT.body },
    { id: "cta", text: model.ctaLine, maxWidth: contentWidth, maxLines: 1, maxSize: f.cta, minSize: 22, lineHeight: LINE_HEIGHT.body },
  ];
  // 사진 높이 → 고정 높이 (사진이 없으면 맨 위에 가게 이름 한 줄)
  const fixedFor = (photoHeight: number) =>
    (photoHeight > 0 ? photoHeight + gap : Math.ceil(f.shopName * 1.3) + gap) +
    pillHeight(f.badge) + Math.round(gap * 0.8) +
    (model.subtitle ? Math.round(gap * 0.5) : 0) +
    (model.period ? Math.round(gap * 1.3) + datePadY * 2 : 0) +
    (model.text ? Math.round(gap * 1.1) : 0) +
    (model.ctaLine ? gap : 0) +
    gap + footerFor(photoHeight > 0).height;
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
          {model.period ? (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginTop: Math.round(gap * 1.3),
                paddingTop: datePadY,
                paddingBottom: datePadY,
                paddingLeft: datePadX,
                paddingRight: datePadX,
                borderRadius: 32,
                backgroundColor: p.primary,
                maxWidth: contentWidth,
              }}
            >
              <Txt
                text={model.period}
                lines={balancedLines(model.period, contentWidth - datePadX * 2, plan.date.fontSize)}
                size={plan.date.fontSize}
                weight={700}
                color={p.onPrimary}
                align="center"
                lineHeight={LINE_HEIGHT.tight}
                breakAll={plan.date.breakAll}
              />
            </div>
          ) : null}
          {model.text ? (
            <Txt
              text={model.text}
              lines={balancedLines(model.text, contentWidth, plan.text.fontSize)}
              size={plan.text.fontSize}
              color={p.ink}
              align="center"
              lineHeight={LINE_HEIGHT.body}
              breakAll={plan.text.breakAll}
              style={{ marginTop: Math.round(gap * 1.1), maxWidth: contentWidth }}
            />
          ) : null}
          {model.ctaLine ? (
            <Txt
              text={model.ctaLine}
              size={plan.cta.fontSize}
              weight={700}
              color={p.heading}
              align="center"
              lineHeight={LINE_HEIGHT.body}
              breakAll={plan.cta.breakAll}
              style={{ marginTop: gap, maxWidth: contentWidth }}
            />
          ) : null}
        </div>

        {footer.text ? (
          <Txt
            text={footer.text}
            size={footer.fit.fontSize}
            color={p.muted}
            align="center"
            lineHeight={LINE_HEIGHT.body}
            breakAll={footer.fit.breakAll}
            style={{ paddingTop: gap, maxWidth: contentWidth }}
          />
        ) : null}
      </div>
    </Frame>
  );
}
