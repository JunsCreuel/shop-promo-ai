import type { ReactNode } from "react";
import { CardDeck, Zoom } from "./Look";
import { Scene } from "./Scene";

/** 대표 제작 예시: 가상 브랜드의 상업 디자인. 원본 비율을 보존하고 매체별로 보여 준다. */
const CARDS = [
  { src: "/alley/portfolio/moru-season-01.svg", alt: "모루카페 딸기케이크 시즌 카드뉴스 표지" },
  { src: "/alley/portfolio/moru-season-02.svg", alt: "모루카페 딸기케이크 시즌 카드뉴스 두 번째 장" },
] as const;

const cap = (who: string, what: string) => (
  <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-2 text-sm">
    <span className="font-semibold text-ink">{what}</span>
    <span className="text-muted">{who}</span>
  </figcaption>
);

export function Showcase({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="work" className="scroll-mt-16 bg-white px-5 py-16 md:px-[5.6vw] md:py-[7vw]">
      <h2 className={titleClass}>{title}</h2>
      <p className="mt-2 text-sm text-muted">가상 브랜드의 제작 예시</p>
      <div className="mt-8 grid items-start gap-10 md:mt-[3.4vw] md:grid-cols-2 md:gap-8">
        <figure className="min-w-0 md:col-span-2">
          <Zoom src="/alley/portfolio/maru-brand-day.svg" alt="마루 키친 브랜드데이 할인 웹배너" width={1600} height={900} />
          {cap("온라인 쇼핑몰", "브랜드데이 웹배너")}
        </figure>
        <figure className="min-w-0">
          <Zoom src="/alley/portfolio/partner-preview.svg" alt="기업 신제품 설명회 안내 포스터" width={1200} height={1600} />
          {cap("기업", "파트너 초청 행사 포스터")}
        </figure>
        <figure className="min-w-0">
          <CardDeck cards={CARDS} />
          {cap("카페", "시즌 인스타그램 카드뉴스")}
        </figure>
        <figure className="min-w-0">
          <Zoom src="/alley/wall-gopchang.webp" alt="음식점 소곱창전골 포스터" width={732} height={909} />
          {cap("음식점", "시즌 메뉴 포스터")}
        </figure>
        <figure className="min-w-0">
          <Zoom src="/alley/wall-facial.webp" alt="에스테틱 수분 진정 페이셜 포스터" width={732} height={963} />
          {cap("에스테틱", "시즌 시술 안내 포스터")}
        </figure>
      </div>
    </Scene>
  );
}
