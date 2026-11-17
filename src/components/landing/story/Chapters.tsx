"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Editable as E } from "@/components/content/SiteText";
import { setHeroText } from "@/components/auto-banner/promptStore";
import { Reveal } from "@/components/landing/Reveal";
import { PrintObject } from "./PrintObject";
import { Tilt } from "./Tilt";
import { OUT, PRINT_SIZES, SAMPLES } from "./outputs";
import { clamp, onScrollFrame, useInView, useMediaQuery, useMounted, useReducedMotion } from "./motion";

/**
 * 새 첫 화면 챕터 (2026-11-17, Trek 의 "한 결과물이 끝까지 따라감"을 밝게):
 * 같은 가게(라온 에스테틱)가 01 적기 → 02 시안 고르기 → 03 고치고 실제 크기로 이어진다.
 * 01 = 페이지 안 체험: 예시 문장을 고르면 오른쪽 결과물이 떨어지듯 바뀌고, "이 문장으로 시작하기"는 그 문장을 들고 주문서로 간다.
 * 02 = 고정 장면 (PC): 화면에 붙은 채 스크롤한 만큼 시안이 한 장씩 놓이고 마지막에 하나가 골라진다.
 *      휴대폰은 화면에 들어오면 같은 순서로 저절로 재생. 움직임 줄이기 설정이면 다 놓이고 골라진 마지막 장면.
 * 01·03 의 결과물은 마우스 쪽으로 기울고 반짝임이 미끄러진다 (Tilt).
 */

