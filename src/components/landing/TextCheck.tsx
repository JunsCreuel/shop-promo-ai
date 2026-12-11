import { PrintObject } from "./story/PrintObject";

/**
 * 첫 화면 ④ 정확성 (2026-11-26 P-012 묶음 4, 구역 제목 2026-11-27 기준집 "입력한 가격과 날짜를 시안과 대조해요"):
 * 사장님이 적은 숫자 · 날짜 · 전화번호가 포스터에 그대로 들어간 것을 줄마다 체크로. 설명 문장은 넣지 않는다.
 * 예시는 지금 엔진으로 그린 가짜 가게 그림(public/create/looks/fitness/bodycrop.webp — 아래 전화 띠 없는 견본)이고, 줄은 그 그림 속 글 그대로.
 */

const ROWS = ["스피닝 클래스", "화·목 저녁 8시", "한 달 8회", "99,000원"];
const POSTER = {
  src: "/create/looks/fitness/bodycrop.webp",
  w: 504,
  h: 672,
  alt: "단단 피트니스 신규 수업 개설 포스터, 스피닝 클래스 화·목 저녁 8시 한 달 8회 99,000원",
};

export function TextCheck({ className = "" }: { className?: string }) {
  return (
    <div
      className={`grid items-center gap-8 rounded-panel bg-subtle p-5 md:grid-cols-2 md:gap-12 md:p-12 ${className}`}
    >
      <div className="mx-auto w-[70%] max-w-[320px] md:order-2">
        <PrintObject out={POSTER} />
      </div>
      <ul className="space-y-2 md:order-1">
        {ROWS.map((r) => (
          <li
            key={r}
            className="flex items-center gap-3 rounded-btn bg-white px-4 py-3 text-base font-semibold tabular-nums text-ink"
          >
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-white"
              aria-hidden
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </span>
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}
