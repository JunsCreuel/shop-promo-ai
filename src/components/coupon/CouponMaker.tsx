"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/Input";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { LiveCanvas } from "@/components/auto-banner/LiveCanvas";
import { reportCredits } from "@/components/auto-banner/aiClient";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "@/components/banner-editor/fonts";
import { exportPixels, screenPixels } from "@/components/banner-editor/templates";
import { addWatermark } from "@/components/banner-editor/watermark";
import { watermarkOn, type CreditStatus } from "@/lib/credits/plans";
import { TRIAL_LOCK_LABEL, trialLocked } from "@/lib/credits/trialLock";
import { accountOf, remainLabel, usedTail } from "@/components/auto-banner/usage";
import type { ShopProfile } from "@/lib/profile/types";
import {
  COUPON_KINDS,
  POSTER_TONES,
  STAMP_COUNTS,
  composeCoupon,
  couponKey,
  type CouponInput,
  type PosterToneId,
} from "./composeCoupon";

/**
 * 쿠폰 화면 (2026-11-22): 스탬프 적립 카드 · 할인권을 적는 대로 바로 그린다 (그림 AI 없음).
 * 다운로드 = 같은 쿠폰은 처음 한 번만 크레딧 (서버 /api/auto/coupon), 무료 체험은 워터마크 + 화면 크기.
 */
const START: CouponInput = {
  kind: "stamp",
  shop: "",
  phone: "",
  tone: "cream",
  stamps: 10,
  reward: "",
  amount: "",
  target: "",
  condition: "",
  period: "",
};

