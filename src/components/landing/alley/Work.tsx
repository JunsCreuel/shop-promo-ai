import type { ReactNode } from "react";
import { CARE_LOG, CARE_PROPOSAL, CARE_REPORT, CARE_RHYTHM } from "@/lib/care/service";
import { GUIDE_TITLE } from "./Care";
import { Zoom } from "./Look";
import { Scene } from "./Scene";

/**
 * 담당자가 하는 일을 보이는 두 구역 (DESIGN.md 8장): 제안부터 고친 시안까지 한 묶음, 게시 기록과 월말 리포트의 예시.
 * 캐릭터는 나오지 않는다. 지어낸 가게의 것이라 "자체 기획 예시"를 붙이고, 재지 않은 수치는 적지 않는다.
 */
const TAG = "inline-flex h-7 items-center rounded-full px-3 text-xs font-bold";

/** 제안 → 준비할 일 · 맡을 일 → 원본 사진 → 첫 시안 → 사장님 요청 → 고친 시안 */
export function Making({ title }: { title: ReactNode }) {
  const note = (name: string, text: string) => (
    <figcaption className="mt-4 text-base">
      <b className="block font-bold">{name}</b>
      <span className="mt-0.5 block break-keep text-body">{text}</span>
    </figcaption>
  );
  return (
    <section className="bg-white px-5 py-16 md:px-[5.6vw] md:py-[7vw]">
      <p className={`${TAG} bg-ink text-white`}>자체 기획 예시 · 밀담 베이커리</p>
      <h2 className={`mt-4 ${GUIDE_TITLE}`}>{title}</h2>
      <div className="mt-8 grid gap-6 border-t-2 border-ink pt-6 md:mt-[3.4vw] md:grid-cols-[1fr_1.35fr] md:gap-[5vw]">
        <div>
          <p className="text-sm font-semibold text-muted">담당자 제안</p>
          <p className="mt-1 break-keep text-xl font-bold">“{CARE_PROPOSAL.ask}”</p>
        </div>
        <dl>
          {CARE_PROPOSAL.rows.map((r) => (
            <div key={r.who} className="grid gap-x-4 border-b border-line py-3 first:pt-0 sm:grid-cols-[11rem_1fr] sm:items-baseline">
              <dt className="text-sm font-semibold">{r.who}</dt>
              <dd className="break-keep text-base">{r.what}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-10 grid grid-cols-2 items-start gap-x-4 gap-y-10 md:mt-[4vw] md:grid-cols-[1.25fr_1fr_0.8fr_1fr] md:gap-x-[2vw]">
        <figure className="col-span-2 md:col-span-1">
          {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진으로 만든 예시 사진 */}
          <img src="/alley/ch-cake-1200.webp" alt="창가에 놓인 딸기 생크림 케이크" width={1200} height={797} loading="lazy" className="block h-auto w-full" />
          {note("원본 사진", "가로 사진 한 장")}
        </figure>
        <figure>
          <Zoom src="/alley/draft-1.webp" alt="딸기 생크림 케이크 포스터 첫 시안" width={900} height={1273} className="shadow-object" />
          {note("첫 시안", "케이크가 잘리지 않는 가장 큰 크기로 배치")}
        </figure>
        <figure className="self-center">
          <blockquote className="relative rounded-panel bg-[#eeedeb] px-5 py-5 text-center leading-none" style={{ fontFamily: "NanumPen" }}>
            <span className="block break-keep text-[30px] md:text-[clamp(26px,2.5vw,40px)]">{CARE_PROPOSAL.fix}</span>
          </blockquote>
          {note("사장님 요청", "카카오톡으로 전달")}
        </figure>
        <figure className="col-span-2 mx-auto w-full max-w-[360px] md:col-span-1 md:max-w-none">
          <Zoom src="/alley/draft-2.webp" alt="딸기 생크림 케이크 포스터 고친 시안" width={900} height={1273} className="shadow-object" />
          {note("고친 시안", "가격을 한 줄로 떼어 크게, 나머지 문구는 그대로")}
        </figure>
      </div>
    </section>
  );
}

/** 게시 기록 · 월말 리포트: 달력과 같은 달의 예시. 진행 순서 바로 아래 같은 초록 바탕 */
export function Records() {
  const from = CARE_RHYTHM.find((r) => r.when === "월말")?.from;
  const sheet = "bg-white p-5 text-ink shadow-object md:p-[2.2vw]";
  return (
    <Scene className="bg-[#17483a] px-5 pb-16 text-white md:px-[5.6vw] md:pb-[7vw]" label="게시 기록과 월말 리포트 예시">
      <p className={`${TAG} bg-white text-ink`}>자체 기획 예시</p>
      <div className="mt-5 grid items-start gap-6 md:grid-cols-[1.25fr_1fr] md:gap-[2.4vw]">
        <div className={`al-up ${sheet}`}>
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
        <div className={`al-up [--d:160ms] ${sheet}`}>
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
    </Scene>
  );
}
