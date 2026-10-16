"use client";

import { useId, useRef, useState } from "react";
import { Button, ButtonLink, Card, CopyButton, FormField, Notice, Select } from "@/components/ui";
import type { AiRunMode, P6Idea, QuotaRemaining } from "@/lib/ai/types";
import type { EventIdeasData, EventIdeasRequest } from "@/lib/types/api";
import { nextYearMonth } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";
import { EVENT_DIRECTION_PRESETS } from "../../lib/labels";
import type { ClientPost, ClientPostOf, ContentShop } from "../../lib/types";
import { AiErrorNotice } from "../AiErrorNotice";
import { DraftList } from "../DraftList";
import { GenerateBar, OwnerRequestField, ResultNotes } from "../GenerateControls";
import { useAiCall, useDraftSaver, usePostList, useQuota } from "../hooks";
import { IdeaCard, ideaToText } from "./IdeaCard";

interface IdeasState {
  yearMonth: string;
  ideas: P6Idea[];
  chosenIndex: number | null;
  notApplied: string;
  warnings: string[];
  generationId: string | null;
  mode?: AiRunMode;
}

function monthLabel(yearMonth: string): string {
  return `${Number(yearMonth.slice(5, 7))}월`;
}

/**
 * 이벤트 아이디어 제안 (P6). 숫자(혜택 크기·기간)는 비운 3가지 안 → 원장님이 하나 고르고
 * 가게 정보 > 이벤트에 직접 등록한다. 혜택과 기간을 채우기 전에는 배너·게시물에 쓰이지 않는다.
 */
