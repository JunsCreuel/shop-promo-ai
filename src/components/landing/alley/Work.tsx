import type { ReactNode } from "react";
import { CARE_LOG, CARE_REPORT, CARE_REVISION, CARE_RHYTHM } from "@/lib/care/service";
import { Fold } from "./Fold";
import { Zoom } from "./Look";
import { Scene } from "./Scene";

/** 사장님 메시지 셋 → 디자이너가 받는 수정 지시 한 건 → 고친 시안 (가상 매장 밀담 베이커리) */
export function Revision({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="process" className="scroll-mt-16 bg-[#eeedeb] px-5 py-16 md:px-[5.6vw] md:py-[7vw]">
      <div className="md:grid lg:grid-cols-[1fr_44vw] lg:gap-x-[4vw]">
        <div className="min-w-0">
          <p className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-xs font-bold text-white">가상 매장 · {CARE_REVISION.shop}</p>
          <h2 className={`mt-4 ${titleClass}`}>{title}</h2>
          <div className="mt-8 flex items-end gap-4 md:mt-[2.6vw] md:gap-[2vw]">
            <ul className="min-w-0 flex-1 space-y-2.5 pb-4 md:space-y-[0.8vw] md:pb-[2vw]" aria-label="사장님이 보낸 메시지">
              {CARE_REVISION.says.map((t, i) => (
                <li key={t} className="al-up ml-auto w-fit break-keep rounded-panel bg-white px-5 py-3 text-base md:px-[1.5vw] md:py-[0.9vw] md:text-[clamp(16px,1.35vw,24px)]" style={{ ["--d" as string]: `${i * 260}ms` }}>
                  {t}
                </li>
              ))}
            </ul>
            {/* eslint-disable-next-line @next/next/no-img-element -- 미리 만든 사진 */}
            <img src="/alley/smile-1000.webp" alt="" width={1000} height={1000} loading="lazy" className="block h-auto w-[34vw] shrink-0 mix-blend-multiply md:w-[17vw]" />
          </div>
          <div className="bg-white p-5 shadow-object md:p-[2vw]">
            <h3 className="text-lg font-bold">디자이너가 받는 수정 지시</h3>
            <dl className="mt-3 border-t-2 border-ink">
              {CARE_REVISION.rows.map((r) => (
                <div key={r.label} className="grid grid-cols-[6rem_1fr] items-baseline gap-x-3 border-b border-line py-3 last:border-b-0 last:pb-0 lg:grid-cols-[8rem_1fr]">
                  <dt className="text-sm font-semibold">{r.label}</dt>
                  <dd className="break-keep text-base">{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="mx-auto mt-10 w-full max-w-[680px] lg:mt-0 lg:self-center">
          <div className="grid grid-cols-2 gap-5 md:gap-8">
            <figure>
              <figcaption className="mb-3 text-center font-bold">첫 시안</figcaption>
              <Zoom src="/alley/bagel-draft.webp" alt="영문 제목을 크게 쓴 베이글 포스터 첫 시안" width={1024} height={1536} className="shadow-object" />
            </figure>
            <figure>
              <figcaption className="mb-3 text-center font-bold">수정본</figcaption>
              <Zoom src="/alley/bagel-ko.webp" alt="한글 메뉴명을 위에 크게 배치한 베이글 포스터 수정본" width={1024} height={1536} className="shadow-object" />
            </figure>
          </div>
          <figure className="mt-8 flex items-center justify-center gap-5">
            <div className="w-24">
              <Zoom src="/alley/bagel-original.webp" alt="쪽파 크림치즈 베이글 제품 사진" width={1536} height={1024} />
            </div>
            <figcaption className="text-sm font-semibold">제품 원본</figcaption>
          </figure>
        </div>
      </div>
    </Scene>
  );
}

/** 게시 기록 · 월말 리포트 예시 (펼쳐 보기). 재지 않은 수치는 적지 않는다. 진행 순서와 같은 초록 바탕 */
export function Records() {
  const from = CARE_RHYTHM.find((r) => r.when === "월말")?.from;
  const sheet = "bg-white p-5 text-ink md:p-[2.2vw]";
  return (
    <section className="bg-leaf px-5 pb-16 text-white md:px-[5.6vw] md:pb-[6vw]">
      <Fold label="게시 기록과 월말 리포트 예시" className="border-t border-white/30">
        <div className="grid items-start gap-6 pb-8 md:grid-cols-[1.25fr_1fr] md:gap-[2.4vw]">
          <div className={sheet}>
            <h3 className="text-lg font-bold">1월 게시 기록</h3>
            <table className="mt-3 w-full text-left text-sm sm:text-base">
              <thead>
                <tr className="border-b-2 border-ink text-sm">
                  {["내용", "채널", "승인", "게시"].map((h) => (
                    <th key={h} scope="col" className="py-2 pr-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CARE_LOG.map((r) => (
                  <tr key={r.what} className="border-b border-line tabular-nums">
                    <td className="break-keep py-3 pr-2 font-semibold">{r.what}</td>
                    <td className="break-keep py-3 pr-2">{r.where}</td>
                    <td className="whitespace-nowrap py-3 pr-2">{r.ok}</td>
                    <td className="whitespace-nowrap py-3">{r.up}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={sheet}>
            <h3 className="text-lg font-bold">
              1월 리포트 {from && <span className="ml-1 align-middle text-sm font-normal text-muted">{from}부터</span>}
            </h3>
            <dl className="mt-3 border-t-2 border-ink">
              {CARE_REPORT.map((r) => (
                <div key={r.label} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-x-3 border-b border-line py-3">
                  <dt className="text-sm font-semibold">{r.label}</dt>
                  <dd className="break-keep text-base">{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Fold>
    </section>
  );
}
