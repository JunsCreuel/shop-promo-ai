"use client";

import { useRef, useState } from "react";
import { Card, Checkbox, Select, FormField } from "@/components/ui";
import type { InstagramTopic, QuotaRemaining } from "@/lib/ai/types";
import type { InstagramData, InstagramRequest } from "@/lib/types/api";
import { listPostsRequest } from "../../api";
import { formatHashtags } from "../../lib/captions";
import { BENEFIT_TYPE_LABELS } from "../../lib/labels";
import { eventUsability, INSTAGRAM_TOPICS, menuUsability, topicAvailability, topicTarget } from "../../lib/topics";
import type { ClientPost, ClientPostOf, ContentShop } from "../../lib/types";
import { AiErrorNotice } from "../AiErrorNotice";
import { ChoiceCards } from "../ChoiceCards";
import { DraftList } from "../DraftList";
import { GenerateBar, OwnerRequestField } from "../GenerateControls";
import { useAiCall, useDraftSaver, usePostList, useQuota } from "../hooks";
import { toNoticeForm } from "../../lib/notice";
import { EMPTY_NOTICE, NoticeFields, toNotice, type NoticeDraft } from "../NoticeFields";
import { InstagramEditor, editorToContent, type InstagramEditorState } from "./InstagramEditor";

export interface InstagramPrefill {
  topic?: InstagramTopic;
  eventId?: string;
  menuId?: string;
  request?: string;
}

/**
 * 인스타그램 게시물 만들기 (P4): 주제 고르기 → 대상 고르기 → 만들기 → 고치기·복사·저장.
 * 근거 데이터가 없는 주제는 고를 수 없게 하고 무엇을 넣으면 되는지 알려 준다.
 */
