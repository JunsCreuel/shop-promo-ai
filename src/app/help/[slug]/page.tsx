import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import {
  HELP_ARTICLES,
  articlesOf,
  categoryLabel,
  findArticle,
  questionLine,
} from "@/lib/help/faq";
import { configuredBase, ogFor } from "@/lib/og";

/**
 * 자주 묻는 질문 답변 ( /help/질문 ). 크몽 고객센터 답변 형식 (2026-11-17 사용자 지시, 내용이 아니라 형식):
 * 경로 → "[분류] 질문" 제목 → 날짜 → 요약 한 문단 → 소제목 구역(왼쪽 주황 막대, 20px) · 문단 · 번호 단계 "1) …" → 옆에 같은 분류 질문 목록.
 * 미리 그려 두는 화면 (generateStaticParams).
 */

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const a = findArticle((await params).slug);
  if (!a) return { title: "자주 묻는 질문" };
  // 답변을 공유하면 질문·요약이 카드에 (그림은 APP_URL 이 있을 때만)
  return {
    title: questionLine(a),
    description: a.lead,
    ...ogFor({
      title: questionLine(a),
      description: a.lead,
      base: configuredBase(),
      path: `/help/${a.slug}`,
    }),
  };
}

export default async function HelpArticlePage({ params }: PageProps<"/help/[slug]">) {
  const a = findArticle((await params).slug);
  if (!a) notFound();
  const same = articlesOf(a.cat);
  return (
    <div className="min-h-screen bg-white text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-[1120px] px-5 pb-24 pt-10">
        <p className="text-base text-muted">
          <Link href="/help" className="hover:text-ink">
            PROMO 고객센터
          </Link>
          <span aria-hidden className="mx-2">
            ›
          </span>
          <Link href="/help" className="hover:text-ink">
            자주 묻는 질문
          </Link>
          <span aria-hidden className="mx-2">
            ›
          </span>
          <Link href={`/help#${a.cat}`} className="text-ink hover:underline">
            {categoryLabel(a.cat)}
          </Link>
        </p>
        <div className="mt-6 grid gap-16 md:grid-cols-[1fr_280px]">
          <article className="max-w-[720px]">
            <h1 className="text-xl font-bold leading-snug md:text-2xl">{questionLine(a)}</h1>
            <p className="mt-2 text-sm text-muted tabular-nums">{a.updated}</p>
            <p className="mt-8 text-base leading-7 text-ink">{a.lead}</p>
            {a.sections.map((s) => (
              <section key={s.title} className="mt-10">
                <h2 className="flex items-center gap-2 text-lg font-extrabold">
                  <span aria-hidden className="h-5 w-1 rounded-full bg-brand-500" />
                  {s.title}
                </h2>
                {s.body?.map((p) => (
                  <p key={p} className="mt-3 text-base leading-7 text-ink">
                    {p}
                  </p>
                ))}
                {s.steps && (
                  <ol className="mt-3 space-y-2">
                    {s.steps.map((t, i) => (
                      <li key={t} className="text-base leading-7 text-ink">
                        <span className="tabular-nums">{i + 1})</span> {t}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
          </article>
          <aside>
            <h2 className="text-base font-bold">이 분류의 질문</h2>
            <ul className="mt-4 space-y-3">
              {same.map((x) => (
                <li key={x.slug}>
                  <Link
                    href={`/help/${x.slug}`}
                    aria-current={x.slug === a.slug ? "page" : undefined}
                    className={`text-base underline-offset-4 hover:underline ${x.slug === a.slug ? "font-semibold text-brand-700" : "text-body"}`}
                  >
                    {questionLine(x)}
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/help"
              className="mt-4 inline-flex min-h-11 items-center text-sm text-muted hover:text-ink"
            >
              질문 모두 보기
            </Link>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
