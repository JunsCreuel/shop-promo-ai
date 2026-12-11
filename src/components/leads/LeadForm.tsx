"use client";

import { HQ_OPEN } from "@/lib/site/areas";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button, FormField, Input, Textarea } from "@/components/ui";
import { SHOP_INDUSTRIES } from "@/components/shop/industries";
import { LEAD_ITEMS, LEAD_KEEP, type LeadKind } from "@/lib/leads/leads";

const EMPTY = { name: "", phone: "", shop: "", industry: "", area: "", note: "" };
const KINDS: readonly (readonly [LeadKind, string])[] = [
  ["shop", "가게 하나"],
  ["brand", "여러 매장 · 본사"],
];
/** 본사용을 닫아 둔 동안은 갈래 질문 없이 가게 신청서만 (lib/site/areas.ts HQ_OPEN) */
const SHOWN_KINDS = HQ_OPEN ? KINDS : KINDS.filter(([k]) => k === "shop");

/** 이미 아는 가게 정보 (사이트에 등록한 가게) — 다시 묻지 않고 카드로만 보여 준다. industry = 업종 이름 */
export type LeadKnown = { shop: string; industry: string; area: string; phone?: string };

const cell = (on: boolean) =>
  `press h-12 rounded-btn border text-base font-semibold ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;
const chip = (on: boolean) =>
  `press relative h-10 rounded-full border px-4 text-sm font-semibold after:absolute after:inset-x-0 after:-inset-y-0.5 ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;

/**
 * 관리 서비스 상담 신청서 (로그인 없이). open = 방침 시행일이 지났는지 (서버가 정함).
 * 첫 질문 하나로 가게 하나 / 여러 매장 · 본사 갈래 → 그 갈래의 칸 (가게 = 가게 이름 · 업종 · 지역 · 연락처, 본사 = 브랜드 이름 · 업종 · 담당자 성함 · 연락처).
 * known 이 있으면 (등록한 가게) 갈래 질문 없이 가게 정보 카드 + 연락처만.
 */
