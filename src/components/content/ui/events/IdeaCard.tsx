"use client";

import { Badge, Button, CopyButton, Icon } from "@/components/ui";
import type { P6Idea } from "@/lib/ai/types";
import { cn } from "@/lib/utils/cn";
import { ideaToText } from "../../lib/ideas";
import { BENEFIT_TYPE_LABELS } from "../../lib/labels";
import type { ContentMenu } from "../../lib/types";

export { ideaToText } from "../../lib/ideas";

/** 이벤트 아이디어 한 안. 숫자(혜택 크기·기간)는 비워 두고 원장님이 정할 것으로 보여 준다. */
export function IdeaCard({
  idea,
  index,
  menus,
  chosen,
  onChoose,
}: {
  idea: P6Idea;
  index: number;
  menus: ContentMenu[];
  chosen: boolean;
  onChoose?: () => void;
}) {
  const menuNames = idea.linkedMenuIds.map((id) => menus.find((m) => m.id === id)?.name).filter(Boolean);
  return (
    <article
      className={cn("rounded-2xl border bg-surface p-4 sm:p-5", chosen ? "border-brand-600 ring-1 ring-brand-600" : "border-line")}
      data-testid="idea-card"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-muted">{index + 1}안</span>
        <Badge tone="neutral">{BENEFIT_TYPE_LABELS[idea.benefitType]}</Badge>
        {chosen && <Badge tone="brand">고른 안</Badge>}
      </div>
      <h3 className="mt-2 text-[18px] font-bold text-ink">{idea.name}</h3>
      <p className="mt-1 text-[15px] text-brand-800">“{idea.promoLine}”</p>

      <dl className="mt-4 space-y-3 text-[15px] leading-relaxed">
        <div>
          <dt className="text-sm font-semibold text-muted">누구를 위한 이벤트</dt>
          <dd className="text-ink">{idea.target}</dd>
        </div>
        {menuNames.length > 0 && (
          <div>
            <dt className="text-sm font-semibold text-muted">함께하는 메뉴</dt>
            <dd className="text-ink">{menuNames.join(", ")}</dd>
          </div>
        )}
        <div>
          <dt className="text-sm font-semibold text-muted">조건 초안</dt>
          <dd className="whitespace-pre-wrap text-ink">{idea.conditionDraft}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-muted">왜 지금인가요</dt>
          <dd className="text-ink">{idea.timingReason}</dd>
        </div>
      </dl>

      {idea.ownerDecides.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
            <Icon name="edit" className="h-4 w-4" />
            원장님이 정할 것 (숫자는 비워 두었어요)
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-amber-900">
            {idea.ownerDecides.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {onChoose && (
          <Button variant={chosen ? "secondary" : "primary"} onClick={onChoose} disabled={chosen}>
            {chosen ? "이 안을 골랐어요" : "이 안으로 할게요"}
          </Button>
        )}
        <CopyButton text={ideaToText(idea, menus)} label="내용 복사" size="md" />
      </div>
    </article>
  );
}
