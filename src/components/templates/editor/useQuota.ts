"use client";

import { useCallback, useEffect, useState } from "react";
import type { QuotaRemaining } from "@/lib/ai/types";
import type { QuotaResponse, QuotaSummary } from "@/lib/types/api";
import { getJson } from "./api";
import type { Actor } from "./types";

/**
 * 이번 달 남은 생성 횟수 (GET /api/ai/quota?shopId=).
 * AI 를 부를 때마다 응답의 remaining 으로 바로 고쳐 준다(update).
 * 서버가 아직 준비 중(501)이거나 실패하면 status "unavailable".
 */
export interface QuotaState {
  status: "loading" | "ready" | "unavailable";
  placeholder: boolean;
  /** 기능 번호 → 남은 횟수 (지금 사람 몫: 원장님 또는 매니저) */
  items: Partial<Record<string, QuotaRemaining & { enabled?: boolean }>>;
}

export function useQuota(shopId: string, actor: Actor) {
  const [state, setState] = useState<QuotaState>({ status: "loading", placeholder: false, items: {} });

  useEffect(() => {
    let cancelled = false;
    getJson<Extract<QuotaResponse, { ok: true }>>(`/api/ai/quota?shopId=${encodeURIComponent(shopId)}`).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setState({ status: "unavailable", placeholder: false, items: {} });
        return;
      }
      const summary: QuotaSummary = res.body.data;
      const list = actor === "manager" ? summary.manager : summary.owner;
      setState({
        status: "ready",
        placeholder: summary.placeholder,
        items: Object.fromEntries(list.map((item) => [item.feature, item])),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [shopId, actor]);

  /** AI 응답의 remaining 으로 그 기능의 숫자를 바꾼다 */
  const update = useCallback((remaining: QuotaRemaining | null | undefined) => {
    if (!remaining) return;
    setState((prev) => ({
      status: "ready",
      placeholder: prev.placeholder || remaining.placeholder,
      items: { ...prev.items, [remaining.feature]: { ...prev.items[remaining.feature], ...remaining } },
    }));
  }, []);

  return { quota: state, updateQuota: update };
}
