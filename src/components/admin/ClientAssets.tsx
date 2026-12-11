"use client";

import { useRef, useState } from "react";
import { ASSET_MAX, assetUrl, type AssetKind, type ClientAsset } from "@/lib/clients/assetKinds";

const TITLE: Record<AssetKind, string> = { logo: "로고", photo: "가게 사진" };

/** 관리 가게: 로고 · 가게 사진 올려 두기 (이 가게로 만들 때 + 판에서 눌러 넣음) */
export function ClientAssets({ id, initial }: { id: string; initial: ClientAsset[] }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<AssetKind | null>(null);
  const [error, setError] = useState("");
  const pick = { logo: useRef<HTMLInputElement>(null), photo: useRef<HTMLInputElement>(null) };

  async function upload(kind: AssetKind, files: FileList | null) {
    if (!files?.length) return;
    setBusy(kind);
    setError("");
    for (const f of Array.from(files)) {
      const form = new FormData();
      form.set("client", id);
      form.set("kind", kind);
      form.set("file", f);
      const res = await fetch("/api/clients/assets", { method: "POST", body: form }).catch(
        () => null,
      );
      const data = (await res?.json().catch(() => null)) as {
        asset?: ClientAsset;
        message?: string;
      } | null;
      if (!data?.asset) {
        setError(data?.message ?? "다시 시도해 주세요.");
        break;
      }
      setRows((r) => [...r, data.asset!]);
    }
    setBusy(null);
  }
  async function remove(a: ClientAsset) {
    const res = await fetch("/api/clients/assets", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client: id, id: a.id }),
    }).catch(() => null);
    if (res?.ok) setRows((r) => r.filter((x) => x.id !== a.id));
    else setError("다시 시도해 주세요.");
  }

  return (
    <div className="space-y-5">
      {(["logo", "photo"] as const).map((kind) => {
        const list = rows.filter((a) => a.kind === kind);
        return (
          <div key={kind} className="space-y-2">
            <p className="text-base font-semibold">
              {TITLE[kind]}{" "}
              <span className="text-sm font-normal text-muted">
                {list.length}/{ASSET_MAX[kind]}
              </span>
            </p>
            <ul className="flex flex-wrap gap-2">
              {list.map((a) => (
                <li key={a.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 저장소 그림 */}
                  <img
                    src={assetUrl(id, a.id)}
                    alt={TITLE[kind]}
                    className={`h-24 w-24 rounded-btn border border-line-soft ${kind === "logo" ? "bg-subtle object-contain p-2" : "object-cover"}`}
                  />
                  <button
                    type="button"
                    onClick={() => void remove(a)}
                    aria-label={`${TITLE[kind]} 지우기`}
                    className="press absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border border-line bg-white text-sm font-bold"
                  >
                    ×
                  </button>
                </li>
              ))}
              {list.length < ASSET_MAX[kind] && (
                <li>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => pick[kind].current?.click()}
                    className="press grid h-24 w-24 place-items-center rounded-btn border border-dashed border-line text-sm font-semibold text-muted hover:border-ink disabled:opacity-50"
                  >
                    {busy === kind ? "올리는 중" : "+ 올리기"}
                  </button>
                  <input
                    ref={pick[kind]}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={(e) => {
                      void upload(kind, e.target.files);
                      e.target.value = "";
                    }}
                  />
                </li>
              )}
            </ul>
          </div>
        );
      })}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