export function EventIdeasStudio({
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
  const id = useId();
  const thisMonth = today.slice(0, 7);
  const next = nextYearMonth(thisMonth);
  const monthOptions = [
    { value: next, label: `${monthLabel(next)} (다음 달)` },
    { value: nextYearMonth(next), label: `${monthLabel(nextYearMonth(next))} (다다음 달)` },
    { value: thisMonth, label: `${monthLabel(thisMonth)} (이번 달)` },
  ];
  const [yearMonth, setYearMonth] = useState(next);
  const [directions, setDirections] = useState<string[]>([]);
  const [ownerRequest, setOwnerRequest] = useState("");
  const [state, setState] = useState<IdeasState | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const ai = useAiCall<EventIdeasData>("/api/ai/events");
  const { quota, updateFrom } = useQuota(shop.id, "P6", actor, initialQuota);
  const list = usePostList(initialPosts);
  const saver = useDraftSaver(shop.id, "eventIdeas", list.upsert);

  function toggleDirection(d: string) {
    setDirections((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));
  }

  async function generate() {
    const request = [directions.length > 0 ? `원하는 방향: ${directions.join(", ")}` : "", ownerRequest.trim()].filter(Boolean).join(" / ");
    const body: EventIdeasRequest = { shopId: shop.id, yearMonth, ownerRequest: request || undefined };
    const result = await ai.run(body);
    updateFrom(result);
    if (!result.ok) return;
    setState({
      yearMonth,
      ideas: result.data.ideas.ideas,
      chosenIndex: null,
      notApplied: result.data.ideas.notApplied,
      warnings: result.warnings,
      generationId: result.generationId,
      mode: result.mode,
    });
    saver.setPostId(result.data.postId);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function openDraft(post: ClientPost) {
    if (post.kind !== "eventIdeas") return;
    const c = (post as ClientPostOf<"eventIdeas">).content;
    setState({ yearMonth: c.yearMonth, ideas: c.ideas, chosenIndex: c.chosenIndex, notApplied: "", warnings: [], generationId: post.generationId });
    saver.setPostId(post.id);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const chosen = state && state.chosenIndex !== null ? state.ideas[state.chosenIndex] : null;

  return (
    <div className="space-y-5">
      <Card title="어느 달 이벤트를 준비할까요?" description="이벤트는 미리 알려야 손님이 예약할 수 있어서 다음 달을 먼저 권해요.">
        <div className="space-y-5">
          <FormField label="이벤트 달" htmlFor={`${id}-month`}>
            <Select id={`${id}-month`} value={yearMonth} onChange={(e) => setYearMonth(e.target.value)} options={monthOptions} />
          </FormField>
          <fieldset>
            <legend className="mb-2 text-[15px] font-semibold text-ink">원하는 방향 (선택, 여러 개 가능)</legend>
            <div className="flex flex-wrap gap-2">
              {EVENT_DIRECTION_PRESETS.map((d) => {
                const on = directions.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDirection(d)}
                    className={cn(
                      "min-h-11 rounded-full border px-4 text-[15px] font-semibold transition-colors",
                      on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line bg-surface text-muted hover:text-ink",
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <OwnerRequestField
            value={ownerRequest}
            onChange={setOwnerRequest}
            label="더 바라는 점 (선택)"
            placeholder="예: 평일 오후 2~5시가 비어요"
            help="할인율·가격 같은 숫자는 원장님이 나중에 직접 정해요. AI 는 숫자 없이 아이디어만 드려요."
          />
          <GenerateBar label="이벤트 아이디어 받기" loading={ai.loading} quota={quota} onClick={generate} hasResult={state !== null} />
          {ai.failure && <AiErrorNotice failure={ai.failure} />}
        </div>
      </Card>

      <div ref={resultRef} className="scroll-mt-24 space-y-4">
        {state && (
          <>
            <div>
              <h3 className="text-[17px] font-bold text-ink">{monthLabel(state.yearMonth)} 이벤트 아이디어 3가지</h3>
              <p className="mt-1 text-sm text-muted">마음에 드는 안을 하나 고르세요. 고른 뒤에 가게 정보에 이벤트로 등록해요.</p>
            </div>
            <ResultNotes mode={state.mode} warnings={state.warnings} notApplied={state.notApplied} />
            <div className="grid gap-3 lg:grid-cols-3">
              {state.ideas.map((idea, i) => (
                <IdeaCard
                  key={`${idea.name}-${i}`}
                  idea={idea}
                  index={i}
                  menus={shop.menus}
                  chosen={state.chosenIndex === i}
                  onChoose={() => setState({ ...state, chosenIndex: i })}
                />
              ))}
            </div>

            {chosen && <RegisterGuide ideaText={ideaToText(chosen, shop.menus)} />}

            <Button
              size="lg"
              block
              loading={saver.saving}
              data-testid="save-draft"
              onClick={() => saver.save({ yearMonth: state.yearMonth, ideas: state.ideas, chosenIndex: state.chosenIndex }, state.generationId)}
            >
              {saver.postId ? "고른 안 저장" : chosen ? "고른 안과 함께 제안 저장" : "제안 저장해 두기"}
            </Button>
          </>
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
        title="저장한 이벤트 제안"
      />
    </div>
  );
}

/** 고른 안을 가게 정보 > 이벤트에 등록하는 방법 */
function RegisterGuide({ ideaText }: { ideaText: string }) {
  return (
    <Notice tone="info" title="고른 안을 이벤트로 등록하는 방법">
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        <li>아래 &lsquo;이벤트 내용 복사&rsquo;를 눌러 내용을 복사해요.</li>
        <li>가게 정보 &gt; 이벤트에서 이벤트를 추가하고 이름·대상·조건을 옮겨 적어요.</li>
        <li>
          <strong>원장님이 정할 것</strong>(혜택 크기·기간 등)을 직접 채우고 저장해요. 혜택과 기간을 채워야 배너·인스타그램·플레이스 글에 쓸 수 있어요.
        </li>
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <ButtonLink href="/dashboard/shop?section=events" size="md">
          가게 정보 &gt; 이벤트로 가기
        </ButtonLink>
        <CopyButton text={ideaText} label="이벤트 내용 복사" size="md" />
      </div>
    </Notice>
  );
}
