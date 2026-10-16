"use client";

import { useState } from "react";
import type { QuotaRemaining } from "@/lib/ai/types";
import { cn } from "@/lib/utils/cn";
import type { ClientPost, ClientPostOf, ContentShop } from "../../lib/types";
import { DraftList } from "../DraftList";
import { usePostList, useQuota } from "../hooks";
import { PlaceIntroPanel } from "./PlaceIntroPanel";
import { PlaceNewsPanel } from "./PlaceNewsPanel";

type Mode = "intro" | "news";

/**
 * 네이버 플레이스 글 (P5): 소개글·대표 키워드 / 소식 글.
 * 두 글은 같은 생성 횟수(플레이스 글)를 함께 쓴다.
 */
export function PlaceStudio({
  shop,
  today,
  actor,
  initialQuota,
  initialPosts,
}: {
  shop: ContentShop;
  today: string;
  actor: "owner" | "manager";
  initialQuota: QuotaRemaining | null;
  initialPosts: ClientPost[];
}) {
  const [mode, setMode] = useState<Mode>("intro");
  const [editing, setEditing] = useState<ClientPost | null>(null);
  const { quota, updateFrom } = useQuota(shop.id, "P5", actor, initialQuota);
  const list = usePostList(initialPosts);

  function edit(post: ClientPost) {
    if (post.kind !== "placeIntro" && post.kind !== "placeNews") return;
    setMode(post.kind === "placeIntro" ? "intro" : "news");
    setEditing(post);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const introPost = editing?.kind === "placeIntro" ? (editing as ClientPostOf<"placeIntro">) : undefined;
  const newsPost = editing?.kind === "placeNews" ? (editing as ClientPostOf<"placeNews">) : undefined;

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="플레이스 글 종류" className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
        {(
          [
            ["intro", "소개글·대표 키워드"],
            ["news", "소식 글"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              "min-h-11 rounded-lg px-3 text-[15px] font-semibold transition-colors",
              mode === value ? "bg-surface text-brand-800 shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div hidden={mode !== "intro"}>
        <PlaceIntroPanel
          key={introPost?.id ?? "new-intro"}
          shop={shop}
          quota={quota}
          onResult={updateFrom}
          onSaved={list.upsert}
          initialPost={introPost}
        />
      </div>
      <div hidden={mode !== "news"}>
        <PlaceNewsPanel
          key={newsPost?.id ?? "new-news"}
          shop={shop}
          today={today}
          quota={quota}
          onResult={updateFrom}
          onSaved={list.upsert}
          initialPost={newsPost}
        />
      </div>

      <DraftList
        shopId={shop.id}
        posts={list.posts}
        canEdit
        showKind
        onChanged={list.replace}
        onRemoved={(postId) => {
          list.remove(postId);
          if (editing?.id === postId) setEditing(null);
        }}
        onEdit={edit}
        title="저장한 플레이스 초안"
      />
    </div>
  );
}
