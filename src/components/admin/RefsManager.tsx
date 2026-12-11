"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 상용 배너 레퍼런스 올리기·지우기 (관리자). 사진은 화면에서 긴 변 1280px JPG 로 줄여 올린다.
 * 업종 묶음·모양을 골라 두면 AI 검수가 비슷한 것 2장을 골라 비교 기준으로 쓴다.
 */

type Opt = { id: string; label: string };
type Ref = { id: string; group: string; shape: string; note: string; createdAt: string };

async function shrink(file: File, max = 1280): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 사진 비율로 모양 짐작 (고를 수 있게 기본값만) */
async function guessShape(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const r = img.naturalHeight / img.naturalWidth;
    return r >= 2 ? "tall" : r >= 1.2 ? "portrait" : r <= 0.8 ? "landscape" : "square";
  } catch {
    return "portrait";
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function RefsManager({ groups, shapes }: { groups: Opt[]; shapes: Opt[] }) {
  const [list, setList] = useState<Ref[] | null>(null);
  const [group, setGroup] = useState(groups[0].id);
  const [shape, setShape] = useState<string>("auto");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    const res = await fetch("/api/admin/refs").catch(() => null);
    const data = (await res?.json().catch(() => null)) as { refs?: Ref[] } | null;
    setList(data?.refs ?? []);
  }
  useEffect(() => {
    let alive = true;
    void fetch("/api/admin/refs")
      .then((r) => r.json())
      .then((d: { refs?: Ref[] }) => alive && setList(d.refs ?? []))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, []);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const all = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 20);
    let fail = 0;
    for (const [i, f] of all.entries()) {
      setBusy(`${i + 1} / ${all.length} 올리는 중…`);
      try {
        const image = await shrink(f);
        const s = shape === "auto" ? await guessShape(f) : shape;
        const res = await fetch("/api/admin/refs", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ image, group, shape: s, note }),
        });
        if (!res.ok) fail++;
      } catch {
        fail++;
      }
    }
    setBusy(fail ? `${fail}장은 올리지 못했어요.` : null);
    if (fileRef.current) fileRef.current.value = "";
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("이 레퍼런스를 지울까요?")) return;
    await fetch(`/api/admin/refs/${id}`, { method: "DELETE" }).catch(() => null);
    setList((l) => (l ?? []).filter((r) => r.id !== id));
  }

  const label = (opts: Opt[], id: string) => opts.find((o) => o.id === id)?.label ?? id;
  const shown = (list ?? []).filter((r) => !filter || r.group === filter);
  const select = "h-11 rounded-btn border border-line bg-white px-3 text-sm";

  return (
    <div className="space-y-8">
      <div className="space-y-3 rounded-card border border-line bg-white p-5">
        <div className="flex flex-wrap gap-2">
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            aria-label="업종 묶음"
            className={select}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
          <select
            value={shape}
            onChange={(e) => setShape(e.target.value)}
            aria-label="모양"
            className={select}
          >
            <option value="auto">모양 자동 (사진 비율)</option>
            {shapes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={80}
            placeholder="메모 (예: 가격표형, 오픈 이벤트)"
            aria-label="메모"
            className={`${select} min-w-[220px] flex-1`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={Boolean(busy && busy.includes("중"))}
            className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            사진 올리기 (여러 장)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => void upload(e.target.files)}
          />
          {busy && <span className="text-sm text-muted">{busy}</span>}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">{list ? `${shown.length}장` : "불러오는 중…"}</span>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="업종으로 거르기"
            className={select}
          >
            <option value="">전체 업종</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((r) => (
            <li key={r.id} className="space-y-1.5">
              <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-line-soft bg-subtle">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/admin/refs/${r.id}/image`}
                  alt=""
                  loading="lazy"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{label(groups, r.group)}</p>
                  <p className="truncate text-muted">
                    {label(shapes, r.shape)}
                    {r.note && ` · ${r.note}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(r.id)}
                  className="shrink-0 rounded px-1.5 py-0.5 text-muted hover:bg-subtle hover:text-danger"
                >
                  지우기
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
