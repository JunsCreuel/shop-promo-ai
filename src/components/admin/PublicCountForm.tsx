"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

/** 첫 화면 누적 생성 횟수 — 관리자가 원가 기록 이전 분을 더함 (2026-12-02 대표) */
export function PublicCountForm({
  total,
  base,
  counted,
  manual,
}: {
  total: number;
  base: number;
  counted: number;
  manual: number;
}) {
  const [value, setValue] = useState(String(manual));
  const [shown, setShown] = useState(total);
  const [msg, setMsg] = useState("");
  async function save() {
    setMsg("");
    const res = await fetch("/api/admin/public-count", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ manual: Number(value) || 0 }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok && j.ok) {
      setShown(j.generated?.total ?? shown);
      setMsg("저장했어요");
    } else setMsg(j.message ?? "저장하지 못했어요");
  }
  return (
    <section className="space-y-3 rounded-card border border-line bg-white p-4">
      <h2 className="text-base font-bold">
        첫 화면 누적 생성 횟수 · {shown.toLocaleString("ko-KR")}장
      </h2>
      <p className="text-sm text-muted">
        원가 기록 {base.toLocaleString("ko-KR")} + 그 뒤 센 것 {counted.toLocaleString("ko-KR")} +
        더한 장수
      </p>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="더한 장수"
          className="max-w-[200px]"
        />
        <Button size="sm" onClick={save}>
          저장
        </Button>
        {msg && <span className="text-sm text-muted">{msg}</span>}
      </div>
    </section>
  );
}
