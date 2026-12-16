import type { ReactNode } from "react";
import { MANAGER } from "@/config/site";
import { CARE_ASK, CARE_OPTIONS, CARE_PACKAGES, fmtWon } from "@/lib/credits/plans";
import { CARE_CASES, CARE_COMPARE, CARE_COMPARE_NOTE, CARE_COMPARE_ROWS, CARE_FAQ, CARE_RHYTHM, CARE_START } from "@/lib/care/service";
import { Arrow } from "./ConsultForm";

/**
 * 첫 화면 안내 구역 (DESIGN.md 8장): 관리 서비스 요금 · 사례 · 비교 · 한 달 리듬 · 담당자 · 자주 묻는 질문.
 * 글과 숫자는 lib/credits/plans.ts CARE_PACKAGES · lib/care/service.ts 에서만 읽는다. 제목은 page.tsx 가 넘긴다 (관리자가 그 자리에서 고침).
 */
/** 안내 구역 제목 (이야기 장면 제목보다 한 단계 작게) */
export const GUIDE_TITLE = "font-display text-guide font-extrabold tracking-[-0.05em]";
const TITLE = GUIDE_TITLE;
const WRAP = "px-5 py-16 md:px-[5.6vw] md:py-[7vw]";
const CARD = "rounded-card border border-line-soft bg-white";