export function InstagramStudio({
  shop,
  today,
  actor,
  initialQuota,
  initialPosts,
  prefill,
}: {
  shop: ContentShop;
  today: string;
  actor: "owner" | "manager";
  initialQuota: QuotaRemaining | null;
  initialPosts: ClientPost[];
  prefill?: InstagramPrefill;
}) {
  const availability = topicAvailability(shop, today);
  const firstUsable = (prefill?.topic && availability[prefill.topic].usable ? prefill.topic : null) ?? "";
  const usableEvents = shop.events.filter((e) => eventUsability(e, today).usable);
  const usableMenus = shop.menus.filter((m) => menuUsability(m).usable);

  const [topic, setTopic] = useState<InstagramTopic | "">(firstUsable);
  const [eventId, setEventId] = useState(prefill?.eventId && usableEvents.some((e) => e.id === prefill.eventId) ? prefill.eventId : (usableEvents[0]?.id ?? ""));
  const [menuId, setMenuId] = useState(
    prefill?.menuId && usableMenus.some((m) => m.id === prefill.menuId) ? prefill.menuId : (usableMenus.find((m) => m.isSignature)?.id ?? usableMenus[0]?.id ?? ""),
  );
  const [notice, setNotice] = useState<NoticeDraft>(EMPTY_NOTICE);
  const [noticeError, setNoticeError] = useState<string>();
  const [ownerRequest, setOwnerRequest] = useState(prefill?.request ?? "");
  const [noEmoji, setNoEmoji] = useState(false);
  const [editor, setEditor] = useState<InstagramEditorState | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const ai = useAiCall<InstagramData>("/api/ai/instagram");
  const { quota, updateFrom } = useQuota(shop.id, "P4", actor, initialQuota);
  const list = usePostList(initialPosts);
  const saver = useDraftSaver(shop.id, "instagram", list.upsert);

  const target = topic ? topicTarget(topic) : "none";

  async function generate() {
    if (!topic) return;
    let confirmedNotice = null;
    if (target === "notice") {
      const checked = toNotice(notice);
      if (!checked.ok) return setNoticeError(checked.message);
      setNoticeError(undefined);
      confirmedNotice = checked.notice;
    }
    const body: InstagramRequest = {
      shopId: shop.id,
      topic,
      eventId: target === "event" ? eventId : undefined,
      menuId: target === "menu" ? menuId : undefined,
      notice: confirmedNotice ?? undefined,
      emojiPolicy: noEmoji ? "none" : "light",
      hashtagCount: 5,
      ownerRequest: ownerRequest.trim() || undefined,
    };
    const result = await ai.run(body);
    updateFrom(result);
    if (!result.ok) return;

    const d = result.data.draft;
    setEditor({
      topic,
      eventId: target === "event" ? eventId : "",
      menuId: target === "menu" ? menuId : "",
      notice: confirmedNotice,
      hook: d.hook,
      body: d.body,
      bookingGuide: d.bookingGuide,
      hashtagsText: formatHashtags(d.hashtags),
      imageText: d.imageText,
      chosenImageText: d.imageText[0] ?? "",
      photoSuggestions: d.photoSuggestions,
      original: { hook: d.hook, body: d.body, bookingGuide: d.bookingGuide, imageText: d.imageText[0] ?? "" },
      generationId: result.generationId,
      missingInfo: d.missingInfo,
      notApplied: d.notApplied,
      warnings: result.warnings,
      mode: result.mode,
    });
    // AI 가 초안을 이미 저장했으면 그 글을 고치고, 목록도 새로 받는다
    saver.setPostId(result.data.postId);
    if (result.data.postId) {
      const fresh = await listPostsRequest(shop.id, "instagram");
      if (fresh.ok) fresh.posts.forEach((p) => p.id === result.data.postId && list.upsert(p));
    }
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function editDraft(post: ClientPost) {
    if (post.kind !== "instagram") return;
    const c = (post as ClientPostOf<"instagram">).content;
    setEditor({
      topic: c.topic,
      eventId: c.eventId,
      menuId: c.menuId,
      notice: toNoticeForm(c.notice),
      hook: c.hook,
      body: c.body,
      bookingGuide: c.bookingGuide,
      hashtagsText: formatHashtags(c.hashtags),
      imageText: c.imageText,
      chosenImageText: c.chosenImageText,
      photoSuggestions: c.photoSuggestions,
      original: post.generationId ? { hook: c.hook, body: c.body, bookingGuide: c.bookingGuide, imageText: c.chosenImageText } : { hook: "", body: "", bookingGuide: "", imageText: "" },
      generationId: post.generationId,
      missingInfo: [],
      notApplied: "",
      warnings: [],
    });
    saver.setPostId(post.id);
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const ready = topic !== "" && (target !== "event" || eventId !== "") && (target !== "menu" || menuId !== "");

  return (
    <div className="space-y-5">
      <Card title="1. 어떤 글을 올릴까요?">
        <div className="space-y-5">
          <ChoiceCards
            name="instagram-topic"
            legend="주제"
            testId="topic-picker"
            value={topic}
            onChange={setTopic}
            choices={INSTAGRAM_TOPICS.map((t) => ({
              value: t.id,
              label: t.label,
              description: t.description,
              disabled: !availability[t.id].usable,
              disabledReason: availability[t.id].reason,
            }))}
          />

          {target === "event" && (
            <FormField label="홍보할 이벤트" htmlFor="ig-event" help="혜택과 기간은 가게 정보에 적힌 그대로 글 아래에 붙어요.">
              <Select id="ig-event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                {shop.events.map((e) => {
                  const u = eventUsability(e, today);
                  return (
                    <option key={e.id} value={e.id} disabled={!u.usable}>
                      {e.title} · {BENEFIT_TYPE_LABELS[e.benefitType]}
                      {u.usable ? "" : ` (${u.reason})`}
                    </option>
                  );
                })}
              </Select>
            </FormField>
          )}

          {target === "menu" && (
            <FormField label="소개할 메뉴" htmlFor="ig-menu" help="메뉴 설명에 있는 내용으로만 써요. 설명이 없는 메뉴는 고를 수 없어요.">
              <Select id="ig-menu" value={menuId} onChange={(e) => setMenuId(e.target.value)}>
                {shop.menus.map((m) => (
                  <option key={m.id} value={m.id} disabled={!m.hasDescription}>
                    {m.name}
                    {m.isSignature ? " (대표 메뉴)" : ""}
                    {m.hasDescription ? "" : " (설명 없음)"}
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          {target === "notice" && <NoticeFields value={notice} onChange={setNotice} error={noticeError} />}
        </div>
      </Card>

      <Card title="2. 원하는 점이 있나요? (선택)">
        <div className="space-y-4">
          <OwnerRequestField value={ownerRequest} onChange={setOwnerRequest} placeholder="예: 퇴근길에 들르기 좋다는 점을 강조해 주세요" />
          <Checkbox id="ig-no-emoji" label="이모지 없이 써 주세요" checked={noEmoji} onChange={(e) => setNoEmoji(e.target.checked)} />
          <GenerateBar label="게시물 글 만들기" loading={ai.loading} disabled={!ready} quota={quota} onClick={generate} hasResult={editor !== null} />
          {ai.failure && <AiErrorNotice failure={ai.failure} />}
        </div>
      </Card>

      <div ref={editorRef}>
        {editor && (
          <InstagramEditor
            shop={shop}
            state={editor}
            onChange={setEditor}
            saving={saver.saving}
            postId={saver.postId}
            onSave={() => saver.save(editorToContent(editor), editor.generationId)}
          />
        )}
      </div>

      <DraftList
        shopId={shop.id}
        posts={list.posts}
        canEdit
        onChanged={list.replace}
        onRemoved={(id) => {
          list.remove(id);
          if (saver.postId === id) saver.setPostId(null);
        }}
        onEdit={editDraft}
        title="저장한 인스타그램 초안"
      />
    </div>
  );
}
