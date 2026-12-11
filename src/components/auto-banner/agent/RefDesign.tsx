"use client";

import { useRef, useState } from "react";
import { shrinkForAi } from "../aiClient";
import { REF_PARTS, refWish, type RefLook } from "../refLook";
import { addWish } from "../wish";
import type { Account } from "../usage";

type State =
  | { status: "idle" }
  | { status: "reading"; src: string }
  | { status: "done"; src: string; look: RefLook }
  | { status: "fail"; src: string };

/** + 판 "참고 디자인": 그림을 올리면 PROMO 가 느낌을 읽어 보여 주고, "이 느낌으로"를 누르면 디자인 요청에 더한다 (그림 자체는 보내 그리지 않음) */
export function RefDesign({
  account,
  onLogin,
  wish,
  onWish,
}: {
  account: Account | null;
  onLogin?: () => void;
  wish: string;
  onWish: (wish: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [s, setS] = useState<State>({ status: "idle" });
  const line = s.status === "done" ? refWish(s.look) : "";
  const used = Boolean(line) && wish.split("\n").includes(line);

  async function read(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    const src = URL.createObjectURL(file);
    setS({ status: "reading", src });
    try {
      const image = await shrinkForAi(file);
      const res = await fetch("/api/auto/ref-look", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image }),
      });
      const data = (await res.json().catch(() => null)) as { look?: RefLook | null } | null;
      setS(data?.look ? { status: "done", src, look: data.look } : { status: "fail", src });
    } catch {
      setS({ status: "fail", src });
    }
  }
  function remove() {
    if (s.status !== "idle") URL.revokeObjectURL(s.src);
    if (used)
      onWish(
        wish
          .split("\n")
          .filter((l) => l !== line)
          .join("\n"),
      );
    setS({ status: "idle" });
  }

  return (
    <div>
      {s.status === "idle" ? (
        <button
          type="button"
          onClick={() => (account ? fileRef.current?.click() : onLogin?.())}
          className="press flex h-20 w-16 items-center justify-center rounded-btn border border-dashed border-line text-2xl text-muted hover:border-ink"
          aria-label="참고 디자인 올리기"
        >
          +
        </button>
      ) : (
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- 사장님이 올린 참고 그림 (이 기기에서만) */}
          <img
            src={s.src}
            alt="참고 디자인"
            className="h-28 w-20 shrink-0 rounded-print object-cover"
          />
          <div className="min-w-0 flex-1 text-sm">
            {s.status === "reading" && (
              <p className="flex items-center gap-2 text-body" role="status">
                <span
                  className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-ink"
                  aria-hidden
                />
                PROMO가 디자인을 읽는 중…
              </p>
            )}
            {s.status === "fail" && (
              <p className="text-danger" role="alert">
                디자인을 읽지 못했어요. 다른 그림으로 다시 시도해 주세요.
              </p>
            )}
            {s.status === "done" && (
              <dl className="space-y-1">
                {REF_PARTS.filter(([k]) => s.look[k]).map(([k, label]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="w-12 shrink-0 text-muted">{label}</dt>
                    <dd className="break-keep text-ink">{s.look[k]}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {s.status === "done" && (
                <button
                  type="button"
                  disabled={used}
                  onClick={() => onWish(addWish(wish, line))}
                  className="press inline-flex h-11 items-center rounded-btn bg-ink px-4 font-semibold text-white disabled:opacity-40"
                >
                  {used ? "반영됨" : "이 느낌으로"}
                </button>
              )}
              <button
                type="button"
                onClick={remove}
                className="press inline-flex h-11 items-center rounded-btn border border-line bg-white px-4 font-semibold text-ink hover:border-ink"
              >
                빼기
              </button>
            </div>
          </div>
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
