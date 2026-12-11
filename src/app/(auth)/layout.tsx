import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";
import type { ReactNode } from "react";

/**
 * 로그인·회원가입 화면 틀.
 * 2026-11-17 사용자 지시: 어두운 바탕 위에 가운데 뜬 흰 카드 하나 (카드 위 가운데 로고, 오른쪽 위 닫기 = 첫 화면으로).
 * 2026-11-19 사용자 지시 "로그인 화면이 이런 형식으로"(영상 서비스 가입 창) → 사용자 선택 "가게에 걸린 장면 사진":
 * PC 는 카드를 둘로 나눠 왼쪽 = 사진 한 장이 판을 가득 + 아래로 갈수록 어두워지며 체크 목록, 오른쪽 = 가입 칸. 휴대폰은 예전처럼 카드 하나.
 * 사진(public/auth/login-scene.webp) = 시험 화면 "장면 사진"으로 빈 액자가 걸린 카페를 그리고, 우리 매거진 커버 레퍼런스(가짜 가게)를
 * 액자 종이에 코드로 끼워 넣은 것 (AI 에 포스터를 넣으라고 하면 다른 포스터를 지어내서). 그 서비스의 그림·문구·로고 줄은 옮기지 않음.
 */
// 2026-11-19 사용자 지시로 "적은 내용으로 서로 다른 디자인 4개" 줄은 뺌, 사진 속 포스터의 가격 글자도 지움
// 2026-11-27 P-014: 카드뉴스는 손님에게 닫혀 있고 메뉴판은 유료 전용이라 가입 화면 약속에서 뺌 (팀장 결정)
const POINTS = ["포스터 · 전단지 · 인스타 피드를 한곳에서", "카드 등록 없이 무료 체험"];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    // 휴대폰 (P-012 C): 같은 장면 사진을 화면 뒤에 깔고 카드는 아래로 — 회색 빈 면 대신 "무엇을 만들러 들어가는지"가 위에 보이게
    <div className="relative flex min-h-screen items-end justify-center bg-ink/45 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10 md:items-center md:py-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- 아래 PC 판과 같은 사진 (한 번만 받음) */}
      <img
        src="/auth/login-scene.webp"
        alt=""
        aria-hidden
        width={880}
        height={1179}
        className="absolute inset-0 h-full w-full object-cover object-top md:hidden"
      />
      <div className="relative grid w-full max-w-[440px] overflow-hidden rounded-panel bg-white shadow-float md:max-w-[880px] md:grid-cols-2">
        <div className="relative hidden overflow-hidden bg-ink md:block" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 장면 사진 (정적, 판을 가득) */}
          <img
            src="/auth/login-scene.webp"
            alt=""
            width={880}
            height={1179}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-ink/85 via-ink/40 to-transparent" />
          <ul className="absolute inset-x-0 bottom-0 space-y-3 p-9">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-base font-semibold text-white">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 text-white/75"
                >
                  <path d="M4 10.5l4 4 8-9" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative px-6 pb-8 pt-12 md:flex md:min-h-[600px] md:flex-col md:justify-center md:px-12 md:py-14">
          <Link
            href={HOME_HREF}
            aria-label="닫기"
            className="press absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </Link>
          <div className="mb-8 text-center text-2xl text-ink">
            <Logo />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