function Chapter({ id, no, label, title, desc, compact = false, children }: { id?: string; no: string; label: ReactNode; title: ReactNode; desc: ReactNode; compact?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`mx-auto max-w-[1120px] scroll-mt-24 px-5 ${compact ? "py-8 md:py-12" : "py-16 md:py-24"}`}>
      <Reveal className="mx-auto max-w-[720px] text-center">
        <p className="text-sm font-medium text-brand-700">
          <span className="tabular-nums">{no}</span> · {label}
        </p>
        <h2 className="mt-3 font-display text-2xl font-bold leading-snug md:text-3xl">{title}</h2>
        <p className="mt-4 text-base text-muted">{desc}</p>
      </Reveal>
      <div className="mt-12 rounded-panel bg-subtle p-6 md:p-12">{children}</div>
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-3 text-sm font-bold text-ink">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-xs text-brand-700 tabular-nums">{n}</span>
        {title}
      </p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

const SIZE_TILES = ["X배너", "포스터", "현수막", "SNS"] as const;

function WriteChapter() {
  const router = useRouter();
  const [pick, setPick] = useState(0);
  const s = SAMPLES[pick];
  function start() {
    setHeroText(s.text);
    router.push("/create");
  }
  return (
    <Chapter id="how" no="01" label={<E k="home2.ch1.label" def="적기" />} title={<E k="home2.ch1.title" def="한 줄이면 시작돼요" />} desc={<E k="home2.ch1.desc" def="가게 이름과 이번 행사만 적으면 돼요. 메뉴판 사진을 올리면 가격도 읽어 와요." />}>
      <div className="grid items-center gap-12 md:grid-cols-12">
        <div className="space-y-8 md:col-span-7">
          <Step n={1} title="알릴 내용">
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((x, i) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={i === pick}
                  onClick={() => setPick(i)}
                  className={`press inline-flex h-11 items-center rounded-full border px-4 text-sm ${i === pick ? "border-ink bg-white font-medium text-ink" : "border-line bg-white text-muted hover:text-ink"}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <p key={s.id} className="type-in mt-3 rounded-btn border border-line bg-white p-4 text-base text-ink">
              {s.text}
            </p>
          </Step>
          <Step n={2} title="만들 것">
            <ul className="grid grid-cols-4 gap-2">
              {SIZE_TILES.map((t) => (
                <li
                  key={t}
                  className={`flex h-12 items-center justify-center rounded-btn border text-sm transition-colors duration-200 ${t === s.size ? "border-2 border-brand-500 bg-white font-medium text-ink" : "border-line bg-white text-muted"}`}
                >
                  {t}
                </li>
              ))}
            </ul>
          </Step>
          <Step n={3} title="시안 받기">
            <button type="button" onClick={start} className="press inline-flex h-12 items-center gap-2 rounded-btn bg-brand-700 px-6 text-base font-medium text-white hover:bg-brand-800 active:bg-brand-900">
              이 문장으로 시작하기
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 10h12M11 5l5 5-5 5" />
              </svg>
            </button>
          </Step>
        </div>
        <div className="flex justify-center md:col-span-5">
          <figure className="text-center">
            <Tilt>
              {/* 고른 예시가 바뀌면 위에서 떨어지듯 새로 놓인다 */}
              <div key={s.id} className="print-drop">
                <PrintObject out={s.out} className={s.size === "X배너" ? "mx-auto w-[150px] md:w-[180px]" : "mx-auto w-[240px] md:w-[300px]"} style={{ transform: "rotate(-2deg)" }} />
              </div>
            </Tilt>
            <figcaption className="mt-6 text-sm text-muted">
              {s.size} · {s.spec}
            </figcaption>
          </figure>
        </div>
      </div>
    </Chapter>
  );
}

const DRAFTS = [OUT.clean, OUT.pop, OUT.premium, OUT.sport];
/** 장면 단계: 0~4 = 놓인 시안 수, 5 = 하나가 골라짐. 스크롤 진행(0~1)에서 단계로 */
const STAGE_AT = [0.08, 0.22, 0.36, 0.5, 0.68];
const stageOf = (p: number) => STAGE_AT.filter((t) => p >= t).length;

function PickChapter() {
  const wrap = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(wrap, "0px 0px -20% 0px");
  const mounted = useMounted();
  const wide = useMediaQuery("(min-width: 768px)");
  // 서버·첫 그림·움직임 줄이기 = 마지막 장면(다 놓이고 골라짐) / PC = 고정 장면 / 휴대폰 = 화면에 들어오면 저절로
  const mode: "still" | "pin" | "play" = !mounted || reduced ? "still" : wide ? "pin" : "play";
  const [pinStage, setPinStage] = useState(0);
  const [playStage, setPlayStage] = useState(0);

  useEffect(() => {
    if (mode !== "pin") return;
    return onScrollFrame(() => {
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      setPinStage(stageOf(span > 0 ? clamp(-r.top / span) : 1));
    });
  }, [mode]);

  // 휴대폰: 처음 화면에 들어오면 한 장씩 저절로 (한 번만)
  useEffect(() => {
    if (mode !== "play" || !inView) return;
    const id = window.setInterval(() => {
      setPlayStage((n) => {
        if (n >= 4) window.clearInterval(id);
        return Math.min(5, n + 1);
      });
    }, 380);
    return () => window.clearInterval(id);
  }, [mode, inView]);

  const stage = mode === "still" ? 5 : mode === "pin" ? pinStage : playStage;
  const picked = stage >= 5;
  const body = (
    <Chapter
      compact={mode === "pin"}
      no="02"
      label={<E k="home2.ch2.label" def="고르기" />}
      title={<E k="home2.ch2.title" def="시안 4장 중에 고르면 돼요" />}
      desc={<E k="home2.ch2.desc" def="한 번에 서로 다른 시안 4장이 나와요. 마음에 드는 하나를 누르면 마무리까지 해요." />}
    >
      <ul className="grid grid-cols-2 gap-6 md:grid-cols-4 md:gap-8">
        {DRAFTS.map((d, i) => {
          const shown = stage > i;
          return (
            <li
              key={d.src}
              className="relative transition-[opacity,transform] duration-500 ease-out"
              style={{ opacity: shown ? (picked && i > 0 ? 0.6 : 1) : 0, transform: shown ? "none" : `translateY(48px) rotate(${i % 2 ? 4 : -4}deg) scale(0.96)` }}
            >
              {i === 0 && (
                <span
                  className="absolute -top-4 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand-700 px-3 py-1 text-xs font-medium text-white transition-opacity duration-300"
                  style={{ opacity: picked ? 1 : 0 }}
                >
                  고른 시안
                </span>
              )}
              <PrintObject out={d} className={`transition-shadow duration-300 ${i === 0 && picked ? "ring-2 ring-brand-500 ring-offset-4 ring-offset-subtle" : ""}`} />
              <p className="mt-4 text-center text-sm text-muted tabular-nums">시안 {i + 1}</p>
            </li>
          );
        })}
      </ul>
    </Chapter>
  );
  // PC: 장면을 화면에 붙여 두고 스크롤한 만큼 진행 (Trek 의 "고정 후 스크롤로 재생")
  return (
    <div ref={wrap} className={mode === "pin" ? "h-[230vh]" : ""}>
      <div className={mode === "pin" ? "sticky top-20" : ""}>{body}</div>
    </div>
  );
}

function FinishChapter() {
  return (
    <Chapter no="03" label={<E k="home2.ch3.label" def="고치고 뽑기" />} title={<E k="home2.ch3.title" def="말로 고치고, 실제 크기로" />} desc={<E k="home2.ch3.desc" def="“가격을 더 크게”처럼 적으면 고친 새 버전이 나와요. 글자는 눌러서 바로 고쳐도 돼요." />}>
      <div className="grid items-center gap-12 md:grid-cols-2">
        <div className="relative mx-auto w-[240px] md:w-[300px]">
          <Tilt>
            <PrintObject out={OUT.clean} style={{ transform: "rotate(2deg)" }} />
          </Tilt>
          <Reveal delay={150} className="absolute -bottom-6 -left-6 md:-left-16">
            <p className="max-w-[220px] rounded-card bg-white px-4 py-3 text-sm text-ink shadow-float">
              <span className="block text-xs text-muted">말로 고치기</span>
              가격을 더 크게, 색은 그대로
            </p>
          </Reveal>
        </div>
        <div>
          <p className="text-sm font-bold text-ink">실제로 뽑는 크기 그대로</p>
          <ul className="mt-4 border-t border-line">
            {PRINT_SIZES.map((p, i) => (
              <li key={p.name}>
                <Reveal delay={i * 50} className="flex items-center justify-between gap-4 border-b border-line py-4 text-base">
                  <span className="text-ink">{p.name}</span>
                  <span className="text-muted tabular-nums">{p.spec}</span>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Chapter>
  );
}

export function Chapters() {
  return (
    <>
      <WriteChapter />
      <PickChapter />
      <FinishChapter />
    </>
  );
}
