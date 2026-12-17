import Link from "next/link";
import { HELP_CATEGORIES, articlesOf } from "@/lib/help/faq";

/**
 * 자주 묻는 질문 목록 (2026-11-17 사용자 지시: 크몽 고객센터 형식 — 분류 제목 20px 굵게, "[분류] 질문" 16px, "모두 보기" 14px, PC 두 줄).
 * 첫 화면은 분류마다 3개 + "질문 N개 모두 보기", /help 는 전부. 질문을 누르면 답변 화면(/help/질문).
 */
export function HelpGrid({ limit }: { limit?: number }) {
  return (
    <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
      {HELP_CATEGORIES.map((c) => {
        const all = articlesOf(c.id);
        // 보일 글이 없는 분류는 제목도 그리지 않는다
        if (!all.length) return null;
        const shown = limit ? all.slice(0, limit) : all;
        return (
          <section key={c.id} id={c.id} className="scroll-mt-24">
            <h3 className="text-lg font-bold text-ink">{c.label}</h3>
            <ul className="mt-3">
              {shown.map((a) => (
                <li key={a.slug}>
                  <Link href={`/help/${a.slug}`} className="flex min-h-11 items-center break-keep py-2 text-base leading-relaxed text-body underline-offset-4 hover:text-ink hover:underline">
                    {/* 분류 제목 바로 아래라 "[분류]"는 붙이지 않는다 (2026-11-25 P-001 #6) */}
                    {a.q}
                  </Link>
                </li>
              ))}
            </ul>
            {limit && all.length > shown.length && (
              <Link href={`/help#${c.id}`} className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm text-brand-700 underline-offset-4 hover:underline">
                질문 {all.length}개 모두 보기
                <span aria-hidden>›</span>
              </Link>
            )}
          </section>
        );
      })}
    </div>
  );
}
