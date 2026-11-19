"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import Link from "next/link";
import { HOME_HREF } from "@/config/site";
import { INDUSTRIES } from "@/components/auto-banner/brief";
import { ANNUAL_DISCOUNT, annualMonthlyPrice, fmtCredits, planCard } from "@/lib/credits/plans";
import { SOURCES, VOLUMES, WHOS, recommendPlan, type Onboarding } from "./questions";

/**
 * 가입 후 질문 화면 (/create/welcome). 한 장에 질문 하나: 어떤 분(가게 사장님·개인) → 업종 → 가게 이름(개인은 이름·활동명) → 한 달에 필요한 양 → 알게 된 곳 → 추천 요금제.
 * 개인을 고르면 업종·이름 질문의 말만 바뀐다 (답은 같은 칸에 저장돼 만들기 양식의 업종·가게 이름에 미리 채워짐).
 * 고르면 바로 다음 질문으로 넘어간다. 건너뛰면 빈 답으로 저장하고 작업 화면으로.
 */

type Opt = { id: string; label: string; sub?: string };
const STEPS = 5;

export function Welcome() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Onboarding>({ who: "", industry: "", shopName: "", volume: "", source: "", skipped: false });
  const [saving, setSaving] = useState(false);

  async function save(o: Onboarding) {
    setSaving(true);
    await fetch("/api/onboarding", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }).catch(() => null);
    setSaving(false);
  }

  function pick(patch: Partial<Onboarding>) {
    const next = { ...a, ...patch };
    setA(next);
    // 고른 표시가 잠깐 보이고 넘어가게
    window.setTimeout(() => {
      if (step === STEPS - 1) void save(next);
      setStep((s) => s + 1);
    }, 180);
  }

  async function skip() {
    await save({ ...a, skipped: true });
    router.replace("/create");
  }

  const personal = a.who === "personal";
  const plan = planCard(recommendPlan(a.volume));
  const done = step >= STEPS;

  return (
    <div className="relative min-h-screen overflow-hidden bg-white">
      {/* 은은한 주황 빛 (PROMO 주색) */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand-100/60 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-48 -right-40 h-[560px] w-[560px] rounded-full bg-brand-50 blur-3xl" aria-hidden />

      <div className="relative mx-auto flex min-h-screen max-w-[560px] flex-col px-5 pb-10 pt-8">
        <div className="flex items-center justify-between">
          <Link href={HOME_HREF} aria-label="PROMO 첫 화면">
            <Logo className="text-2xl" />
          </Link>
          {!done && (
            <button type="button" onClick={() => void skip()} disabled={saving} className="press min-h-11 px-2 text-sm text-muted hover:text-ink">
              건너뛰기
            </button>
          )}
        </div>

        <div className="mt-10 flex gap-1.5" aria-hidden>
          {Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < step ? "bg-ink" : i === step ? "bg-brand-500" : "bg-line"}`} />
          ))}
        </div>

        <div className="mt-8 flex-1">
          {!done ? (
            <section key={step} className="step-in rounded-panel border border-line-soft bg-white/90 p-6 shadow-float backdrop-blur md:p-8" aria-live="polite">
              <p className="text-sm font-medium tabular-nums text-brand-700">
                {String(step + 1).padStart(2, "0")} <span className="text-faint">/ {String(STEPS).padStart(2, "0")}</span>
              </p>
              {step === 0 && <Choice title="어떤 분이세요?" items={WHOS as unknown as Opt[]} value={a.who} onPick={(v) => pick({ who: v })} />}
              {step === 1 && <Choice title={personal ? "어떤 분야에서 활동하세요?" : "어떤 가게를 운영하세요?"} items={INDUSTRIES as unknown as Opt[]} value={a.industry} onPick={(v) => pick({ industry: v })} cols />}
              {step === 2 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setStep(3);
                  }}
                >
                  {/* 2026-11-19 사용자 지시: 개인 쪽 질문 "이름이나 활동명을 알려 주세요" → "이름이나 운영하고 계신 업장명을 입력해주세요" */}
                  <h1 className="mt-3 text-xl font-bold leading-snug md:text-2xl">{personal ? "이름이나 운영하고 계신 업장명을 입력해주세요" : "가게 이름을 알려 주세요"}</h1>
                  <input
                    autoFocus
                    value={a.shopName}
                    maxLength={40}
                    onChange={(e) => setA({ ...a, shopName: e.target.value })}
                    placeholder={personal ? "예) 김지은 필라테스" : "예) 라온 에스테틱"}
                    aria-label={personal ? "이름이나 업장명" : "가게 이름"}
                    className="mt-6 h-14 w-full rounded-card border border-line bg-white px-5 text-lg outline-none placeholder:text-faint focus:border-2 focus:border-ink"
                  />
                  <button type="submit" className="press mt-4 h-12 w-full rounded-full bg-ink text-base font-bold text-white hover:bg-ink/90">
                    다음
                  </button>
                </form>
              )}
              {step === 3 && <Choice title="한 달에 홍보물이 몇 개 정도 필요하세요?" items={VOLUMES as unknown as Opt[]} value={a.volume} onPick={(v) => pick({ volume: v })} />}
              {step === 4 && <Choice title="PROMO를 어떻게 알게 되셨나요?" items={SOURCES as unknown as Opt[]} value={a.source} onPick={(v) => pick({ source: v })} cols />}
            </section>
          ) : (
            <section className="step-in" aria-live="polite">
              <p className="text-sm font-medium text-brand-700">추천 요금제</p>
              <h1 className="mt-2 text-3xl font-bold leading-snug">{plan.name}</h1>
              <div className="mt-6 overflow-hidden rounded-panel border border-ink bg-white shadow-float">
                <div className="flex items-baseline justify-between gap-3 bg-ink px-6 py-5 text-white">
                  <span className="text-base font-medium text-white/80">매달 {fmtCredits(plan.credits)}크레딧</span>
                  <span className="tabular-nums">
                    <b className="text-2xl font-bold">{(plan.price ?? 0).toLocaleString("ko-KR")}</b>
                    <span className="ml-1 text-sm text-white/70">원 / 월</span>
                  </span>
                </div>
                <dl className="divide-y divide-line-soft px-6">
                  {[
                    ["만들 수 있는 양", plan.example],
                    ["연간 결제", `월 ${(annualMonthlyPrice(plan) ?? 0).toLocaleString("ko-KR")}원 (${Math.round(ANNUAL_DISCOUNT * 100)}% 할인)`],
                    ["저장 화질", plan.quality],
                    ["더 쓰는 기능", plan.extra],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-4 py-3.5 text-sm">
                      <dt className="shrink-0 text-muted">{k}</dt>
                      <dd className="text-right font-medium text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <a href="/pricing" className="press inline-flex h-12 items-center justify-center rounded-full border border-line bg-white text-base font-medium text-ink hover:border-ink">
                  요금제 보기
                </a>
                <button type="button" onClick={() => router.replace("/create")} className="press inline-flex h-12 items-center justify-center rounded-full bg-brand-700 text-base font-bold text-white hover:bg-brand-800">
                  무료로 만들어 보기
                </button>
              </div>
            </section>
          )}
        </div>

        {step > 0 && !done && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="press mt-6 min-h-11 self-start px-1 text-sm text-muted hover:text-ink">
            ← 이전
          </button>
        )}
      </div>
    </div>
  );
}

function Choice({ title, items, value, onPick, cols = false }: { title: string; items: Opt[]; value: string; onPick: (id: string) => void; cols?: boolean }) {
  return (
    <>
      <h1 className="mt-3 text-xl font-bold leading-snug md:text-2xl">{title}</h1>
      <div className={`mt-6 grid gap-2.5 ${cols ? "sm:grid-cols-2" : ""}`} role="radiogroup" aria-label={title}>
        {items.map((it) => {
          const on = value === it.id;
          return (
            <button
              key={it.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(it.id)}
              className={`press group flex min-h-14 items-center gap-3 rounded-card border px-4 text-left transition-colors duration-150 ${on ? "border-ink bg-subtle" : "border-line bg-white hover:border-ink"}`}
            >
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? "border-brand-600" : "border-line group-hover:border-muted"}`} aria-hidden>
                <span className={`h-2.5 w-2.5 rounded-full bg-brand-600 transition-transform duration-150 ${on ? "scale-100" : "scale-0"}`} />
              </span>
              <span className="text-base font-medium text-ink">
                {it.label}
                {it.sub && <span className="ml-2 text-sm font-normal text-muted">{it.sub}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
