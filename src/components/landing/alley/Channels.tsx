import type { ReactNode } from "react";
import { CardDeck, ReelPlayer, Zoom } from "./Look";
import { PromoLedge } from "./Promo";
import { Scene, Stage } from "./Scene";

/**
 * 제작 예시 (DESIGN.md 8장): 업종이 다른 포스터 넷을 먼저, 그 아래 가게 창에 붙은 포스터 · 카드뉴스 · 릴스.
 * 넓은 화면 아랫줄은 세 결과물의 높이를 맞춘 한 줄(칸 폭 = 그림의 가로 비율), 768 아래는 한 열. 한 메뉴로만 채우지 않는다.
 * 결과물 속 글은 받은 글과 메뉴 · 가게 이름만 쓴다. reelsFrom = 릴스가 들어 있는 가장 낮은 요금제 이름.
 */
const POSTERS = [
  { name: "음식점", src: "/alley/wall-gopchang.webp", alt: "음식점 소곱창전골 포스터", h: 909 },
  { name: "카페", src: "/alley/wall-matcha.webp", alt: "카페 말차 티라미수 포스터", h: 909 },
  { name: "헬스장", src: "/alley/wall-fitness.webp", alt: "헬스장 새해 회원권 포스터", h: 963 },
  { name: "에스테틱", src: "/alley/wall-facial.webp", alt: "에스테틱 수분 진정 페이셜 포스터", h: 963 },
];
const CARDS = [
  { src: "/alley/moru-card-1.webp", alt: "카드뉴스 첫 장: 딸기철만 기다렸다! 딸기케이크 맛집.zip" },
  { src: "/alley/moru-card-2.webp", alt: "카드뉴스 둘째 장: 케이크 단면 사진" },
] as const;

const cap = (name: string, note?: string) => (
  <figcaption className="mt-4 flex items-baseline justify-between gap-3 text-base font-bold">
    {name}
    {note && <span className="text-sm font-semibold text-muted">{note}</span>}
  </figcaption>
);

export function Showcase({ title, titleClass, reelsFrom }: { title: ReactNode; titleClass: string; reelsFrom: string }) {
  return (
    <Scene id="work" className="scroll-mt-16 bg-white px-5 py-16 md:px-[5.6vw] md:pb-[5vw] md:pt-[7vw]">
      <p className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-xs font-bold text-white">가상 매장 예시</p>
      <h2 className={`mt-4 ${titleClass}`}>{title}</h2>
      <ul className="mt-8 grid grid-cols-2 items-end gap-x-5 gap-y-8 md:mt-[3.4vw] md:grid-cols-4 md:gap-x-[2vw]">
        {POSTERS.map((p, i) => (
          <li key={p.src} className="al-up" style={{ ["--d" as string]: `${i * 120}ms` }}>
            <Zoom src={p.src} alt={p.alt} width={732} height={p.h} className="drop-shadow-[0_2px_4px_rgb(0_0_0/0.3)]" />
            <p className="mt-4 text-base font-bold">{p.name}</p>
          </li>
        ))}
      </ul>
      <div className="mt-14 grid items-start gap-y-12 md:mt-[10vw] md:grid-cols-[1.1fr_0.8fr_0.5625fr] md:gap-x-[2vw]">
        <figure>
          <div className="relative aspect-[1.1]">
            <Stage ratio={4 / 3} x={0.43} y={0.62} zoom={1.45} sizes="(min-width: 768px) 70vw, 165vw" src={["/alley/window-1100.webp", 1100, "/alley/window-2000.webp", 2000]}>
              <div className="al-stick absolute left-[41.2%] top-[24.4%] w-[21%] [--d:250ms]">
                <Zoom src="/alley/wall-donkatsu.webp" alt="음식점 수제 등심 돈까스 포스터" width={732} height={963} />
              </div>
            </Stage>
          </div>
          {cap("매장 포스터")}
        </figure>
        <figure>
          <CardDeck cards={CARDS} />
          {cap("인스타그램 카드뉴스")}
        </figure>
        <figure className="relative mx-auto w-full max-w-[360px] md:max-w-none">
          <div className="pointer-events-none absolute inset-x-[16%] bottom-full z-10 hidden md:block">
            <PromoLedge className="-mb-[5%] block w-full" />
          </div>
          <div className="relative aspect-[9/16] overflow-hidden bg-black text-white">
            <ReelPlayer src="/alley/moru-strawberry.mp4" poster="/alley/moru-strawberry.webp" label="모루카페 딸기케이크 릴스, 딸기를 올리는 장면부터 단면까지" />
          </div>
          {cap("릴스", `${reelsFrom}부터`)}
        </figure>
      </div>
    </Scene>
  );
}
