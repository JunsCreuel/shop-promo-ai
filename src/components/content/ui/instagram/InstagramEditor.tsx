"use client";

import { useId, useMemo } from "react";
import { Button, Card, CopyButton, FormField, Input, Textarea } from "@/components/ui";
import type { AiRunMode, InstagramTopic } from "@/lib/ai/types";
import { INSTAGRAM_CAPTION_MAX, buildInstagramCaption, formatHashtags, parseHashtagInput } from "../../lib/captions";
import type { NoticeForm } from "../../lib/postSchemas";
import { TOPIC_LABELS } from "../../lib/topics";
import type { ClientPost, ContentShop } from "../../lib/types";
import { ChoiceCards } from "../ChoiceCards";
import { CopyBlock } from "../CopyBlock";
import { ResultNotes } from "../GenerateControls";
import { PrePublishCheck, type CheckItem } from "../PrePublishCheck";
import { PhotoSuggestionList } from "./PhotoSuggestionList";

/** 편집 중인 인스타그램 글 */
export interface InstagramEditorState {
  topic: InstagramTopic;
  eventId: string;
  menuId: string;
  notice: NoticeForm | null;
  hook: string;
  body: string;
  bookingGuide: string;
  /** "#태그 #태그" 처럼 원장님이 고치는 글 */
  hashtagsText: string;
  imageText: string[];
  chosenImageText: string;
  photoSuggestions: Array<{ photoId: string; description: string }>;
  /** AI 가 처음 쓴 글 (올리기 전 검사에서 "원장님이 고친 글"을 구분) */
  original: { hook: string; body: string; bookingGuide: string; imageText: string };
  generationId: string | null;
  missingInfo: string[];
  notApplied: string;
  warnings: string[];
  mode?: AiRunMode;
}

/** 저장 API 에 보낼 content */
export function editorToContent(state: InstagramEditorState) {
  return {
    topic: state.topic,
    eventId: state.topic === "eventPromo" ? state.eventId : "",
    menuId: state.topic === "menuSpotlight" ? state.menuId : "",
    notice: state.topic === "notice" ? state.notice : null,
    hook: state.hook,
    body: state.body,
    bookingGuide: state.bookingGuide,
    hashtags: parseHashtagInput(state.hashtagsText),
    imageText: state.imageText,
    chosenImageText: state.chosenImageText,
    photoSuggestions: state.photoSuggestions,
  };
}

export function InstagramEditor({
  shop,
  state,
  onChange,
  onSave,
  saving,
  postId,
}: {
  shop: ContentShop;
  state: InstagramEditorState;
  onChange: (next: InstagramEditorState) => void;
  /** 초안 저장 (저장한 글을 돌려준다, 실패면 null) */
  onSave: () => Promise<ClientPost | null>;
  saving: boolean;
  /** 이미 저장한 글이면 그 id */
  postId: string | null;
}) {
  const id = useId();
  const hashtags = useMemo(() => parseHashtagInput(state.hashtagsText), [state.hashtagsText]);
  const caption = useMemo(() => buildInstagramCaption(shop, { ...editorToContent(state), hashtags }), [shop, state, hashtags]);
  const set = (patch: Partial<InstagramEditorState>) => onChange({ ...state, ...patch });
  const src = (now: string, before: string): "ai" | "owner" => (now === before ? "ai" : "owner");

  const checkItems: CheckItem[] = [
    { path: "hook", label: "첫 줄", text: state.hook, source: src(state.hook, state.original.hook) },
    { path: "body", label: "본문", text: state.body, source: src(state.body, state.original.body) },
    { path: "bookingGuide", label: "예약 안내", text: state.bookingGuide, source: src(state.bookingGuide, state.original.bookingGuide) },
    { path: "imageText", label: "사진 위 문구", text: state.chosenImageText, source: src(state.chosenImageText, state.original.imageText) },
    ...hashtags.map((tag, i) => ({ path: `hashtags[${i}]`, label: "해시태그", text: tag, source: "ai" as const })),
  ];

  return (
    <Card title={`${TOPIC_LABELS[state.topic]} 게시물 초안`} description="마음에 안 드는 부분은 바로 고쳐 쓰세요. 아래 캡션에 바로 반영돼요." className="scroll-mt-24">
      <div className="space-y-5" data-testid="instagram-editor">
        <ResultNotes mode={state.mode} warnings={state.warnings} missingInfo={state.missingInfo} notApplied={state.notApplied} />

        <FormField label="첫 줄" htmlFor={`${id}-hook`} help="피드에서 '더 보기'를 누르고 싶게 만드는 한 줄이에요." aside={`${state.hook.length}/25`}>
          <Input id={`${id}-hook`} value={state.hook} maxLength={80} onChange={(e) => set({ hook: e.target.value })} />
        </FormField>
        <FormField label="본문" htmlFor={`${id}-body`} aside={`${state.body.length}자`}>
          <Textarea id={`${id}-body`} rows={8} value={state.body} maxLength={2000} onChange={(e) => set({ body: e.target.value })} />
        </FormField>
        <FormField label="예약 안내" htmlFor={`${id}-booking`}>
          <Input id={`${id}-booking`} value={state.bookingGuide} maxLength={200} onChange={(e) => set({ bookingGuide: e.target.value })} />
        </FormField>
        <FormField label="해시태그" htmlFor={`${id}-tags`} help="띄어 쓰거나 쉼표로 나눠 주세요. '#'은 자동으로 붙어요." aside={`${hashtags.length}개`}>
          <Input id={`${id}-tags`} value={state.hashtagsText} maxLength={600} onChange={(e) => set({ hashtagsText: e.target.value })} />
        </FormField>

        {state.imageText.length > 0 && (
          <div className="space-y-2">
            <ChoiceCards
              name={`${id}-imagetext`}
              legend="사진 위에 올릴 짧은 문구"
              value={state.imageText.includes(state.chosenImageText) ? state.chosenImageText : ""}
              onChange={(v) => set({ chosenImageText: v })}
              choices={state.imageText.map((t) => ({ value: t, label: t }))}
            />
            <FormField label="고른 문구 고치기" htmlFor={`${id}-chosen`} aside={`${state.chosenImageText.length}/14`}>
              <Input id={`${id}-chosen`} value={state.chosenImageText} maxLength={40} onChange={(e) => set({ chosenImageText: e.target.value })} />
            </FormField>
          </div>
        )}

        <PhotoSuggestionList suggestions={state.photoSuggestions} photos={shop.photos} />

        <CopyBlock
          title="캡션 전체 (인스타그램에 붙여 넣기)"
          text={caption}
          copyLabel="캡션 복사"
          max={INSTAGRAM_CAPTION_MAX}
          testId="instagram-caption"
          hint="혜택·기간·가게 정보는 가게 정보에서 그대로 붙어요. 바꾸려면 가게 정보를 고쳐 주세요."
        />
        <div className="flex flex-wrap gap-2">
          <CopyButton text={formatHashtags(hashtags)} label="해시태그만 복사" size="md" />
          {state.chosenImageText && <CopyButton text={state.chosenImageText} label="사진 위 문구 복사" size="md" />}
        </div>

        <PrePublishCheck shopId={shop.id} surface="instagram" targetId={postId} ensureSaved={async () => (await onSave())?.id ?? null} items={checkItems} />

        <Button size="lg" block onClick={onSave} loading={saving} data-testid="save-draft">
          {postId ? "고친 내용 저장" : "초안 저장"}
        </Button>
      </div>
    </Card>
  );
}
