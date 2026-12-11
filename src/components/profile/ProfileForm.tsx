"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { PROFILE_MAX, type ShopProfile } from "@/lib/profile/types";

/** 마이페이지 가게 정보 (2026-11-22 결정 15): 저장하면 만들기·쿠폰·사진 포스터 화면에 미리 채워진다 */
export function ProfileForm({
  initial,
  personal = false,
}: {
  initial: ShopProfile;
  personal?: boolean;
}) {
  const [p, setP] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const set = (patch: Partial<ShopProfile>) => {
    setP((x) => ({ ...x, ...patch }));
    setState("idle");
  };

  async function save() {
    setState("saving");
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(p),
    }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
  }

  return (
    <form
      className="space-y-4 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm text-body">
          {personal ? "이름·활동명" : "가게 이름"}
        </span>
        <Input
          value={p.name}
          maxLength={PROFILE_MAX.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-body">전화</span>
        <Input
          value={p.phone}
          maxLength={PROFILE_MAX.phone}
          inputMode="tel"
          onChange={(e) => set({ phone: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-body">주소</span>
        <Input
          value={p.address}
          maxLength={PROFILE_MAX.address}
          onChange={(e) => set({ address: e.target.value })}
        />
      </label>
      <div className="flex items-center justify-end gap-3">
        {state === "saved" && (
          <span className="text-sm text-body" role="status">
            저장했어요
          </span>
        )}
        {state === "error" && (
          <span className="text-sm text-danger" role="alert">
            저장하지 못했어요. 다시 눌러 주세요.
          </span>
        )}
        <button
          type="submit"
          disabled={state === "saving"}
          className="press h-11 rounded-btn bg-ink px-5 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-40"
        >
          {state === "saving" ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}
