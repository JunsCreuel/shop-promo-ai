import type { ReactNode } from "react";
import { PromoFace, PromoLedge } from "./Promo";
import { Scene } from "./Scene";

/**
 * 이야기 뒤 채널 장면 셋: 창에 걸린 포스터와 같은 소식을 블로그 글 · 인스타 카드뉴스 · 릴스로 (DESIGN.md 8장).
 * 지어낸 가게의 예시라 이름표에 "예시"를 붙인다. 예시 속 값은 포스터(public/alley/cake.webp)와 같은 값만 쓴다.
 * 자리는 em: 640 부터 1em = 화면 폭 1%, 휴대폰은 칸마다 조금 크게. 작은 글은 max() 로 읽히는 크기를 지킨다.
 */
const EX = { shop: "밀담 베이커리", menu: "딸기 생크림 1호", price: "32,000원", book: "12월 20일까지", pickup: "12월 23~25일" } as const;
const GREEN = "#17483a";
const RED = "#8a1424";
const SERIF = { fontFamily: "MaruBuri, serif" } as const;

type Head = { tag: ReactNode; title: ReactNode; titleClass: string };

/** 이름표(주황 점 + 무엇의 예시인지) + 장면 제목 */
function Heading({ tag, title, titleClass, className = "" }: Head & { className?: string }) {
  return (
    <div className={`relative z-10 px-5 sm:p-0 ${className}`}>
      <p className="flex items-center gap-2.5 text-base font-bold sm:gap-[0.9vw] sm:text-[clamp(16px,1.5vw,26px)]">
        <span aria-hidden className="h-3 w-3 shrink-0 rounded-full bg-brand-500 sm:h-[1.1vw] sm:w-[1.1vw]" />
        {tag}
      </p>
      <h2 className={`mt-3 sm:mt-[1.5vw] ${titleClass}`}>{title}</h2>
    </div>
  );
}

/** 캐릭터가 걸친 손 (PC: 얼굴은 결과물 뒤, 손만 결과물 가장자리 위) */
function Nub({ className }: { className: string }) {
  return <span aria-hidden className={`al-up absolute z-20 hidden rounded-full bg-brand-500 [--d:650ms] sm:block ${className}`} />;
}

