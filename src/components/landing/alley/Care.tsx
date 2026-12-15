import type { ReactNode } from "react";
import { MANAGER } from "@/config/site";
import { CARE_FIRST_MONTH, CARE_OPTIONS, CARE_PACKAGES, fmtMan } from "@/lib/credits/plans";
import { CARE_CASES, CARE_COMPARE, CARE_COMPARE_NOTE, CARE_COMPARE_ROWS, CARE_FAQ, CARE_OWNER_TIME, CARE_RHYTHM, CARE_TERMS } from "@/lib/care/service";

/**
 * 첫 화면 안내 구역 (DESIGN.md 8장): 해 드리는 일과 가격 · 사례 · 비교 · 한 달 리듬 · 계약 조건 · 담당자 · 자주 묻는 질문.
 * 글과 숫자는 lib/credits/plans.ts CARE_PACKAGES · lib/care/service.ts 에서만 읽는다. 제목은 page.tsx 가 넘긴다 (관리자가 그 자리에서 고침).
 */
const TITLE = "font-display text-scene font-black tracking-[-0.05em]";
const WRAP = "px-5 py-16 md:px-[5.6vw] md:py-[7vw]";
const CARD = "rounded-card border border-line-soft bg-white";

/** ③ 해 드리는 일과 가격: 패키지 세 칸 + 처음 시작할 때 · 추가 옵션 */
export function Plans({ title }: { title: ReactNode }) {
  return (
    <section id="plans" className={`scroll-mt-16 bg-white ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <ul className="mt-8 grid gap-3 md:mt-[3.4vw] md:grid-cols-3 md:gap-[1.4vw]">
        {CARE_PACKAGES.map((p) => (
          <li key={p.id} className={`${CARD} p-6 md:p-[2.2vw]`}>
            <h3 className="text-lg font-bold">{p.name}</h3>
            <p className="mt-1 font-display text-2xl font-black tracking-[-0.04em] lg:text-3xl">월 {fmtMan(p.price)}</p>
            <ul className="mt-5 border-t border-line-soft text-base font-semibold lg:text-lg">
              {p.base && <li className="border-b border-line-soft py-3 text-muted">{p.base}</li>}
              {p.items.map((x) => (
                <li key={x} className="break-keep border-b border-line-soft py-3 last:border-b-0 last:pb-0">
                  {x}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <dl className="mt-8 grid gap-6 text-base md:mt-[2.6vw] md:grid-cols-2 md:gap-[1.4vw] lg:text-lg">
        <div>
          <dt className="font-bold">처음이라면</dt>
          <dd className="mt-1 break-keep text-body">
            첫 달 라이트 {fmtMan(CARE_FIRST_MONTH)}, 또는 계약 전에 우리 가게 포스터 시안 1장을 무료로 보여 드려요.
          </dd>
        </div>
        <div>
          <dt className="font-bold">추가 옵션</dt>
          <dd className="mt-1 break-keep text-body">{CARE_OPTIONS.join(" · ")}</dd>
        </div>
      </dl>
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

/** ⑤ 비교: 직접 하기 · 도구 쓰기 · 대행사 · PROMO 를 비용 · 사장님 시간 · 책임으로. PC 는 네 칸의 줄이 서로 맞는다 */
export function Compare({ title }: { title: ReactNode }) {
  return (
    <section className={`bg-[#eeedeb] ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <ul className="mt-8 grid gap-3 md:mt-[3.4vw] md:grid-cols-4 md:grid-rows-[repeat(4,auto)] md:gap-x-[1.2vw] md:gap-y-0">
        {CARE_COMPARE.map((c) => (
          <li key={c.name} className={`rounded-card p-5 md:row-span-4 md:grid md:grid-rows-subgrid md:p-[1.6vw] ${c.us ? "bg-ink text-white" : "border border-line-soft bg-white"}`}>
            <h3 className="text-lg font-bold md:pb-[1vw] lg:text-xl">{c.name}</h3>
            <dl className="md:contents">
              {CARE_COMPARE_ROWS.map((row, i) => (
                <div key={row} className={`mt-3 border-t pt-3 md:mt-0 md:py-[1vw] ${c.us ? "border-white/25" : "border-line-soft"}`}>
                  <dt className={`text-sm ${c.us ? "text-white/70" : "text-muted"}`}>{row}</dt>
                  <dd className="mt-0.5 break-keep text-base font-semibold">{c.cells[i]}</dd>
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

/** ⑥ 한 달 리듬: 달력 장면 바로 아래 같은 초록 바탕에 다섯 줄 + 사장님이 쓰는 시간 */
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
      <p className="mt-6 break-keep text-base font-bold md:mt-[2vw] lg:text-lg">{CARE_OWNER_TIME}</p>
    </section>
  );
}

/** ⑦ 계약 조건 여섯 가지 */
export function Terms({ title }: { title: ReactNode }) {
  return (
    <section id="terms" className={`scroll-mt-16 bg-white ${WRAP}`}>
      <h2 className={TITLE}>{title}</h2>
      <ol className="mt-8 grid gap-3 md:mt-[3.4vw] md:grid-cols-3 md:gap-[1.4vw]">
        {CARE_TERMS.map((t, i) => (
          <li key={t.title} className={`${CARD} p-5 md:p-[1.8vw]`}>
            <h3 className="text-lg font-bold lg:text-xl">
              <span className="mr-2 tabular-nums text-muted">{i + 1}</span>
              {t.title}
            </h3>
            <p className="mt-2 break-keep text-base text-body">{t.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** ⑧ 담당자: 이름을 채웠을 때만 (config/site.ts MANAGER) */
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

/** ⑨ 자주 묻는 질문: 질문과 답을 펼친 채로 */
export function Faq({ title }: { title: ReactNode }) {
  return (
    <section id="faq" className={`scroll-mt-16 bg-subtle ${WRAP} md:flex md:gap-[6vw]`}>
      <h2 className={`${TITLE} md:w-[26vw] md:shrink-0`}>{title}</h2>
      <dl className="mt-8 border-t-2 border-ink md:mt-0 md:flex-1">
        {CARE_FAQ.map((f) => (
          <div key={f.slug} className="border-b border-line py-5 md:py-[1.6vw]">
            <dt className="break-keep text-lg font-bold">{f.q}</dt>
            <dd className="mt-2 break-keep text-base text-body">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
