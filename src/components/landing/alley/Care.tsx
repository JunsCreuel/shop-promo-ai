import type { ReactNode } from "react";
import { CONSULT_LABEL, MANAGER } from "@/config/site";
import { CARE_CASES, CARE_FAQ, TRIAL_STEPS, TRIAL_TERMS } from "@/lib/care/service";
import { Arrow } from "./ConsultForm";
import { Fold } from "./Fold";

/**
 * 첫 화면 안내 구역 (DESIGN.md 8장): 무료 체험 · 사례 · 담당자 · 자주 묻는 질문.
 * 글은 lib/care/service.ts 에서만 읽는다. 제목은 page.tsx 가 넘긴다 (관리자가 그 자리에서 고침).
 */
/** 안내 구역 제목 (이야기 장면 제목보다 한 단계 작게) */
export const GUIDE_TITLE = "font-display text-guide font-extrabold tracking-[-0.05em]";
const TITLE = GUIDE_TITLE;
const WRAP = "px-5 py-16 md:px-[5.6vw] md:py-[7vw]";
const CARD = "rounded-card border border-line-soft bg-white";

/** 체험 대상과 시작 방식은 제목 아래, 비용 조건은 신청 직전에 안내한다. */
export function Trial({ title }: { title: ReactNode }) {
  return (
    <section id="trial" className={`scroll-mt-16 bg-white ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <p className="mt-4 max-w-3xl break-keep text-base leading-relaxed text-body sm:text-lg">
        {TRIAL_TERMS.recruitment} <span className="block">{TRIAL_TERMS.start}</span>
      </p>
      <ol className="mt-6 grid gap-1 sm:grid-cols-2 lg:grid-cols-4 lg:gap-[3vw]">
        {TRIAL_STEPS.map((s, i) => (
          <li key={s.name} className="grid grid-cols-[2.5rem_1fr] py-3 md:block md:py-[1.2vw]">
            <span aria-hidden className="font-display text-lg font-extrabold tabular-nums md:text-xl">
              {i + 1}
            </span>
            <div className="md:mt-2">
              <h3 className="text-lg font-bold">{s.name}</h3>
              <p className="mt-1 break-keep text-base text-body">{s.what}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 space-y-2 border-t border-line pt-5 text-base leading-relaxed text-body">
        <p className="break-keep"><strong className="font-semibold text-ink">인쇄비와 배송비</strong>는 {TRIAL_TERMS.print}</p>
        <p className="break-keep"><strong className="font-semibold text-ink">정식 요금</strong>은 {TRIAL_TERMS.price}</p>
      </div>
      <a href="#consult" className="press mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-brand-500 px-6 text-base font-bold text-ink hover:bg-brand-400">
        {CONSULT_LABEL}
        <Arrow />
      </a>
    </section>
  );
}

/** 실제 사례: 실제 가게 자료가 있을 때만 (없으면 아무것도 그리지 않는다) */
export function Cases({ title }: { title: ReactNode }) {
  if (!CARE_CASES.length) return null;
  return (
    <section className={`bg-white ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <ul className="mt-8 grid gap-3 md:mt-[3.4vw] md:grid-cols-2 md:gap-[1.4vw]">
        {CARE_CASES.map((c) => (
          <li key={c.shop} className={`${CARD} p-6 md:p-[2.2vw]`}>
            <h3 className="text-lg font-bold">
              {c.shop} <span className="text-sm font-normal text-muted">{c.industry}</span>
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                ["전", c.before],
                ["후", c.after],
              ].map(([label, src]) => (
                <figure key={label}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 가게에서 받은 화면 그림 */}
                  <img src={src} alt={`${c.shop} 계정 ${label}`} loading="lazy" className="block h-auto w-full rounded-print border border-line-soft" />
                  <figcaption className="mt-1 text-sm font-semibold text-muted">{label}</figcaption>
                </figure>
              ))}
            </div>
            <ul className="mt-4 border-t border-line-soft text-base font-semibold">
              {c.numbers.map((n) => (
                <li key={n} className="border-b border-line-soft py-2 last:border-b-0">
                  {n}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 담당자: 이름을 채웠을 때만 (config/site.ts MANAGER) */
export function ManagerCard({ title }: { title: ReactNode }) {
  if (!MANAGER.name) return null;
  return (
    <section className={`bg-white pt-0 ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <div className="mt-8 flex items-center gap-5 md:mt-[3.4vw]">
        {MANAGER.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- 담당자가 준 사진
          <img src={MANAGER.photo} alt={`담당자 ${MANAGER.name}`} width={160} height={160} loading="lazy" className="h-24 w-24 shrink-0 rounded-full object-cover md:h-40 md:w-40" />
        )}
        <div>
          <p className="text-xl font-bold">
            {MANAGER.name} {MANAGER.role && <span className="text-base font-normal text-muted">{MANAGER.role}</span>}
          </p>
          {MANAGER.area && <p className="mt-1 break-keep text-base text-body">맡는 지역: {MANAGER.area}</p>}
        </div>
      </div>
    </section>
  );
}

/** 자주 묻는 질문: 누르면 답이 펼쳐진다 (키보드 Enter · Space) */
export function Faq({ title }: { title: ReactNode }) {
  return (
    <section id="faq" className={`scroll-mt-16 bg-subtle ${WRAP} md:flex md:gap-[6vw]`}>
      <h2 className={"font-display text-[24px] leading-tight font-extrabold tracking-[-0.05em] md:w-[26vw] md:shrink-0 md:text-[28px]"}>{title}</h2>
      <div className="mt-8 border-t-2 border-ink md:mt-0 md:flex-1">
        {CARE_FAQ.map((f) => (
          <Fold key={f.slug} label={f.q}>
            <p className="break-keep pb-5 pr-10 text-sm text-body">{f.a}</p>
          </Fold>
        ))}
      </div>
    </section>
  );
}