export default function CouponMaker({
  initialCredits,
  initialShop,
}: {
  initialCredits: CreditStatus | null;
  initialShop?: ShopProfile;
}) {
  // 마이페이지에서 저장한 가게 정보로 미리 채움 (2026-11-22 결정 15)
  const [c, setC] = useState<CouponInput>(() => ({
    ...START,
    shop: initialShop?.name ?? "",
    phone: initialShop?.phone ?? "",
  }));
  const [credits, setCredits] = useState(initialCredits);
  const [paid, setPaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontsTick, setFontsTick] = useState(0);
  const exportRef = useRef<
    ((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null
  >(null);
  const { save, retry } = useSaveFiles();

  const set = (patch: Partial<CouponInput>) => setC((x) => ({ ...x, ...patch }));
  const item = useMemo(() => composeCoupon(c), [c]);
  const key = couponKey(c);
  const mark = Boolean(credits && !credits.unlimited && watermarkOn(credits.plan));
  // 이용 횟수 표시 (usage.ts) · 무료 체험 잠금 (P-008 R1)
  const account = accountOf(credits);
  const remain = remainLabel(account, credits?.balance ?? null, credits?.trial);
  const locked = Boolean(credits && trialLocked(credits));
  const ready =
    Boolean(c.shop.trim()) &&
    (c.kind === "stamp" ? Boolean(c.reward.trim()) : Boolean(c.amount.trim()));

  const fontKey = item.layers
    .map((l) => (l.kind === "text" ? `${l.fontWeight}${l.text}` : ""))
    .join("");
  useEffect(() => {
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const l of item.layers)
      if (l.kind === "text" && l.font && l.font !== "sans")
        jobs.push(loadFontFor(l.font, l.fontWeight, l.text));
    void Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey, fontFamily]);

  async function download() {
    if (!exportRef.current || busy || !ready) return;
    setBusy(true);
    setError("");
    try {
      if (paid !== key) {
        const res = await fetch("/api/auto/coupon", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          credits?: number | null;
          message?: string;
        } | null;
        reportCredits(res, data ?? {});
        if (!res.ok || !data?.ok)
          throw new Error(
            typeof data?.message === "string"
              ? data.message
              : "다운로드하지 못했어요. 잠시 뒤 다시 해 주세요.",
          );
        if (typeof data.credits === "number")
          setCredits((x) => (x ? { ...x, balance: data.credits as number } : x));
        setPaid(key);
      }
      const out = mark ? screenPixels(item.size) : exportPixels(item.size);
      let blob = await exportRef.current({ width: out.w, mime: "image/jpeg" });
      if (!blob) throw new Error("그림을 만들지 못했어요. 다시 눌러 주세요.");
      if (mark) blob = await addWatermark(blob, "image/jpeg");
      await save([
        { blob, name: `coupon-${c.kind}-${out.w}x${out.h}${mark ? "-preview" : ""}.jpg` },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다운로드하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-xl font-bold xl:text-2xl">쿠폰</h1>
        {/* 손님 화면 단위 = 이용 횟수 (팀장 결정, 요금제팀 P-003 7-4): 체험 "무료 체험 1건/다 씀" · 등급 "새 홍보물 n건" · 관리자 안 보임 */}
        {remain && <span className="text-sm tabular-nums text-body">{remain}</span>}
      </div>
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
        <div className="space-y-7">
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="쿠폰 종류">
            {COUPON_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={c.kind === k.id}
                onClick={() => set({ kind: k.id })}
                className={`press h-12 rounded-btn border text-base font-semibold ${c.kind === k.id ? "border-ink text-ink" : "border-line text-body hover:border-ink"}`}
              >
                {k.name}
              </button>
            ))}
          </div>

          <Field label="가게 이름" htmlFor="cp-shop">
            <Input
              id="cp-shop"
              value={c.shop}
              maxLength={20}
              onChange={(e) => set({ shop: e.target.value })}
            />
          </Field>

          {c.kind === "stamp" ? (
            <>
              <div>
                <p className="mb-2 text-base font-bold text-ink">도장 칸</p>
                <div className="flex gap-3" role="radiogroup" aria-label="도장 칸 수">
                  {STAMP_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={c.stamps === n}
                      onClick={() => set({ stamps: n })}
                      className={`press h-11 w-20 rounded-btn border text-sm font-semibold ${c.stamps === n ? "border-ink text-ink" : "border-line text-body hover:border-ink"}`}
                    >
                      {n}칸
                    </button>
                  ))}
                </div>
              </div>
              <Field label="다 모으면 드리는 것" htmlFor="cp-reward">
                <Input
                  id="cp-reward"
                  value={c.reward}
                  maxLength={20}
                  placeholder="예) 아메리카노 1잔"
                  onChange={(e) => set({ reward: e.target.value })}
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="할인" htmlFor="cp-amount">
                <Input
                  id="cp-amount"
                  value={c.amount}
                  maxLength={12}
                  placeholder="예) 3000 또는 20%"
                  onChange={(e) => set({ amount: e.target.value })}
                />
              </Field>
              <Field label="누구에게 (선택)" htmlFor="cp-target">
                <Input
                  id="cp-target"
                  value={c.target}
                  maxLength={20}
                  placeholder="예) 첫 방문 고객"
                  onChange={(e) => set({ target: e.target.value })}
                />
              </Field>
              <Field label="조건 (선택)" htmlFor="cp-cond">
                <Input
                  id="cp-cond"
                  value={c.condition}
                  maxLength={24}
                  placeholder="예) 1만원 이상 주문 시"
                  onChange={(e) => set({ condition: e.target.value })}
                />
              </Field>
            </>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="기간 (선택)" htmlFor="cp-period">
              <Input
                id="cp-period"
                value={c.period}
                maxLength={24}
                placeholder="예) 6월 30일까지"
                onChange={(e) => set({ period: e.target.value })}
              />
            </Field>
            <Field label="전화 (선택)" htmlFor="cp-phone">
              <Input
                id="cp-phone"
                value={c.phone}
                maxLength={20}
                inputMode="tel"
                onChange={(e) => set({ phone: e.target.value })}
              />
            </Field>
          </div>

          <div>
            <p className="mb-3 text-base font-bold text-ink">바탕색</p>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="바탕색">
              {POSTER_TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={c.tone === t.id}
                  aria-label={t.name}
                  onClick={() => set({ tone: t.id as PosterToneId })}
                  className={`press h-11 w-11 rounded-full border ${c.tone === t.id ? "border-ink ring-2 ring-ink ring-offset-2" : "border-line"}`}
                  style={{ backgroundColor: t.bg }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <div className="pointer-events-none overflow-hidden rounded-card shadow-object">
            <LiveCanvas
              key={fontsTick}
              item={item}
              fontFamily={fontFamily}
              maxH={360}
              onChange={() => {}}
              exportRef={exportRef}
              watermark={mark}
            />
          </div>
          <p className="mt-2 text-center text-xs text-muted">명함 크기 90 × 50mm</p>
          {error && (
            <p className="mt-3 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            {retry}
            {/* 무료 체험은 쿠폰이 체험 몫을 먹지 않게 잠금 (P-008 R1, 서버도 막음) */}
            <button
              type="button"
              disabled={!ready || busy || locked}
              onClick={() => void download()}
              className="press h-11 rounded-btn bg-brand-700 px-6 text-sm font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:opacity-40"
            >
              {busy
                ? "준비 중…"
                : locked
                  ? `다운로드 · ${TRIAL_LOCK_LABEL}`
                  : paid === key
                    ? "다운로드"
                    : `다운로드${usedTail(account, "쿠폰 1건")}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-base font-bold text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}
