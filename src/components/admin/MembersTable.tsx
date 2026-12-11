"use client";

import { useMemo, useState } from "react";
import { PLAN_CARDS, fmtCredits, planCard, type CreditPlan } from "@/lib/credits/plans";

/**
 * 회원 목록 (관리자). 번호 · 이메일 · 이름 · 가게 · 가입일 · 등급 · 남은 크레딧, 검색, 등급 지급.
 * 등급을 고르면 확인 뒤 그 등급의 한 달 크레딧으로 채운다 (남은 크레딧이 더 많으면 그대로). 관리자 계정은 크레딧 제한이 없어 바꾸지 않는다.
 * 확인은 브라우저 확인 창(window.confirm) 대신 칸 안의 바꾸기·취소 버튼 (2026-11-20 사용자 "등급을 다른 등급으로 주면 적용돼야 한다":
 * 확인 창이 막히는 브라우저에서는 confirm 이 바로 false 라 아무 일 없이 원래 등급으로 돌아갔음).
 */

type Row = {
  no: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  plan: CreditPlan;
  balance: number;
  shopName: string;
  industry: string;
  planAt: string;
  planBy: string;
};

const date = (iso: string) =>
  iso
    ? new Date(iso).toLocaleDateString("ko-KR", {
        year: "2-digit",
        month: "2-digit",
        day: "2-digit",
      })
    : "—";

export function MembersTable({ rows: initial }: { rows: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [planFilter, setPlanFilter] = useState<CreditPlan | "all">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  /** 고른 뒤 확인을 기다리는 등급 (회원마다 하나) */
  const [pending, setPending] = useState<{ uid: string; plan: CreditPlan } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows
      .filter((r) => planFilter === "all" || (r.role !== "manager" && r.plan === planFilter))
      .filter(
        (r) =>
          !t ||
          [r.email, r.name, r.shopName, String(r.no)].some((v) => v.toLowerCase().includes(t)),
      )
      .slice()
      .reverse();
  }, [rows, q, planFilter]);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        PLAN_CARDS.map((p) => [
          p.id,
          rows.filter((r) => r.role !== "manager" && r.plan === p.id).length,
        ]),
      ),
    [rows],
  );

  async function grant(r: Row, plan: CreditPlan) {
    if (plan === r.plan) return setPending(null);
    setBusy(r.uid);
    setMsg(null);
    setDone(null);
    try {
      const res = await fetch(`/api/admin/members/${encodeURIComponent(r.uid)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        plan?: CreditPlan;
        balance?: number;
        message?: string;
      } | null;
      if (!res.ok || !data?.ok) return setMsg(data?.message ?? "바꾸지 못했어요.");
      setRows((xs) =>
        xs.map((x) =>
          x.uid === r.uid
            ? {
                ...x,
                plan: data.plan ?? plan,
                balance: data.balance ?? x.balance,
                planAt: new Date().toISOString(),
                planBy: "나",
              }
            : x,
        ),
      );
      setPending(null);
      setDone(r.uid);
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="이메일 · 이름 · 가게 · 번호"
          aria-label="회원 찾기"
          className="h-11 w-full max-w-xs rounded-btn border border-line bg-white px-4 text-sm outline-none focus:border-2 focus:border-ink"
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="등급으로 거르기">
          {([["all", `전체 ${rows.length}`]] as [CreditPlan | "all", string][])
            .concat(PLAN_CARDS.map((p) => [p.id, `${p.name} ${counts[p.id] ?? 0}`]))
            .map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPlanFilter(id)}
                aria-pressed={planFilter === id}
                className={`press h-9 rounded-full border px-3 text-sm ${planFilter === id ? "border-ink bg-ink text-white" : "border-line bg-white text-body"}`}
              >
                {label}
              </button>
            ))}
        </div>
      </div>
      {msg && (
        <p className="text-sm text-danger" role="alert">
          {msg}
        </p>
      )}
      <div className="overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-subtle text-xs text-muted">
            <tr>
              <th className="px-3 py-2.5 font-medium">번호</th>
              <th className="px-3 py-2.5 font-medium">이메일 (아이디)</th>
              <th className="px-3 py-2.5 font-medium">이름</th>
              <th className="px-3 py-2.5 font-medium">가게 · 업종</th>
              <th className="px-3 py-2.5 font-medium">가입일</th>
              <th className="px-3 py-2.5 font-medium">등급</th>
              <th className="px-3 py-2.5 text-right font-medium">남은 크레딧</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {shown.map((r) => (
              <tr key={r.uid} className="align-middle">
                <td className="px-3 py-2.5 tabular-nums text-muted">user{r.no}</td>
                <td className="px-3 py-2.5 font-medium text-ink">{r.email || "—"}</td>
                <td className="px-3 py-2.5 text-body">{r.name || "—"}</td>
                <td className="px-3 py-2.5 text-body">
                  {r.shopName || "—"}
                  {r.industry && <span className="block text-xs text-muted">{r.industry}</span>}
                </td>
                <td className="px-3 py-2.5 tabular-nums text-body">{date(r.createdAt)}</td>
                <td className="px-3 py-2.5">
                  {r.role === "manager" ? (
                    <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-medium text-brand-800">
                      관리자
                    </span>
                  ) : (
                    <div>
                      <select
                        value={pending?.uid === r.uid ? pending.plan : r.plan}
                        disabled={busy === r.uid}
                        onChange={(e) => {
                          const plan = e.target.value as CreditPlan;
                          setDone(null);
                          setPending(plan === r.plan ? null : { uid: r.uid, plan });
                        }}
                        aria-label={`${r.email} 등급`}
                        className="h-9 rounded-btn border border-line bg-white px-2 text-sm outline-none focus:border-ink disabled:opacity-50"
                      >
                        {PLAN_CARDS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      {pending?.uid === r.uid ? (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-body">
                            크레딧 {fmtCredits(planCard(pending.plan).credits)}까지 채움
                          </span>
                          <button
                            type="button"
                            disabled={busy === r.uid}
                            onClick={() => void grant(r, pending.plan)}
                            className="press h-8 rounded-btn bg-ink px-3 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            {busy === r.uid ? "바꾸는 중…" : "바꾸기"}
                          </button>
                          <button
                            type="button"
                            disabled={busy === r.uid}
                            onClick={() => setPending(null)}
                            className="press h-8 rounded-btn border border-line bg-white px-3 text-xs text-body"
                          >
                            취소
                          </button>
                        </div>
                      ) : (
                        r.planAt && (
                          <span className="mt-1 block text-xs text-muted">
                            {done === r.uid ? "바뀌었어요 · " : ""}
                            {date(r.planAt)} · {r.planBy}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                  {r.role === "manager" ? "제한 없음" : fmtCredits(r.balance)}
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-sm text-muted">
                  맞는 회원이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
