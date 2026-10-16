"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Button, Card, FormField, Input, Select, Textarea } from "@/components/ui";
import type { AiRunMode, QuotaRemaining } from "@/lib/ai/types";
import type { PlaceData, PlaceRequest } from "@/lib/types/api";
import { buildPlaceNewsBody } from "../../lib/captions";
import { DISPLAY_LIMITS } from "../../lib/labels";
import { toNoticeForm } from "../../lib/notice";
import type { NoticeForm } from "../../lib/postSchemas";
import { eventUsability } from "../../lib/topics";
import type { ClientPost, ClientPostOf, ContentShop } from "../../lib/types";
import { AiErrorNotice } from "../AiErrorNotice";
import { ChoiceCards } from "../ChoiceCards";
import { CopyBlock } from "../CopyBlock";
import { GenerateBar, OwnerRequestField, ResultNotes } from "../GenerateControls";
import { useAiCall, useDraftSaver } from "../hooks";
import { EMPTY_NOTICE, NoticeFields, toNotice, type NoticeDraft } from "../NoticeFields";
import { PrePublishCheck } from "../PrePublishCheck";

interface NewsState {
  newsTopic: "event" | "notice";
  eventId: string;
  notice: NoticeForm | null;
  title: string;
  body: string;
  original: { title: string; body: string };
  generationId: string | null;
  missingInfo: string[];
  notApplied: string;
  warnings: string[];
  mode?: AiRunMode;
}

function fromPost(post: ClientPostOf<"placeNews"> | undefined): NewsState | null {
  if (!post) return null;
  const c = post.content;
  const notice = toNoticeForm(c.notice);
  return {
    newsTopic: c.newsTopic,
    eventId: c.eventId,
    notice,
    title: c.title,
    body: c.body,
    original: post.generationId ? { title: c.title, body: c.body } : { title: "", body: "" },
    generationId: post.generationId,
    missingInfo: [],
    notApplied: "",
    warnings: [],
  };
}

