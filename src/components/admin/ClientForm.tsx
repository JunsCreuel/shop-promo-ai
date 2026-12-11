"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, FormField, Input, Textarea } from "@/components/ui";
import {
  CLIENT_MAX,
  EMPTY_CLIENT,
  type ClientField,
  type ClientInput,
} from "@/lib/clients/clients";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";

const LINES: Array<{ k: ClientField; label: string; placeholder?: string; area?: boolean }> = [
  { k: "name", label: "가게 이름" },
  { k: "area", label: "지역", placeholder: "예) 부산 해운대구" },
  { k: "phone", label: "전화" },
  { k: "address", label: "주소" },
  { k: "colors", label: "대표 색", placeholder: "예) 남색, 크림" },
  { k: "tone", label: "느낌 · 말투", placeholder: "예) 단정하고 따뜻하게" },
  { k: "menu", label: "메뉴 · 가격", placeholder: "줄마다 하나", area: true },
  { k: "note", label: "메모", area: true },
];
// 꽃집 · 옷가게·소품처럼 안쪽 값이 같은 칸은 이름을 이어 한 줄로
const INDUSTRIES = [
  ...INDUSTRY_TILES.reduce(
    (m, t) => m.set(t.id, m.has(t.id) ? `${m.get(t.id)} / ${t.label}` : t.label),
    new Map<string, string>(),
  ).entries(),
];

/** 관리 가게 기억 칸 (새 가게 · 고치기) */
export function ClientForm({ id, initial = EMPTY_CLIENT }: { id?: string; initial?: ClientInput }) {
  const router = useRouter();
  const [v, setV] = useState<ClientInput>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const set = (k: ClientField) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setState("idle");
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setState("saving");
    const res = await fetch("/api/clients", {
      method: id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(id ? { ...v, id } : v),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      ok?: boolean;
      id?: string;
      message?: string;
    } | null;
    if (!res?.ok || !data?.ok) {
      setError(data?.message ?? "저장하지 못했어요.");
      return setState("idle");
    }
    if (!id && data.id) return router.push(`/admin/clients/${data.id}`);
    setState("saved");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="업종" htmlFor="client-industry">
          <select
            id="client-industry"
            value={v.industry}
            onChange={set("industry")}
            className="h-11 w-full rounded-btn border border-line bg-white px-3 text-base"
          >
            <option value="">고르기</option>
            {INDUSTRIES.map(([iid, label]) => (
              <option key={iid} value={iid}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        {LINES.map(({ k, label, placeholder, area }) => (
          <FormField
            key={k}
            label={label}
            htmlFor={`client-${k}`}
            required={k === "name"}
            className={area ? "sm:col-span-2" : undefined}
          >
            {area ? (
              <Textarea
                id={`client-${k}`}
                value={v[k]}
                onChange={set(k)}
                maxLength={CLIENT_MAX[k]}
                rows={4}
                placeholder={placeholder}
              />
            ) : (
              <Input
                id={`client-${k}`}
                value={v[k]}
                onChange={set(k)}
                maxLength={CLIENT_MAX[k]}
                placeholder={placeholder}
              />
            )}
          </FormField>
        ))}
      </div>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!v.name.trim()} loading={state === "saving"}>
        {state === "saved" ? "저장했어요" : id ? "저장" : "가게 추가"}
      </Button>
    </form>
  );
}
