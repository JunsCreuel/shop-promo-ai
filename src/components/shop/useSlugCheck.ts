"use client";

import { useEffect, useState } from "react";
import { checkSlugRules } from "@/lib/shop/fields";
import { checkSlugRequest } from "./api";

/**
 * 가게 주소(slug) 입력을 보면서 "쓸 수 있는지"를 알려 주는 훅.
 * 규칙 검사는 바로, 중복 확인은 입력을 멈추고 0.4초 뒤 서버에 묻는다.
 */
export type SlugStatus =
  | { state: "idle"; message: "" }
  | { state: "checking"; message: string }
  | { state: "ok"; message: string }
  | { state: "bad"; message: string };

export function useSlugCheck(slug: string, shopId?: string, currentSlug?: string | null): SlugStatus {
  const [remote, setRemote] = useState<{ slug: string; available: boolean; message: string } | null>(null);
  const rules = slug ? checkSlugRules(slug) : null;
  const needsRemote = Boolean(slug && rules?.ok && slug !== currentSlug);

  useEffect(() => {
    if (!needsRemote) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await checkSlugRequest({ slug, shopId });
      if (cancelled) return;
      if (res.ok && res.check) setRemote(res.check);
      else setRemote({ slug, available: false, message: res.ok ? "확인하지 못했어요." : res.message });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, shopId, needsRemote]);

  if (!slug) return { state: "idle", message: "" };
  if (rules && !rules.ok) return { state: "bad", message: rules.message };
  if (slug === currentSlug) return { state: "ok", message: "지금 쓰고 있는 주소예요." };
  if (remote?.slug !== slug) return { state: "checking", message: "쓸 수 있는 주소인지 확인하고 있어요." };
  return remote.available ? { state: "ok", message: "쓸 수 있는 주소예요." } : { state: "bad", message: remote.message };
}

/** 가게 이름·동네로 추천 주소를 받아 오는 훅 (입력을 멈추고 0.6초 뒤) */
export function useSlugSuggestions(name: string, neighborhood: string, shopId?: string): string[] {
  const [result, setResult] = useState<{ key: string; suggestions: string[] }>({ key: "", suggestions: [] });
  const key = `${name.trim()}|${neighborhood.trim()}`;

  useEffect(() => {
    if (!name.trim()) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await checkSlugRequest({ name, neighborhood, shopId });
      if (!cancelled) setResult({ key, suggestions: res.ok ? res.suggestions : [] });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, name, neighborhood, shopId]);

  if (!name.trim()) return [];
  // 입력이 바뀌는 중에는 바로 전 추천을 그대로 보여 준다 (깜빡이지 않게)
  return result.suggestions;
}
