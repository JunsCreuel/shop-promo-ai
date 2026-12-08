"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button, Checkbox, FormField, Input, Textarea } from "@/components/ui";
import { LEAD_ITEMS, LEAD_KEEP } from "@/lib/leads/leads";

const EMPTY = { name: "", phone: "", shop: "", industry: "", area: "", note: "" };

/** 관리 서비스 상담 신청서 (로그인 없이). open = 방침 시행일이 지났는지 (서버가 정함) */
export function LeadForm({ open, from }: { open: boolean; from: string }) {
  const [v, setV] = useState(EMPTY);
  const [agree, setAgree] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));

  if (!open) return <p className="rounded-card bg-subtle px-5 py-4 text-base text-body">{from}부터 신청할 수 있어요.</p>;
  if (state === "done") return <p className="rounded-card bg-subtle px-5 py-4 text-base font-semibold text-ink" role="status">신청이 접수됐어요. 적어 주신 연락처로 연락드릴게요.</p>;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setState("sending");
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...v, agree }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (res.ok && data?.ok) return setState("done");
      setError(data?.message ?? "신청하지 못했어요. 다시 시도해 주세요.");
    } catch {
      setError("인터넷 연결을 확인해 주세요.");
    }
    setState("idle");
  }

  const ready = v.name.trim() && v.phone.trim() && v.shop.trim() && v.industry.trim() && v.area.trim() && agree;
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="가게 이름" htmlFor="lead-shop" required>
          <Input id="lead-shop" value={v.shop} onChange={set("shop")} maxLength={40} autoComplete="organization" />
        </FormField>
        <FormField label="업종" htmlFor="lead-industry" required>
          <Input id="lead-industry" value={v.industry} onChange={set("industry")} maxLength={20} placeholder="예) 카페" />
        </FormField>
        <FormField label="지역" htmlFor="lead-area" required>
          <Input id="lead-area" value={v.area} onChange={set("area")} maxLength={40} placeholder="예) 부산 해운대구" />
        </FormField>
        <FormField label="성함" htmlFor="lead-name" required>
          <Input id="lead-name" value={v.name} onChange={set("name")} maxLength={30} autoComplete="name" />
        </FormField>
        <FormField label="연락처" htmlFor="lead-phone" required className="sm:col-span-2">
          <Input id="lead-phone" value={v.phone} onChange={set("phone")} maxLength={20} inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" />
        </FormField>
      </div>
      <FormField label="문의 내용" htmlFor="lead-note">
        <Textarea id="lead-note" value={v.note} onChange={set("note")} maxLength={400} rows={3} />
      </FormField>
      <Checkbox
        id="lead-agree"
        checked={agree}
        onChange={(e) => setAgree(e.target.checked)}
        label="[필수] 개인정보 수집·이용 동의"
        description={
          <>
            {LEAD_ITEMS}을 상담 연락에 씁니다. 보관: {LEAD_KEEP}.{" "}
            <Link href="/privacy" className="underline">
              개인정보처리방침
            </Link>
          </>
        }
      />
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block size="lg" disabled={!ready} loading={state === "sending"}>
        상담 신청
      </Button>
    </form>
  );
}