export function LeadForm({
  open,
  from,
  kind: firstKind = "shop",
  known,
}: {
  open: boolean;
  from: string;
  kind?: LeadKind;
  known?: LeadKnown;
}) {
  const [kind, setKind] = useState<LeadKind>(known || !HQ_OPEN ? "shop" : firstKind);
  const [v, setV] = useState({
    ...EMPTY,
    ...(known
      ? { shop: known.shop, industry: known.industry, area: known.area, phone: known.phone ?? "" }
      : {}),
  });
  const [agree, setAgree] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setV((x) => ({ ...x, [k]: e.target.value }));

  if (!open)
    return (
      <p className="rounded-card bg-subtle px-5 py-4 text-base text-body">
        {from}부터 신청할 수 있어요.
      </p>
    );
  if (state === "done")
    return (
      <p
        className="rounded-card bg-subtle px-5 py-4 text-base font-semibold text-ink"
        role="status"
      >
        신청이 접수됐어요. 적어 주신 연락처로 연락드릴게요.
      </p>
    );

  const brand = kind === "brand";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setState("sending");
    const body = {
      kind,
      phone: v.phone,
      shop: v.shop,
      industry: v.industry,
      note: v.note,
      agree,
      ...(brand ? { name: v.name } : { area: v.area }),
    };
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
      } | null;
      if (res.ok && data?.ok) return setState("done");
      setError(data?.message ?? "신청하지 못했어요. 다시 시도해 주세요.");
    } catch {
      setError("인터넷 연결을 확인해 주세요.");
    }
    setState("idle");
  }

  const ready =
    v.phone.trim() &&
    v.shop.trim() &&
    v.industry.trim() &&
    (brand ? v.name.trim() : v.area.trim()) &&
    agree;
  return (
    <form onSubmit={submit}>
      {known ? (
        <div className="flex items-center gap-4 rounded-card border border-line-soft p-4">
          <div className="min-w-0">
            <p className="text-sm text-muted">가게 정보</p>
            <p className="text-base font-bold">{known.shop}</p>
            <p className="text-sm text-muted">
              {[known.industry, known.area].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      ) : SHOWN_KINDS.length < 2 ? (
        <h2 className="text-xl font-bold md:text-2xl">상담 신청</h2>
      ) : (
        <>
          <h2 className="text-xl font-bold md:text-2xl">어떤 상담을 원하시나요?</h2>
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="상담 갈래">
            {SHOWN_KINDS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={cell(kind === k)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {!known && (
          <FormField
            label={brand ? "브랜드 이름" : "가게 이름"}
            htmlFor="lead-shop"
            className="sm:col-span-2"
          >
            <Input
              id="lead-shop"
              value={v.shop}
              onChange={set("shop")}
              maxLength={40}
              autoComplete="organization"
              placeholder={brand ? "예) 브랜드 · 회사 이름" : undefined}
            />
          </FormField>
        )}
        {!known && (
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-semibold text-ink">업종</p>
            <div className="flex flex-wrap gap-x-2 gap-y-1" role="group" aria-label="업종">
              {SHOP_INDUSTRIES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={v.industry === label}
                  onClick={() => setV((x) => ({ ...x, industry: label }))}
                  className={chip(v.industry === label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        {!known && !brand && (
          <FormField label="지역" htmlFor="lead-area">
            <Input
              id="lead-area"
              value={v.area}
              onChange={set("area")}
              maxLength={40}
              placeholder="예) 부산 해운대구"
            />
          </FormField>
        )}
        {brand && (
          <FormField label="담당자 성함" htmlFor="lead-name">
            <Input
              id="lead-name"
              value={v.name}
              onChange={set("name")}
              maxLength={30}
              autoComplete="name"
            />
          </FormField>
        )}
        <FormField label="연락처" htmlFor="lead-phone">
          <Input
            id="lead-phone"
            value={v.phone}
            onChange={set("phone")}
            maxLength={20}
            inputMode="tel"
            autoComplete="tel"
            placeholder="010-0000-0000"
          />
        </FormField>
      </div>

      <div className="mt-2">
        {noteOpen ? (
          <FormField label="문의 내용 (선택)" htmlFor="lead-note" className="mt-2">
            <Textarea
              id="lead-note"
              value={v.note}
              onChange={set("note")}
              maxLength={400}
              rows={3}
              autoFocus
            />
          </FormField>
        ) : (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="press h-11 text-sm font-semibold text-body"
          >
            + 문의 내용 (선택)
          </button>
        )}
      </div>

      <div className="mt-2 flex min-h-11 items-center gap-2">
        <label
          htmlFor="lead-agree"
          className="flex flex-1 cursor-pointer items-center gap-2 py-2.5"
        >
          <input
            id="lead-agree"
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="h-5 w-5 shrink-0 rounded border-line accent-brand-700"
          />
          <span className="text-sm font-semibold text-ink">[필수] 개인정보 수집·이용 동의</span>
        </label>
        <button
          type="button"
          aria-expanded={policyOpen}
          onClick={() => setPolicyOpen((o) => !o)}
          className="press h-11 min-w-11 px-1 text-sm font-semibold text-muted"
        >
          자세히
        </button>
      </div>
      {policyOpen && (
        <p className="text-sm text-muted">
          {LEAD_ITEMS}을 상담 연락에 씁니다. 보관: {LEAD_KEEP}.{" "}
          <Link href="/privacy" className="underline">
            개인정보처리방침
          </Link>
        </p>
      )}

      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <Button
        type="submit"
        block
        size="lg"
        className="mt-4"
        disabled={!ready}
        loading={state === "sending"}
      >
        상담 신청
      </Button>
      {known && HQ_OPEN && (
        <div className="mt-2 flex justify-center">
          <Link
            href="/pricing?kind=brand#consult"
            className="press inline-flex h-11 items-center text-sm font-semibold text-body"
          >
            본사·브랜드 문의
          </Link>
        </div>
      )}
    </form>
  );
}
