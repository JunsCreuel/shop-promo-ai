"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";

/**
 * 오류 화면 (2026-11-19 보안 점검 3번): 화면이 터졌을 때 Next.js 기본 화면(영어) 대신.
 * 손님에게는 제목 · 오류 번호 · 다시 시도 · 처음으로만. 오류 내용·경로·스택은 보여 주지 않는다
 * (서버에서 난 오류는 Next.js 가 내용을 지우고 digest 만 넘기지만, 화면에서 난 오류는 원문이 오므로 아예 안 씀).
 * 오류 번호 = Next.js digest — 서버 기록(Cloud Logging)에 같은 번호로 원인이 남는다. 화면에서 난 오류는 번호가 없다.
 */
export const ERROR_TITLE = "화면을 불러오지 못했어요";

export function errorNumberOf(error: unknown): string | null {
  const digest =
    typeof error === "object" && error !== null
      ? (error as { digest?: unknown }).digest
      : undefined;
  return typeof digest === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(digest) ? digest : null;
}

export type ErrorScreenProps = { error: unknown; retry: () => void; reset: () => void };

export function ErrorScreen({ error, retry }: ErrorScreenProps) {
  const no = errorNumberOf(error);
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      {/* 로고 = 첫 화면 (2026-10-27 사용자 지시, 모든 화면 같게) · 오류 화면에도 (2026-11-19 사용자 지시) */}
      <div className="mb-8 text-center text-2xl text-ink">
        <Link href={HOME_HREF} className="inline-block">
          <Logo />
        </Link>
      </div>
      <EmptyState
        icon="alert"
        title={ERROR_TITLE}
        description={no ? <span className="tabular-nums">오류 번호 {no}</span> : undefined}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => retry()}>다시 시도</Button>
            <ButtonLink href="/" variant="secondary">
              처음으로
            </ButtonLink>
          </div>
        }
      />
    </div>
  );
}