/** 블로그 글 */
export function BlogScene(head: Head) {
  return (
    <Scene className="bg-[#eeedeb] pb-14 pt-14 sm:py-[3.6vw]" label="블로그 글 예시">
      <Heading {...head} className="sm:absolute sm:left-[5.6vw] sm:top-[6.4vw]" />
      <div className="relative z-20 -mb-[1.75vw] -mt-[9vw] ml-auto mr-7 w-[42vw] min-[30rem]:-mb-[7px] min-[30rem]:-mt-9 min-[30rem]:mr-[18vw] min-[30rem]:w-[170px] sm:hidden">
        <PromoLedge className="block w-full" />
      </div>
      <div className="al-pop absolute bottom-[3.4vw] left-[14vw] hidden w-[32vw] rotate-[12deg] sm:block">
        <PromoFace className="block w-full" />
      </div>
      <article className="al-up relative z-10 mx-5 bg-white min-[30rem]:mx-auto min-[30rem]:w-[400px] shadow-object [--d:150ms] sm:ml-auto sm:mr-[6vw] sm:w-[50.5vw]">
        <div className="px-5 pb-6 pt-5 sm:px-[3vw] sm:pb-[2.6vw] sm:pt-[2vw]">
          <header className="flex items-baseline justify-between border-b-2 pb-3 sm:pb-[1vw]" style={{ borderColor: GREEN, color: GREEN }}>
            <p className="text-xl font-bold sm:text-[2vw]" style={SERIF}>
              {EX.shop}
            </p>
            <p className="text-xs font-semibold sm:text-[max(13px,1.05vw)]">블로그</p>
          </header>
          <p className="mt-4 text-xs font-bold sm:mt-[1.6vw] sm:text-[max(13px,1.05vw)]" style={{ color: RED }}>
            새 소식
          </p>
          <h3 className="mt-1 break-keep font-display text-[22px] font-extrabold leading-snug tracking-[-0.04em] sm:text-[2.5vw]">
            크리스마스 케이크 예약
          </h3>
          <p className="mt-2 flex items-center gap-2 text-xs sm:mt-[0.8vw] sm:gap-[0.7vw] sm:text-[max(12px,1.05vw)]">
            <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white sm:h-[2.2vw] sm:w-[2.2vw] sm:text-[1.05vw]" style={{ ...SERIF, background: GREEN }}>
              밀
            </span>
            <b className="font-semibold">{EX.shop}</b>
            <span className="text-muted tabular-nums">2026. 12. 16.</span>
          </p>
          <div className="mt-4 grid aspect-[2.1] grid-cols-[1.56fr_1fr] grid-rows-[minmax(0,1fr)] gap-1.5 sm:mt-[1.5vw] sm:aspect-[2.6] sm:gap-[0.5vw]">
            {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
            <img src="/alley/ch-cake-1200.webp" alt="딸기 생크림 케이크" width={1200} height={797} loading="lazy" className="block h-full w-full object-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
            <img src="/alley/ch-slice-900.webp" alt="딸기 생크림 케이크 한 조각" width={900} height={1129} loading="lazy" className="block h-full w-full object-cover object-[50%_58%]" />
          </div>
          <p className="mt-4 break-keep text-sm leading-relaxed sm:mt-[1.5vw] sm:text-[max(14px,1.2vw)]">
            윗면에는 통딸기를, 옆면에는 반으로 가른 딸기를 둘렀어요.
            <br />
            시트 사이에도 딸기를 한 줄 넣었어요.
          </p>
          <h4 className="mt-4 text-base font-bold sm:mt-[1.3vw] sm:text-[max(14px,1.5vw)]" style={{ color: GREEN }}>
            {EX.book} 예약
          </h4>
          <p className="mt-1 text-sm tabular-nums sm:mt-[0.4vw] sm:text-[max(13px,1.2vw)]">
            {EX.menu} · {EX.price}
          </p>
          <p className="mt-4 flex flex-wrap gap-x-4 border-t border-line pt-3 text-sm tabular-nums sm:mt-[1.3vw] sm:gap-x-[1.8vw] sm:pt-[1vw] sm:text-[max(13px,1.15vw)]">
            <b style={{ color: GREEN }}>픽업</b>
            <span>{EX.pickup}</span>
            <span className="border-l border-line pl-4 sm:pl-[1.8vw]">{EX.shop}</span>
          </p>
        </div>
      </article>
      <Nub className="bottom-[15.6vw] left-[41.8vw] h-[4.6vw] w-[4vw]" />
    </Scene>
  );
}

/** 인스타 카드뉴스 (넉 장 가운데 둘째 장이 앞) */
export function CardsScene(head: Head) {
  const card = "absolute aspect-[4/5] w-[30em] overflow-hidden shadow-object";
  return (
    <Scene className="bg-white pb-[16vw] pt-14 min-[30rem]:pb-16 sm:h-[51vw] sm:p-0" label="인스타 카드뉴스 예시">
      <Heading {...head} className="sm:absolute sm:left-[60vw] sm:top-[7vw]" />
      <div className="relative mx-auto mt-7 h-[45em] w-[46em] text-[2vw] min-[30rem]:text-[8.5px] sm:absolute sm:left-[6vw] sm:top-[3.4vw] sm:m-0 sm:text-[1vw]">
        {/* 첫 장 (표지) */}
        <div className={`al-paper left-[1.5em] top-[5em] -rotate-[9deg] ${card}`} style={{ background: RED }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
          <img src="/alley/ch-cake-1200.webp" alt="" width={1200} height={797} loading="lazy" className="absolute inset-x-0 bottom-0 block h-[62%] w-full object-cover object-[30%_50%]" />
          <p className="relative px-[0.85em] pt-[0.75em] text-[2.6em] font-bold leading-tight text-[#f8efdf]" style={SERIF}>
            크리스마스
            <br />
            케이크 예약
          </p>
        </div>
        {/* 셋째 장 */}
        <div className={`al-paper left-[15em] top-[1.6em] rotate-[9deg] [--d:120ms] sm:left-[17em] ${card}`} style={{ background: RED }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
          <img src="/alley/ch-cake-1200.webp" alt="" width={1200} height={797} loading="lazy" className="absolute inset-x-0 top-0 block h-[58%] w-full object-cover object-[78%_50%]" />
        </div>
        {/* 둘째 장 */}
        <article className={`al-up left-[8em] top-[2.6em] rotate-[3deg] bg-[#f8efdf] sm:left-[10em] sm:z-20 [--d:260ms] ${card}`} style={{ color: RED }}>
          <div className="flex items-baseline justify-between px-[2.2em] pt-[2em]">
            <p className="text-[max(10px,1.05em)] font-bold tracking-[0.12em]">{EX.shop}</p>
            <p className="text-[max(10px,1.05em)] font-semibold tabular-nums">2 / 4</p>
          </div>
          <h3 className="mt-[0.5em] px-[0.74em] text-[3em] font-bold leading-[1.22]" style={SERIF}>
            시트 사이에도
            <br />
            반 가른 딸기
          </h3>
          <p className="mt-[0.6em] px-[1.84em] text-[max(11px,1.2em)] tabular-nums sm:max-md:hidden">
            {EX.menu} · {EX.price}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
          <img src="/alley/ch-slice-900.webp" alt="딸기 생크림 케이크 한 조각의 단면" width={900} height={1129} loading="lazy" className="absolute inset-x-0 bottom-0 block h-[57%] w-full object-cover object-[50%_62%]" />
        </article>
        <div className="absolute left-[8em] top-[42em] w-[30em] text-center sm:left-[9em]">
          <p className="text-[max(12px,1.2em)] font-semibold tabular-nums tracking-[0.2em]">2 / 4</p>
        </div>
      </div>
      <div className="al-pop absolute -bottom-[7vw] -right-[9vw] z-20 w-[50vw] min-[30rem]:-bottom-8 min-[30rem]:right-[4vw] min-[30rem]:w-[210px] sm:bottom-[2.4vw] sm:left-[45vw] sm:right-auto sm:z-10 sm:w-[27vw] sm:rotate-[14deg]">
        <PromoFace className="block w-full" />
      </div>
      <Nub className="bottom-[14.4vw] left-[43.2vw] h-[4.4vw] w-[4.4vw] sm:z-30" />
    </Scene>
  );
}

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 릴스 */
export function ReelsScene(head: Head) {
  return (
    <Scene className="bg-ink pb-14 pt-14 text-white sm:h-[56vw] sm:p-0" label="릴스 예시">
      <Heading {...head} className="sm:absolute sm:left-[5.6vw] sm:top-[9vw]" />
      <div className="relative z-20 -mb-[1.75vw] -mt-[9vw] ml-auto mr-[16vw] w-[42vw] min-[30rem]:-mb-[6px] min-[30rem]:mr-[30vw] min-[30rem]:mt-4 min-[30rem]:w-[150px] sm:hidden">
        <PromoLedge className="block w-full" />
      </div>
      <div className="al-pop absolute bottom-[2.4vw] left-[27vw] hidden w-[36vw] sm:block">
        <PromoFace className="block w-full" />
      </div>
      <figure className="al-up relative z-10 mx-auto aspect-[9/16] w-[72vw] overflow-hidden bg-black text-[2.57vw] min-[30rem]:w-[270px] min-[30rem]:text-[9.6px] [--d:150ms] sm:absolute sm:right-[9.5vw] sm:top-[3.1vw] sm:m-0 sm:w-[28vw] sm:text-[1vw]">
        {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
        <img src="/alley/ch-reel-900.webp" alt="딸기 생크림 케이크에 딸기를 올리는 손" width={900} height={1600} loading="lazy" className="absolute inset-0 block h-full w-full object-cover" />
        <span aria-hidden className="absolute inset-x-0 top-0 h-[16%] bg-gradient-to-b from-black/45 to-transparent" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-black/70 to-transparent" />
        <p className="absolute left-[1.3em] top-[1.5em] flex items-center gap-[0.5em] text-[max(13px,1.25em)] font-bold">
          <svg viewBox="0 0 10 18" className="h-[0.95em] w-auto" aria-hidden {...ICON} strokeWidth={2}>
            <path d="M8.5 1.5L1.5 9l7 7.5" />
          </svg>
          릴스
        </p>
        {/* 영상 자막 */}
        <div className="absolute inset-x-0 bottom-[11em] text-center">
          <p className="whitespace-nowrap text-[max(15px,1.7em)] sm:max-lg:text-[13px] font-bold [text-shadow:0_1px_6px_rgb(0_0_0/0.55)]">크리스마스 케이크 예약 중</p>
        </div>
        <figcaption className="absolute inset-x-0 bottom-0 pb-[1.9em] pl-[1.4em] pr-[4.6em]">
          <p className="flex items-center gap-[0.7em] text-[max(12px,1.05em)] font-bold">
            <span aria-hidden className="grid h-[2.3em] w-[2.3em] place-items-center rounded-full border border-white/80 text-[0.95em]" style={{ ...SERIF, background: GREEN }}>
              밀
            </span>
            {EX.shop}
          </p>
          <p className="mt-[0.8em] break-keep text-[max(11px,0.95em)] sm:max-lg:hidden leading-relaxed tabular-nums">
            {EX.menu} · {EX.price}
            <br />
            예약 {EX.book} · 픽업 {EX.pickup}
          </p>
        </figcaption>
        {/* 화면 오른쪽 누르는 곳 (모양만) */}
        <div aria-hidden className="absolute bottom-[4.4em] right-[1.1em] flex flex-col items-center gap-[1.9em]">
          {["M12 20.5s-7.5-4.6-7.5-10A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.9c0 5.4-7.5 10-7.5 10z", "M20 11.6a8 8 0 0 1-11.7 7.1L4 20l1.3-4.1A8 8 0 1 1 20 11.6z", "M21 3.5L10.2 13.4M21 3.5l-6.6 17-4.2-7.1-7-3.6z", "M6.5 3.5h11v17l-5.5-4.4-5.5 4.4z"].map((d) => (
            <svg key={d} viewBox="0 0 24 24" className="h-[max(20px,1.9em)] w-[max(20px,1.9em)]" {...ICON}>
              <path d={d} />
            </svg>
          ))}
        </div>
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[max(2px,0.22em)] bg-white/30">
          <span className="al-reel block h-full w-full bg-white" />
        </span>
      </figure>
      <Nub className="bottom-[18vw] left-[60.6vw] h-[5.2vw] w-[4.6vw]" />
    </Scene>
  );
}
