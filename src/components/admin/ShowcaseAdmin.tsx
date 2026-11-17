"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { INDUSTRIES } from "@/components/auto-banner/brief";
import { SHOWCASE_LABELS, UPLOAD_LONG_SIDE, cardCaption, type ShowcaseLabel } from "@/lib/showcase/kinds";
import type { ShowcaseItem } from "@/lib/showcase/store";

/**
 * 첫 화면 예시 띠 관리 (2026-11-17). 다운로드한 결과물 그림(배너·포스터·전단·카드뉴스)을 종류·업종과 함께 올리고,
 * 올린 예시를 첫 화면에 보이기·숨기기·지우기. 첫 화면은 1분 캐시라 바꾼 뒤 1분 안에 반영된다.
 * 첫 화면에는 여기서 올린 결과물 그림만 흐른다. 예전 행사 세트 카드는 목록에 "세트"로 남고 첫 화면에는 안 나온다.
 */

const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const FIELD = "h-11 rounded-btn border border-line bg-white px-3 text-base text-ink";

/** 그림 파일을 긴 변 UPLOAD_LONG_SIDE 이하 JPEG data URL 로 (인쇄 크기 파일은 수십 MB 라 그대로 못 보냄) */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, UPLOAD_LONG_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.9);
}

export function ShowcaseAdmin() {
  const [items, setItems] = useState<ShowcaseItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [label, setLabel] = useState<ShowcaseLabel>(SHOWCASE_LABELS[0]);
  const [industry, setIndustry] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(
    () =>
      fetch("/api/admin/showcase")
        .then((r) => r.json())
        .then((j: { ok?: boolean; items?: ShowcaseItem[]; message?: string }) => {
          if (!j.ok) return setMsg(j.message ?? "목록을 불러오지 못했어요.");
          setItems(j.items ?? []);
        })
        .catch(() => setMsg("목록을 불러오지 못했어요.")),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  async function upload() {
    if (!file) return;
    setBusy("upload");
    setMsg(null);
    try {
      const image = await shrink(file);
      const res = await fetch("/api/admin/showcase", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "design", label, industry, image }) });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !j.ok) return setMsg(j.message ?? "올리지 못했어요.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await load();
    } catch {
      setMsg("그림을 읽지 못했어요.");
    } finally {
      setBusy(null);
    }
  }

  async function act(id: string, method: "PATCH" | "DELETE", visible?: boolean) {
    if (method === "DELETE" && !window.confirm("이 예시를 지울까요? 그림도 함께 지워져요.")) return;
    setBusy(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/showcase/${id}`, { method, headers: { "Content-Type": "application/json" }, body: method === "PATCH" ? JSON.stringify({ visible }) : undefined });
      if (!res.ok) setMsg("바꾸지 못했어요.");
      await load();
    } finally {
      setBusy(null);
    }
  }

  const designs = items?.filter((x) => x.kind === "design") ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 rounded-card border border-line-soft bg-white p-4">
        <label className="flex flex-col gap-1 text-sm text-muted">
          결과물 그림
          <input ref={fileInput} type="file" accept="image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-base text-ink" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          종류
          <select value={label} onChange={(e) => setLabel(e.target.value as ShowcaseLabel)} className={FIELD}>
            {SHOWCASE_LABELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          업종
          <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={FIELD}>
            <option value="">표시 안 함</option>
            {INDUSTRIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <Button disabled={!file || busy === "upload"} onClick={() => void upload()}>
          {busy === "upload" ? "올리는 중…" : "첫 화면 예시로 올리기"}
        </Button>
      </div>

      {msg && (
        <p role="alert" className="text-sm text-red-600">
          {msg}
        </p>
      )}

      {!items ? (
        !msg && <p className="text-sm text-muted">불러오는 중…</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            첫 화면에 보이는 것 {designs.filter((x) => x.visible).length}개 · 전체 {items.length}개
          </p>
          {items.length === 0 ? (
            <p className="text-sm text-muted">올린 예시가 없어요.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {items.map((x) => {
                const design = x.kind === "design";
                const shown = design && x.visible;
                return (
                  <li key={x.id} className={`overflow-hidden rounded-card border border-line-soft bg-white ${shown ? "" : "opacity-50"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- Storage 공개 그림 */}
                    <img src={x.imageUrl} alt="" loading="lazy" className="aspect-[4/5] w-full bg-subtle object-contain" />
                    <div className="space-y-2 p-4 text-sm">
                      <p className="font-medium text-ink">{design ? cardCaption(x.label ?? "", x.industry ?? "") : `세트 · ${x.storeName ?? ""}`}</p>
                      {!design && <p className="line-clamp-2 text-body">{x.caption}</p>}
                      <p className="text-xs text-muted">
                        {when(x.createdAt)} · {design ? (x.visible ? "보이는 중" : "숨김") : "첫 화면에 안 나옴"}
                      </p>
                      <div className="flex gap-2 pt-1">
                        {design && (
                          <Button size="sm" variant="secondary" disabled={busy === x.id} onClick={() => void act(x.id, "PATCH", !x.visible)}>
                            {x.visible ? "숨기기" : "보이기"}
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" disabled={busy === x.id} onClick={() => void act(x.id, "DELETE")}>
                          지우기
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