/** 플레이스 소식 글 (P5 news): 이벤트나 공지 하나를 소식으로. 혜택·기간·날짜는 본문 아래에 데이터로 붙는다. */
export function PlaceNewsPanel({
  shop,
  today,
  quota,
  onResult,
  onSaved,
  initialPost,
}: {
  shop: ContentShop;
  today: string;
  quota: QuotaRemaining | null;
  onResult: (result: { remaining: QuotaRemaining | null }) => void;
  onSaved: (post: ClientPost) => void;
  initialPost?: ClientPostOf<"placeNews">;
}) {
  const id = useId();
  const usableEvents = shop.events.filter((e) => eventUsability(e, today).usable);
  const [newsTopic, setNewsTopic] = useState<"event" | "notice">(usableEvents.length > 0 ? "event" : "notice");
  const [eventId, setEventId] = useState(usableEvents[0]?.id ?? "");
  const [notice, setNotice] = useState<NoticeDraft>(EMPTY_NOTICE);
  const [noticeError, setNoticeError] = useState<string>();
  const [ownerRequest, setOwnerRequest] = useState("");
  const [state, setState] = useState<NewsState | null>(fromPost(initialPost));
  const ai = useAiCall<PlaceData>("/api/ai/place");
  const saver = useDraftSaver(shop.id, "placeNews", onSaved, initialPost?.id ?? null);
  const resultRef = useRef<HTMLDivElement>(null);

  const fullBody = useMemo(
    () => (state ? buildPlaceNewsBody(shop, { body: state.body, newsTopic: state.newsTopic, eventId: state.eventId, notice: state.notice }) : ""),
    [shop, state],
  );

  async function generate() {
    let confirmed: NoticeForm | null = null;
    if (newsTopic === "notice") {
      const checked = toNotice(notice);
      if (!checked.ok) return setNoticeError(checked.message);
      setNoticeError(undefined);
      confirmed = checked.notice;
    }
    const body: PlaceRequest = {
      shopId: shop.id,
      mode: "news",
      newsTopic,
      eventId: newsTopic === "event" ? eventId : undefined,
      notice: confirmed ?? undefined,
      ownerRequest: ownerRequest.trim() || undefined,
    };
    const result = await ai.run(body);
    onResult(result);
    if (!result.ok || result.data.mode !== "news") return;
    const d = result.data.draft;
    setState({
      newsTopic,
      eventId: newsTopic === "event" ? eventId : "",
      notice: confirmed,
      title: d.title,
      body: d.body,
      original: { title: d.title, body: d.body },
      generationId: result.generationId,
      missingInfo: d.missingInfo,
      notApplied: d.notApplied,
      warnings: result.warnings,
      mode: result.mode,
    });
    saver.setPostId(result.data.postId);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const ready = newsTopic === "notice" || eventId !== "";
  const saveNow = () =>
    state
      ? saver.save({ newsTopic: state.newsTopic, eventId: state.eventId, notice: state.notice, title: state.title, body: state.body }, state.generationId)
      : Promise.resolve(null);

  return (
    <div className="space-y-5">
      <Card title="플레이스 소식" description="이벤트나 공지를 플레이스 '소식'으로 올리는 글이에요. 혜택·조건·기간·날짜는 가게 정보 그대로 본문 아래에 붙어요.">
        <div className="space-y-5">
          <ChoiceCards
            name={`${id}-topic`}
            legend="무엇을 알릴까요?"
            value={newsTopic}
            onChange={setNewsTopic}
            choices={[
              {
                value: "event",
                label: "이벤트",
                description: "진행 중인 이벤트를 알려요",
                disabled: usableEvents.length === 0,
                disabledReason: "가게 정보 > 이벤트에 혜택과 기간이 있는 이벤트를 넣어 주세요.",
              },
              { value: "notice", label: "공지", description: "휴무·영업시간 변경을 알려요" },
            ]}
          />
          {newsTopic === "event" && usableEvents.length > 0 && (
            <FormField label="알릴 이벤트" htmlFor={`${id}-event`}>
              <Select id={`${id}-event`} value={eventId} onChange={(e) => setEventId(e.target.value)}>
                {shop.events.map((e) => {
                  const u = eventUsability(e, today);
                  return (
                    <option key={e.id} value={e.id} disabled={!u.usable}>
                      {e.title}
                      {u.usable ? "" : ` (${u.reason})`}
                    </option>
                  );
                })}
              </Select>
            </FormField>
          )}
          {newsTopic === "notice" && <NoticeFields value={notice} onChange={setNotice} error={noticeError} />}
          <OwnerRequestField value={ownerRequest} onChange={setOwnerRequest} />
          <GenerateBar label="소식 글 만들기" loading={ai.loading} disabled={!ready} quota={quota} onClick={generate} hasResult={state !== null} />
          {ai.failure && <AiErrorNotice failure={ai.failure} />}
        </div>
      </Card>

      <div ref={resultRef} className="scroll-mt-24">
        {state && (
          <Card title="소식 글 초안" description="고쳐 쓰면 아래 복사할 글에 바로 반영돼요.">
            <div className="space-y-5" data-testid="place-news-editor">
              <ResultNotes mode={state.mode} warnings={state.warnings} missingInfo={state.missingInfo} notApplied={state.notApplied} />
              <FormField label="제목" htmlFor={`${id}-title`} aside={`${state.title.length}/${DISPLAY_LIMITS.placeNewsTitle}`}>
                <Input id={`${id}-title`} value={state.title} maxLength={100} onChange={(e) => setState({ ...state, title: e.target.value })} />
              </FormField>
              <FormField label="본문" htmlFor={`${id}-body`} aside={`${state.body.length}/${DISPLAY_LIMITS.placeNewsBody}`}>
                <Textarea id={`${id}-body`} rows={8} maxLength={3000} value={state.body} onChange={(e) => setState({ ...state, body: e.target.value })} />
              </FormField>

              <CopyBlock title="소식 제목" text={state.title} copyLabel="제목 복사" max={DISPLAY_LIMITS.placeNewsTitle} />
              <CopyBlock
                title="소식 본문 (혜택·기간 안내 포함)"
                text={fullBody}
                copyLabel="본문 복사"
                testId="place-news-body"
                hint="아래쪽 안내는 가게 정보에서 그대로 붙어요."
              />

              <PrePublishCheck
                shopId={shop.id}
                surface="place"
                targetId={saver.postId}
                ensureSaved={async () => (await saveNow())?.id ?? null}
                items={[
                  { path: "title", label: "제목", text: state.title, source: state.title === state.original.title ? "ai" : "owner" },
                  { path: "body", label: "본문", text: state.body, source: state.body === state.original.body ? "ai" : "owner" },
                ]}
              />
              <Button
                size="lg"
                block
                loading={saver.saving}
                data-testid="save-draft"
                onClick={saveNow}
              >
                {saver.postId ? "고친 내용 저장" : "초안 저장"}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