/** 항목 줄에서 건수(8건 · 2장 · 4편 · 1회)만 굵게 */
function Counted({ text }: { text: string }) {
  return (
    <>
      {text.split(/((?:월 )?\d+(?:건|장|편|회))/).map((part, i) =>
        i % 2 ? (
          <b key={i} className="font-semibold">
            {part}
          </b>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** 이름표 + 값 표 (처음 시작할 때 · 추가 옵션) */
function Rows({ rows, className }: { rows: readonly { label: string; value: string }[]; className: string }) {
  return (
    <dl className={className}>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-x-4 border-b border-line py-4 md:grid-cols-[10rem_1fr] md:py-[1.2vw]">
          <dt className="text-sm font-semibold">{r.label}</dt>
          <dd className="break-keep text-base">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** ③ 관리 서비스 요금: 패키지 세 칸 + 처음 시작할 때 · 추가 옵션. 값이 없는 패키지는 가격 자리에 신청서로 가는 "상담 문의" */
export function Plans({ title }: { title: ReactNode }) {
  return (
    <section id="plans" className={`scroll-mt-16 bg-white ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <ul className="mt-8 grid gap-3 md:mt-[3.4vw] md:grid-cols-3 md:gap-[1.4vw]">
        {CARE_PACKAGES.map((p) => (
          <li key={p.id} className={`${CARD} p-6 md:p-[2.2vw]`}>
            <h3 className="text-base font-bold">{p.name}</h3>
            {p.price ? (
              <>
                <p className="mt-2 text-base tabular-nums text-muted">
                  {p.list && (
                    <>
                      <span className="sr-only">정가 </span>
                      <s>{fmtWon(p.list)}원</s>
                    </>
                  )}
                </p>
                <p className="flex flex-wrap items-baseline gap-x-1.5 font-display tabular-nums">
                  <span className="text-xl font-extrabold tracking-[-0.04em] lg:text-2xl">{fmtWon(p.price)}원</span>
                  <span className="text-base">/ 월</span>
                </p>
              </>
            ) : (
              <>
                <p aria-hidden className="mt-2 hidden text-base md:block">
                  &nbsp;
                </p>
                <p className="mt-2 font-display md:mt-0">
                  <a href="#consult" className="press inline-flex items-center gap-2 text-xl font-extrabold tracking-[-0.04em] lg:text-2xl">
                    {CARE_ASK}
                    <Arrow />
                  </a>
                </p>
              </>
            )}
            <ul className="mt-5 border-t border-line-soft text-base">
              {p.base && <li className="border-b border-line-soft py-3 text-muted">{p.base}</li>}
              {p.items.map((x) => (
                <li key={x} className="break-keep border-b border-line-soft py-3 last:border-b-0 last:pb-0">
                  <Counted text={x} />
                </li>
              ))}
            </ul>
            {p.note && <p className="mt-3 break-keep text-sm text-muted">{p.note}</p>}
          </li>
        ))}
      </ul>
      <Rows rows={[...CARE_START, { label: "추가 옵션", value: CARE_OPTIONS.join(" · ") }]} className="mt-8 border-t border-line md:mt-[2.6vw]" />
    </section>
  );
}

/** ④ 실제 사례: 실제 가게 자료가 있을 때만 (없으면 아무것도 그리지 않는다) */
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

/** ⑤ 비교: 직접 하기 · 도구 쓰기 · 대행사 · PROMO 를 월 비용 · 사장님이 하는 일 · 틀린 곳 확인으로. PC 는 네 칸의 줄이 서로 맞는다 */
export function Compare({ title }: { title: ReactNode }) {
  return (
    <section className={`bg-[#eeedeb] ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <ul className="mt-8 grid gap-3 md:mt-[3.4vw] md:grid-cols-4 md:grid-rows-[repeat(4,auto)] md:gap-x-[1.2vw] md:gap-y-0">
        {CARE_COMPARE.map((c) => (
          <li key={c.name} className={`rounded-card p-5 md:row-span-4 md:grid md:grid-rows-subgrid md:p-[1.6vw] ${c.us ? "bg-ink text-white" : "border border-line-soft bg-white"}`}>
            <h3 className="text-lg font-bold md:pb-[1vw]">{c.name}</h3>
            <dl className="md:contents">
              {CARE_COMPARE_ROWS.map((row, i) => (
                <div key={row} className={`mt-3 border-t pt-3 md:mt-0 md:py-[1vw] ${c.us ? "border-white/25" : "border-line-soft"}`}>
                  <dt className={`text-sm ${c.us ? "text-white/70" : "text-muted"}`}>{row}</dt>
                  <dd className={`mt-0.5 break-keep text-base ${c.us ? "font-semibold" : ""}`}>{c.cells[i]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-4 break-keep text-sm text-muted">{CARE_COMPARE_NOTE}</p>
    </section>
  );
}

/** ⑥ 한 달 리듬: 달력 장면 바로 아래 같은 초록 바탕에 다섯 줄 */
export function Rhythm() {
  return (
    <section className="bg-[#17483a] px-5 pb-16 text-white md:px-[5.6vw] md:pb-[6vw]">
      <h3 className="sr-only">한 달 진행 순서</h3>
      <ol className="border-t border-white/30 md:grid md:grid-cols-5 md:gap-[1.4vw] md:border-t-0">
        {CARE_RHYTHM.map((s) => (
          <li key={s.when} className="border-b border-white/30 py-4 md:border-b-0 md:border-t-2 md:border-white md:py-[1.2vw]">
            <p className="text-lg font-bold">
              {s.when}
              {s.from && <span className="ml-2 align-middle text-xs font-semibold text-white/75">{s.from}부터</span>}
            </p>
            <p className="mt-1 break-keep text-base text-white/85">{s.what}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** ⑦ 담당자: 이름을 채웠을 때만 (config/site.ts MANAGER) */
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
          {MANAGER.area && <p className="mt-1 break-keep text-base text-body">방문 촬영 지역: {MANAGER.area}</p>}
        </div>
      </div>
    </section>
  );
}

/** ⑧ 자주 묻는 질문: 질문과 답을 펼친 채로 */
export function Faq({ title }: { title: ReactNode }) {
  return (
    <section id="faq" className={`scroll-mt-16 bg-subtle ${WRAP} md:flex md:gap-[6vw]`}>
      <h2 className={`${TITLE} md:w-[26vw] md:shrink-0`}>{title}</h2>
      <dl className="mt-8 border-t-2 border-ink md:mt-0 md:flex-1">
        {CARE_FAQ.map((f) => (
          <div key={f.slug} className="border-b border-line py-5 md:py-[1.6vw]">
            <dt className="break-keep text-base font-bold md:text-lg">{f.q}</dt>
            <dd className="mt-2 break-keep text-base text-body">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
