import type { ReactNode } from "react";
import { CARE_REVISION } from "@/lib/care/service";
import { Versions } from "./Look";
import { Scene } from "./Scene";

/** 고객 메시지 셋 → 디자이너가 받는 수정 지시 한 건 → 고친 시안 (가상 매장 밀담 베이커리) */
export function Revision({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="process" className="scroll-mt-16 bg-subtle px-5 py-16 md:px-[5.6vw] md:py-[7vw]">
      <div className="md:grid md:grid-cols-[1fr_31vw] md:gap-x-[6vw]">
        <div className="min-w-0">
          <p className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-xs font-bold text-white">가상 매장 · {CARE_REVISION.shop}</p>
          <h2 className={`mt-4 ${titleClass}`}>{title}</h2>
          <div className="mt-8 flex items-end gap-4 md:mt-[2.6vw] md:gap-[2vw]">
            <ul className="min-w-0 flex-1 space-y-2.5 pb-4 md:space-y-[0.8vw] md:pb-[2vw]" aria-label="고객이 보낸 메시지">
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
        <div className="mx-auto mt-10 w-full max-w-[420px] md:mt-0 md:max-w-none md:self-center">
          <Versions
            items={[
              { name: "제품 원본", src: "/alley/bagel-original.webp", alt: "쪽파 크림치즈 베이글 제품 사진", width: 1536, height: 1024 },
              { name: "첫 시안", src: "/alley/bagel-draft.webp", alt: "쪽파 크림치즈 베이글 포스터 첫 시안", width: 1024, height: 1536 },
              { name: "수정본", src: "/alley/bagel-final.webp", alt: "한글 메뉴명을 키운 쪽파 크림치즈 베이글 포스터", width: 1024, height: 1536 },
            ]}
            first={1}
          />
        </div>
      </div>
    </Scene>
  );
}
