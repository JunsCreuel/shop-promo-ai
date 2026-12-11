"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { orderDraftName } from "./formDraft";

/** "이어서 만들기"로 가는 주소 (/create 가 이 계정의 초안을 2단계부터 연다, P-013 ②) */
export const RESUME_HREF = "/create?draft=1";

const noSubscribe = () => () => {};

/** 이 계정의 이어서 만들기 초안: 있으면 가게 이름(없으면 ""), 없으면 null. 서버 그림에서는 null */
export function useOrderDraftName(owner: string | undefined): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => (owner ? orderDraftName(owner) : null),
    () => null,
  );
}

/** 내 디자인 맨 위 한 줄 (초안이 없으면 안 보임) */
export function ResumeDraftRow({ owner }: { owner: string }) {
  const name = useOrderDraftName(owner);
  if (name === null) return null;
  return (
    <Link
      href={RESUME_HREF}
      className="press mt-8 flex h-14 items-center justify-between gap-3 rounded-card border border-line px-4 hover:border-ink"
    >
      <span className="min-w-0 truncate text-base">
        <span className="font-semibold text-ink">이어서 작업</span>
        {name && <span className="ml-2 text-muted">{name}</span>}
      </span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="shrink-0 text-muted"
      >
        <path d="M6 3l5 5-5 5" />
      </svg>
    </Link>
  );
}
