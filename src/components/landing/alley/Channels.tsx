import type { ReactNode } from "react";
import { CardDeck, Zoom } from "./Look";
import { Scene } from "./Scene";

const CARDS = [
  { src: "/alley/moru-feed-1.webp", alt: "카드뉴스 첫 장: 딸기철만 기다렸다! 딸기케이크 맛집.zip" },
  { src: "/alley/moru-feed-2.webp", alt: "카드뉴스 둘째 장: 01. 모루카페, 시트보다 딸기가 더 두꺼워!" },
] as const;

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="min-w-0">
      {children}
      <figcaption className="mt-3 break-keep text-base font-semibold">{label}</figcaption>
    </figure>
  );
}

export function Showcase({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="work" className="scroll-mt-16 bg-white px-5 py-16 md:px-[5.6vw] md:py-[6vw]">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
        <h2 className={titleClass}>{title}</h2>
        <p className="text-sm text-body">가상 브랜드를 위한 디자인</p>
      </div>
      <div className="mt-8 grid items-start gap-8 md:grid-cols-[2.22fr_1fr] md:gap-[2vw]">
        <Sample label="렌토 · 컬렉션 배너">
          <Zoom src="/alley/lento.webp" alt="렌토 소프트 커브 백 컬렉션 웹 배너" width={1672} height={941} />
        </Sample>
        <Sample label="폼랩 · 신제품 공개 행사">
          <Zoom src="/alley/forum.webp" alt="폼랩 신제품 공개 행사 초청장" width={1122} height={1402} />
        </Sample>
      </div>
      <div className="mt-8 grid items-start gap-8 sm:grid-cols-2 md:mt-[3vw] md:gap-[2vw] lg:grid-cols-[1fr_1fr_1fr_0.703fr]">
        <Sample label="담 · 점심 메뉴 포스터">
          <Zoom src="/alley/dam.webp" alt="담 점심 한정 등심 돈카츠 포스터" width={1122} height={1402} />
        </Sample>
        <Sample label="결 에스테틱 · 수분 진정 케어">
          <Zoom src="/alley/gyeol.webp" alt="결 에스테틱 수분 진정 케어 포스터" width={1122} height={1402} />
        </Sample>
        <Sample label="모루카페 · 카드뉴스">
          <CardDeck cards={CARDS} />
        </Sample>
        <Sample label="모루카페 · 릴스 표지">
          <div className="mx-auto max-w-[300px] sm:max-lg:w-[70.3%]">
            <Zoom src="/alley/moru-cover.webp" alt="모루카페 딸기케이크 릴스 표지" width={941} height={1672} />
          </div>
        </Sample>
      </div>
    </Scene>
  );
}
