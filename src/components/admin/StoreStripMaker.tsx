"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { saveFiles } from "@/components/ui/saveFiles";
import { parseStores, STORES_MAX } from "@/lib/auto/storeInfo";

type Made = { name: string; url: string; blob: Blob } | { name: string; error: string };

/**
 * 관리자: 본사 시안 한 장 + 매장 목록 → 매장마다 아래 띠만 바꾼 매장판 (그림 비용 0원).
 * 시안은 맨 아래를 비워 두고 그린 것(만들기 + 판 "아래 로고 줄"을 켜고 그린 시안)이 가장 깔끔하고,
 * 아니면 포스터를 조금 줄여 위에 두고 띠를 새로 만든다.
 */
export function StoreStripMaker() {
  const [file, setFile] = useState<File | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [list, setList] = useState("");
  const [made, setMade] = useState<Made[]>([]);
  const [busy, setBusy] = useState(false);
  const stores = parseStores(list);

  useEffect(() => () => made.forEach((m) => "url" in m && URL.revokeObjectURL(m.url)), [made]);

  async function run() {
    if (!file || !stores.length) return;
    setBusy(true);
    setMade([]);
    // 매장마다 한 번씩 (서버 메모리 아끼려고 한 장씩)
    for (const s of stores) {
      const form = new FormData();
      form.set("file", file);
      form.set("store", [s.name, s.phone, s.address].join(" / "));
      if (logo) form.set("logo", logo);
      const res = await fetch("/api/admin/store-strip", { method: "POST", body: form }).catch(() => null);
      const next: Made = res?.ok ? await res.blob().then((blob) => ({ name: s.name, blob, url: URL.createObjectURL(blob) })) : { name: s.name, error: ((await res?.json().catch(() => null)) as { message?: string } | null)?.message ?? "다시 시도해 주세요." };
      setMade((all) => [...all, next]);
    }
    setBusy(false);
  }

  const done = made.filter((m): m is Extract<Made, { url: string }> => "url" in m);
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">본사 시안</h2>
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-label="본사 시안 그림" className="block text-base" />
        <label className="block space-y-1">
          <span className="text-sm text-muted">매장 로고 (선택, 모든 매장 같은 로고)</span>
          <input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} className="block text-base" />
        </label>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">매장 목록</h2>
        <p className="text-sm text-muted">한 줄에 한 곳 · 이름 / 전화 / 주소 (엑셀 세 칸 붙여 넣기도 돼요) · {STORES_MAX}곳까지</p>
        <Textarea value={list} onChange={(e) => setList(e.target.value)} rows={6} aria-label="매장 목록" placeholder={"서면점 / 051-000-0000 / 부산 부산진구 …\n해운대점 / 051-000-0000 / 부산 해운대구 …"} />
        <Button onClick={run} disabled={busy || !file || !stores.length}>
          {busy ? `만드는 중 ${made.length}/${stores.length}` : `매장판 ${stores.length}장 만들기`}
        </Button>
      </section>
      {made.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold">매장판</h2>
            {done.length > 0 && !busy && (
              <Button variant="secondary" size="sm" onClick={() => void saveFiles(done.map((m) => ({ blob: m.blob, name: `${m.name}.jpg` })))}>
                {done.length}장 다운로드
              </Button>
            )}
          </div>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {made.map((m, i) => (
              <li key={`${m.name}-${i}`} className="space-y-1">
                {"url" in m ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 화면에서 만든 그림 미리 보기
                  <img src={m.url} alt={`${m.name} 매장판`} className="w-full rounded-print shadow-object" />
                ) : (
                  <p className="text-sm text-danger">{m.error}</p>
                )}
                <p className="text-sm font-semibold">{m.name}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
