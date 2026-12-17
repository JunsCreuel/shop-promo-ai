import type { ReactNode } from "react";
import { CardDeck, ReelPlayer, Zoom } from "./Look";
import { Scene, Stage } from "./Scene";

/**
 * 제작 예시 (DESIGN.md 8장): 고객이 서로 다른 셋을 먼저 — 온라인 쇼핑몰 할인 배너 · 기업 행사 안내 · 매장 포스터. 그 옆에 카드뉴스 · 릴스 표지, 맨 아래 업종이 다른 매장 포스터 넷.
 * 넓은 화면은 줄마다 결과물의 높이를 맞춘다(칸 폭 = 그림의 가로 비율), 768 아래는 한 열. 한 메뉴로만 채우지 않는다.
 * 모두 가상 사례라 제목 위에 꼬리표를 단다. 결과물 속 글은 받은 글과 메뉴 · 가게 이름만 쓴다.
 */
const POSTERS = [
  { name: "음식점", src: "/alley/wall-gopchang.webp", alt: "음식점 소곱창전골 포스터", h: 909 },
  { name: "카페", src: "/alley/wall-matcha.webp", alt: "카페 말차 티라미수 포스터", h: 909 },
  { name: "헬스장", src: "/alley/wall-fitness.webp", alt: "헬스장 새해 회원권 포스터", h: 963 },
  { name: "에스테틱", src: "/alley/wall-facial.webp", alt: "에스테틱 수분 진정 페이셜 포스터", h: 963 },
];
const CARDS = [
  { src: "/alley/moru-feed-1.webp", alt: "카드뉴스 첫 장: 딸기철만 기다렸다! 딸기케이크 맛집.zip" },
  { src: "/alley/moru-feed-2.webp", alt: "카드뉴스 둘째 장: 01. 모루카페, 시트보다 딸기가 더 두꺼워!" },
] as const;

const cap = (who: string, what: string) => (
  <figcaption className="mt-5 text-base font-bold">
    <span className="mr-2 font-semibold text-muted">{who}</span>
    {what}
  </figcaption>
);

export function Showcase({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="work" className="scroll-mt-16 bg-white px-5 py-16 md:px-[5.6vw] md:pb-[5vw] md:pt-[7vw]">
      <p className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-xs font-bold text-white">가상 사례</p>
      <h2 className={`mt-4 ${titleClass}`}>{title}</h2>
      <div className="mt-8 grid items-start gap-y-12 md:mt-[3.4vw] md:grid-cols-[1.792fr_0.75fr] md:gap-x-[2vw]">
        <figure className="al-up">
          <Zoom src="/alley/mall-sale.webp" alt="온라인 쇼핑몰 브랜드데이 전 상품 20% 할인 배너" width={1600} height={893} />
          {cap("온라인 쇼핑몰", "할인 배너")}
        </figure>
        <figure className="al-up mx-auto w-full max-w-[360px] md:max-w-none" style={{ ["--d" as string]: "120ms" }}>
          <Zoom src="/alley/event-briefing.webp" alt="기업 신제품 설명회 안내 포스터" width={1200} height={1600} />
          {cap("기업", "행사 안내")}
        </figure>
      </div>
      <div className="mt-12 grid items-start gap-y-12 md:mt-[4vw] md:grid-cols-[1.1fr_0.8fr_0.5625fr] md:gap-x-[2vw]">
        <figure>
          <div className="relative aspect-[1.1]">
            <Stage ratio={4 / 3} x={0.43} y={0.62} zoom={1.45} sizes="(min-width: 768px) 70vw, 165vw" src={["/alley/window-1100.webp", 1100, "/alley/window-2000.webp", 2000]}>
              <div className="al-stick absolute left-[41.2%] top-[24.4%] w-[21%] [--d:250ms]">
                <Zoom src="/alley/wall-donkatsu.webp" alt="음식점 수제 등심 돈까스 포스터" width={732} height={963} />
              </div>
            </Stage>
          </div>
          {cap("매장", "창문 포스터")}
        </figure>
        <figure>
          <CardDeck cards={CARDS} />
          {cap("매장", "인스타그램 카드뉴스")}
        </figure>
        <figure className="mx-auto w-full max-w-[360px] md:max-w-none">
          <div className="relative aspect-[9/16] overflow-hidden rounded-print bg-ink">
            <ReelPlayer src="/alley/moru-strawberry.mp4" poster="/alley/moru-strawberry.webp" label="모루카페 딸기케이크 홍보 릴스" />
          </div>
          {cap("매장", "릴스 표지")}
        </figure>
      </div>
      <ul className="mt-14 grid grid-cols-2 items-end gap-x-5 gap-y-8 md:mt-[5vw] md:grid-cols-4 md:gap-x-[2vw]">
        {POSTERS.map((p, i) => (
          <li key={p.src} className="al-up" style={{ ["--d" as string]: `${i * 120}ms` }}>
            <Zoom src={p.src} alt={p.alt} width={732} height={p.h} className="drop-shadow-[0_2px_4px_rgb(0_0_0/0.3)]" />
            <p className="mt-4 text-base font-bold">{p.name}</p>
          </li>
        ))}
      </ul>
    </Scene>
  );
}
