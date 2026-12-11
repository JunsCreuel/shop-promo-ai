import type { CSSProperties, Ref } from "react";
import type { Output } from "./outputs";

/**
 * 결과물을 종이 물건처럼 (2026-11-17 새 첫 화면, 기법 출처 docs/design/landing-references.md "결과물을 물건처럼").
 * 2026-11-26 P-012: DESIGN.md 결과물 무대 = 모서리 2(rounded-print) + 아래로 길게 퍼지는 그림자(shadow-object), 기울이지 않음.
 * 예전 흰 종이 여백(p-1·p-2) · 반짝임 층은 기본으로 뺌 (반짝임은 sheen 을 켜야 나옴).
 * 그림은 자르지 않고 원래 비율 그대로.
 */
export function PrintObject({
  out,
  className = "",
  style,
  eager = false,
  sheen = false,
  ref,
}: {
  out: Output;
  className?: string;
  style?: CSSProperties;
  eager?: boolean;
  sheen?: boolean;
  ref?: Ref<HTMLElement>;
}) {
  // 부르는 쪽이 absolute 로 띄우면 그대로, 아니면 반짝임 층의 기준이 되도록 relative
  const pos = /(^|\s)absolute(\s|$)/.test(className) ? "" : "relative";
  return (
    <figure
      ref={ref}
      className={`${pos} overflow-hidden rounded-print bg-white shadow-object ${className}`}
      style={style}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 그림, 원래 비율 그대로 */}
      <img
        src={out.src}
        alt={out.alt}
        width={out.w}
        height={out.h}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block h-auto w-full"
      />
      {sheen && <span aria-hidden className="print-sheen pointer-events-none absolute inset-0" />}
    </figure>
  );
}
