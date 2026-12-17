import type { ReactNode } from "react";
import { CARE_REQUEST } from "@/lib/care/service";
import { Zoom } from "./Look";
import { Scene } from "./Scene";

/** 신메뉴 의뢰와 포스터 (가상 매장 밀담 베이커리) */
export function Request({ title, titleClass }: { title: ReactNode; titleClass: string }) {
  return (
    <Scene id="process" className="scroll-mt-16 bg-subtle px-5 py-16 md:px-[5.6vw] md:py-[7vw]">
      <div className="md:grid md:items-center md:grid-cols-[1fr_28vw] md:gap-x-[6vw]">
        <div className="min-w-0">
          <p className="text-sm font-medium text-body">{CARE_REQUEST.shop} · 가상 의뢰 예시</p>
          <h2 className={`mt-4 text-balance break-keep max-sm:text-[clamp(21px,6.5vw,28px)] ${titleClass}`}>{title}</h2>
          <div className="mt-8 flex items-end gap-4 md:mt-[2.6vw] md:gap-[2vw]">
            <ul className="min-w-0 flex-1 space-y-2.5 pb-4 md:space-y-[0.8vw] md:pb-[2vw]" aria-label="고객이 보낸 메시지">
              {CARE_REQUEST.says.map((t, i) => (
                <li key={t} className="al-up ml-auto w-fit break-keep rounded-panel bg-white px-5 py-3 text-base md:px-[1.5vw] md:py-[0.9vw] md:text-[clamp(16px,1.35vw,24px)]" style={{ ["--d" as string]: `${i * 260}ms` }}>
                  {t}
                </li>
              ))}
            </ul>
            {/* eslint-disable-next-line @next/next/no-img-element -- 미리 만든 사진 */}
            <img src="/alley/smile-1000.webp" alt="" width={1000} height={1000} loading="lazy" className="block h-auto w-[22vw] shrink-0 mix-blend-multiply md:w-[15vw]" />
          </div>
        </div>
        <figure className="mx-auto mt-10 w-full max-w-[420px] md:mt-0 md:max-w-none md:self-center">
          <Zoom src="/alley/bagel-poster.webp" alt="밀담 베이커리 신메뉴 쪽파 크림치즈 베이글 4,800원 포스터" width={1024} height={1536} className="shadow-object" />
          <figcaption className="mt-5 text-base font-bold">신메뉴 포스터</figcaption>
        </figure>
      </div>
    </Scene>
  );
}
