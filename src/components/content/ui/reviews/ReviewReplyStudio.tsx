"use client";

import { useId, useRef, useState } from "react";
import { Badge, Button, Card, Checkbox, FormField, Notice, Textarea } from "@/components/ui";
import type { AiRunMode, QuotaRemaining } from "@/lib/ai/types";
import type { ReviewReplyData, ReviewReplyRequest } from "@/lib/types/api";
import { DISPLAY_LIMITS, SENTIMENT_LABELS } from "../../lib/labels";
import type { ClientPost, ClientPostOf, ContentShop } from "../../lib/types";
import { AiErrorNotice } from "../AiErrorNotice";
import { ChoiceCards } from "../ChoiceCards";
import { CopyBlock } from "../CopyBlock";
import { DraftList } from "../DraftList";
import { GenerateBar, OwnerRequestField, ResultNotes } from "../GenerateControls";
import { useAiCall, useDraftSaver, usePostList, useQuota } from "../hooks";
import { PrePublishCheck } from "../PrePublishCheck";

/** 리뷰 원문 입력 최대 글자 수 (서버도 1,000자로 자른다) */
const REVIEW_MAX = 1000;

interface ReplyState {
  reviewText: string;
  sentiment: "positive" | "mixed" | "negative";
  candidates: string[];
  chosenText: string;
  ownerNote: string;
  confirmed: boolean;
  generationId: string | null;
  notApplied: string;
  warnings: string[];
  mode?: AiRunMode;
}

/**
 * 플레이스 리뷰 답글 초안 (P10): 리뷰를 붙여 넣으면 답글 후보 2개.
 * 불만 리뷰는 원장님이 리뷰를 직접 읽었다고 확인해야 복사·"올렸어요"가 열린다 (서버도 다시 확인).
 */
