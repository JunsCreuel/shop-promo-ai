import type { ReactNode } from "react";
import { CARE_REQUEST } from "@/lib/care/service";
import { Zoom } from "./Look";
import { Scene } from "./Scene";

/** 고객 메시지 셋 → 정리한 요청 한 건 → 완성 포스터 (가상 매장 밀담 베이커리) */
export function Request({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="process" className="scroll-mt-16 bg-subtle px-5 py-16 md:px-[5.6vw] md:py-[7vw]">
      <div className="md:grid md:grid-cols-[minmax(0,1fr)_34vw] md:items-center md:gap-x-[5vw]">
        <div className="min-w-0">
          <p className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-xs font-bold text-white">가상 매장 · {CARE_REQUEST.shop}</p>
          <h2 className={`mt-4 ${titleClass}`}>{title}</h2>
          <div className="mt-8 flex items-end gap-4 md:mt-[2.6vw] md:gap-[2vw]">
            <ul className="min-w-0 flex-1 space-y-2.5 pb-4 md:space-y-[0.8vw] md:pb-[2vw]" aria-label="고객이 보낸 메시지">
              {CARE_REQUEST.says.map((t, i) => (
                <li key={t} className="al-up ml-auto w-fit break-keep rounded-panel bg-white px-5 py-3 text-base md:px-[1.5vw] md:py-[0.9vw] md:text-[clamp(16px,1.35vw,24px)]" style={{ ["--d" as string]: `${i * 260}ms` }}>
                  {t}
                </li>
              ))}
            </ul>
            {/* eslint-disable-next-line @next/next/no-img-element -- 미리 만든 사진 */}
            <img src="/alley/smile-1000.webp" alt="" width={1000} height={1000} loading="lazy" className="block h-auto w-[30vw] shrink-0 mix-blend-multiply md:w-[15vw]" />
          </div>
          <div className="rounded-card bg-white px-5 py-6 md:p-[2vw]">
            <h3 className="font-display text-xl font-bold tracking-tight">정리한 요청</h3>
            <dl className="mt-4 space-y-3">
              {CARE_REQUEST.rows.map((r) => (
                <div key={r.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-3 border-t border-line-soft pt-3 lg:grid-cols-[7rem_minmax(0,1fr)]">
                  <dt className="text-sm text-muted">{r.label}</dt>
                  <dd className="break-keep text-base font-semibold leading-relaxed">{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <figure className="mx-auto mt-8 w-full max-w-[420px] px-3 md:mt-0 md:max-w-none md:self-center">
          <Zoom src="/alley/bagel-poster.webp" alt="밀담 베이커리 신메뉴 쪽파 크림치즈 베이글 4,800원 포스터" width={1024} height={1536} className="shadow-object" />
          <figcaption className="mt-5 text-center text-base font-semibold">완성 포스터</figcaption>
        </figure>
      </div>
    </Scene>
  );
}
