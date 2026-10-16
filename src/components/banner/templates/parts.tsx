/**
 * 배너 템플릿이 같이 쓰는 조각 (next/og ImageResponse 용 — 서버에서만 그림).
 *
 * ImageResponse(satori)의 규칙
 * - flexbox 만 된다. 자식이 둘 이상인 div 에는 display: "flex" 를 꼭 쓴다.
 * - 스타일은 style 속성으로만 (Tailwind 클래스 안 됨).
 * - 한국어 줄바꿈은 낱말 단위(wordBreak: "keep-all"). 낱말이 너무 길 때만 글자 단위("break-all").
 */

import type { CSSProperties, ReactNode } from "react";
import type { BannerPalette } from "@/lib/banner/colors";
import { mix } from "@/lib/banner/colors";

export const FONT_FAMILY = "Pretendard";

/** 바탕 + 장식(옅은 동그라미, 안쪽 테두리) + 내용 */
export function Frame({
  width,
  height,
  palette,
  children,
}: {
  width: number;
  height: number;
  palette: BannerPalette;
  children: ReactNode;
}) {
  const big = Math.round(width * 0.66);
  const small = Math.round(width * 0.44);
  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        backgroundColor: palette.background,
        fontFamily: FONT_FAMILY,
        color: palette.ink,
      }}
    >
      <div
        style={{
          position: "absolute",
          width: big,
          height: big,
          borderRadius: big,
          backgroundColor: palette.decoration,
          top: -Math.round(big * 0.38),
          right: -Math.round(big * 0.3),
        }}
      />
      <div
        style={{
          position: "absolute",
          width: small,
          height: small,
          borderRadius: small,
          backgroundColor: mix(palette.background, palette.primary, 0.07),
          bottom: -Math.round(small * 0.36),
          left: -Math.round(small * 0.3),
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 26,
          left: 26,
          right: 26,
          bottom: 26,
          borderRadius: 30,
          border: `2px solid ${palette.line}`,
        }}
      />
      {children}
    </div>
  );
}

const JUSTIFY = { left: "flex-start", center: "center", right: "flex-end" } as const;

/**
 * 글 한 덩어리.
 * - satori 는 한 줄짜리 글에 textAlign 을 잘 적용하지 않아서, 바깥 flex 상자로 왼쪽·가운데·오른쪽을 맞춘다.
 * - lines 를 주면 그 줄 나눔 그대로 그린다 (balancedLines 로 고르게 나눈 제목 등).
 * - style 은 바깥 상자(여백·너비)에 들어간다.
 */
export function Txt({
  text,
  lines,
  size,
  weight = 400,
  color,
  align = "left",
  lineHeight,
  breakAll = false,
  letterSpacing,
  style,
}: {
  text: string;
  /** 미리 나눈 줄 (없으면 satori 가 낱말 단위로 줄을 바꿈) */
  lines?: string[];
  size: number;
  weight?: 400 | 700;
  color: string;
  align?: "left" | "center" | "right";
  lineHeight: number;
  breakAll?: boolean;
  letterSpacing?: string;
  style?: CSSProperties;
}) {
  const textStyle: CSSProperties = {
    fontSize: size,
    fontWeight: weight,
    color,
    textAlign: align,
    lineHeight,
    wordBreak: breakAll ? "break-all" : "keep-all",
    ...(letterSpacing ? { letterSpacing } : {}),
  };
  const useLines = lines && lines.length > 1 && !breakAll;
  return (
    <div style={{ display: "flex", justifyContent: JUSTIFY[align], ...style }}>
      {useLines ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: JUSTIFY[align] }}>
          {lines.map((line, i) => (
            <div key={i} style={textStyle}>
              {line}
            </div>
          ))}
        </div>
      ) : (
        <div style={textStyle}>{text}</div>
      )}
    </div>
  );
}

/** 알약 모양 표시 (예: "이벤트", "휴무") */
export function Pill({
  text,
  size,
  color,
  background,
  border,
}: {
  text: string;
  size: number;
  color: string;
  background: string;
  border?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size,
        fontWeight: 700,
        lineHeight: 1.3,
        color,
        backgroundColor: background,
        border: border ? `2px solid ${border}` : "none",
        borderRadius: 999,
        paddingTop: Math.round(size * 0.38),
        paddingBottom: Math.round(size * 0.38),
        paddingLeft: Math.round(size * 0.9),
        paddingRight: Math.round(size * 0.9),
        letterSpacing: "0.02em",
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
}

/** 배경 사진 (둥근 모서리, 꽉 채움) */
export function Photo({ src, width, height }: { src: string; width: number; height: number }) {
  return (
    // ImageResponse 는 next/image 를 쓸 수 없고 <img> 만 된다.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={width} height={height} alt="" style={{ width, height, objectFit: "cover", borderRadius: 32 }} />
  );
}

/** 아래쪽 한 줄: 가게 이름 · 위치 · 전화 (있는 것만) */
export function footerText(parts: string[]): string {
  return parts.filter((p) => p.length > 0).join("  ·  ");
}