export function ReviewReplyStudio({
  shop,
  actor,
  initialQuota,
  initialPosts,
}: {
  shop: ContentShop;
  actor: "owner" | "manager";
  initialQuota: QuotaRemaining | null;
  initialPosts: ClientPost[];
}) {
  const id = useId();
  const [reviewText, setReviewText] = useState("");
  const [ownerRequest, setOwnerRequest] = useState("");
  const [state, setState] = useState<ReplyState | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const ai = useAiCall<ReviewReplyData>("/api/ai/review-reply");
  const { quota, updateFrom } = useQuota(shop.id, "P10", actor, initialQuota);
  const list = usePostList(initialPosts);
  const saver = useDraftSaver(shop.id, "reviewReply", list.upsert);

  async function generate() {
    const text = reviewText.trim();
    if (!text) return;
    const body: ReviewReplyRequest = { shopId: shop.id, reviewText: text, ownerRequest: ownerRequest.trim() || undefined };
    const result = await ai.run(body);
    updateFrom(result);
    if (!result.ok) return;
    const d = result.data.draft;
    setState({
      reviewText: text,
      sentiment: d.sentiment,
      candidates: d.candidates,
      chosenText: d.candidates[0] ?? "",
      ownerNote: d.ownerNote,
      confirmed: false,
      generationId: result.generationId,
      notApplied: d.notApplied,
      warnings: result.warnings,
      mode: result.mode,
    });
    saver.setPostId(result.data.postId);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function openDraft(post: ClientPost) {
    if (post.kind !== "reviewReply") return;
    const c = (post as ClientPostOf<"reviewReply">).content;
    setState({
      reviewText: c.reviewText,
      sentiment: c.sentiment,
      candidates: c.candidates,
      chosenText: c.chosenText,
      ownerNote: c.ownerNote,
      confirmed: c.ownerReadConfirmed,
      generationId: post.generationId,
      notApplied: "",
      warnings: [],
    });
    saver.setPostId(post.id);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const saveNow = () =>
    state
      ? saver.save(
          {
            reviewText: state.reviewText,
            sentiment: state.sentiment,
            candidates: state.candidates,
            chosenText: state.chosenText,
            ownerNote: state.ownerNote,
            ownerReadConfirmed: state.confirmed,
          },
          state.generationId,
        )
      : Promise.resolve(null);

  const negative = state?.sentiment === "negative";
  const locked = negative && !state?.confirmed;
  const chosenValue = state && state.candidates.includes(state.chosenText) ? state.chosenText : "";

  return (
    <div className="space-y-5">
      <Card title="리뷰 붙여 넣기" description="네이버 플레이스에 달린 손님 리뷰를 그대로 붙여 넣어 주세요.">
        <div className="space-y-4">
          <FormField
            label="손님 리뷰"
            htmlFor={`${id}-review`}
            required
            help="손님 이름·전화번호는 지우고 붙여 넣어 주세요. 서버에서도 한 번 더 지워요."
            aside={`${reviewText.length}/${REVIEW_MAX}`}
          >
            <Textarea
              id={`${id}-review`}
              rows={5}
              maxLength={REVIEW_MAX}
              value={reviewText}
              placeholder="예: 원장님이 꼼꼼하게 상담해 주셔서 편하게 받았어요."
              onChange={(e) => setReviewText(e.target.value)}
            />
          </FormField>
          <OwnerRequestField value={ownerRequest} onChange={setOwnerRequest} placeholder="예: 더 짧게, 다음 방문을 권해 주세요" help="말투나 길이를 적어 주세요. 할인·보상 약속은 답글에 넣지 않아요." />
          <GenerateBar label="답글 초안 만들기" loading={ai.loading} disabled={!reviewText.trim()} quota={quota} onClick={generate} hasResult={state !== null} />
          {ai.failure && <AiErrorNotice failure={ai.failure} />}
        </div>
      </Card>

      <div ref={resultRef} className="scroll-mt-24">
        {state && (
          <Card title="답글 초안" description="하나를 고르고 필요하면 고쳐 쓰세요. 원장님이 확인한 뒤 직접 올려요.">
            <div className="space-y-5" data-testid="review-editor">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={negative ? "danger" : state.sentiment === "mixed" ? "warning" : "success"}>{SENTIMENT_LABELS[state.sentiment]}</Badge>
                {state.ownerNote && <span className="text-sm text-muted">{state.ownerNote}</span>}
              </div>
              <ResultNotes mode={state.mode} warnings={state.warnings} notApplied={state.notApplied} />

              {negative && (
                <Notice tone="danger" title="불만 리뷰예요. 올리기 전에 직접 확인해 주세요">
                  <p>리뷰를 한 번 더 읽어 보시고, 필요하면 손님께 먼저 연락해 주세요. 답글은 사과와 확인 약속 위주로 썼어요.</p>
                  <Checkbox
                    id={`${id}-confirm`}
                    className="mt-2"
                    label="리뷰 내용을 직접 읽고 확인했어요"
                    checked={state.confirmed}
                    onChange={(e) => setState({ ...state, confirmed: e.target.checked })}
                  />
                </Notice>
              )}

              <ChoiceCards
                name={`${id}-candidate`}
                legend="답글 후보"
                columns={1}
                value={chosenValue}
                onChange={(v) => setState({ ...state, chosenText: v })}
                choices={state.candidates.map((c, i) => ({ value: c, label: `${i + 1}번 답글`, description: c }))}
                testId="reply-candidates"
              />
              <FormField label="올릴 답글 고치기" htmlFor={`${id}-chosen`} aside={`${state.chosenText.length}/${DISPLAY_LIMITS.reviewReply}`}>
                <Textarea id={`${id}-chosen`} rows={4} maxLength={500} value={state.chosenText} onChange={(e) => setState({ ...state, chosenText: e.target.value })} />
              </FormField>

              <CopyBlock
                title="답글 (플레이스 리뷰 답글 칸에 붙여 넣기)"
                text={state.chosenText}
                copyLabel="답글 복사"
                disabled={locked || !state.chosenText.trim()}
                hint={locked ? "위에서 리뷰를 읽었다고 확인하면 복사할 수 있어요." : undefined}
                testId="reply-copy"
              />
              <PrePublishCheck
                shopId={shop.id}
                surface="reviewReply"
                targetId={saver.postId}
                ensureSaved={async () => (await saveNow())?.id ?? null}
                items={[{ path: "reply", label: "답글", text: state.chosenText, source: state.candidates.includes(state.chosenText) ? "ai" : "owner" }]}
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

      <DraftList
        shopId={shop.id}
        posts={list.posts}
        canEdit
        onChanged={list.replace}
        onRemoved={(postId) => {
          list.remove(postId);
          if (saver.postId === postId) saver.setPostId(null);
        }}
        onEdit={openDraft}
        title="저장한 리뷰 답글"
      />
    </div>
  );
}
