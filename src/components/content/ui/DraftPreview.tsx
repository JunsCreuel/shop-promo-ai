"use client";

import { Badge, CopyButton } from "@/components/ui";
import { BENEFIT_TYPE_LABELS, SENTIMENT_LABELS } from "../lib/labels";
import { formatHashtags } from "../lib/captions";
import type { ClientPost } from "../lib/types";
import { CopyBlock } from "./CopyBlock";

/** 저장한 초안 내용 (종류마다 복사할 글이 다르다). 글은 언제나 글자로만 그린다. */
export function DraftPreview({ post }: { post: ClientPost }) {
  switch (post.kind) {
    case "instagram": {
      const c = post.content;
      return (
        <div className="space-y-3">
          <CopyBlock title="캡션 전체 (인스타그램에 붙여 넣기)" text={c.caption} copyLabel="캡션 복사" max={2200} />
          {c.hashtags.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 text-sm break-words text-muted">{formatHashtags(c.hashtags)}</span>
              <CopyButton text={formatHashtags(c.hashtags)} label="해시태그만 복사" size="md" />
            </div>
          )}
          {c.chosenImageText && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted">사진 위 문구: {c.chosenImageText}</span>
              <CopyButton text={c.chosenImageText} label="문구 복사" size="md" />
            </div>
          )}
        </div>
      );
    }
    case "placeIntro": {
      const c = post.content;
      return (
        <div className="space-y-3">
          <CopyBlock title="소개글 (플레이스 소개란에 붙여 넣기)" text={c.introText} copyLabel="소개글 복사" />
          {c.placeKeywords.length > 0 && <KeywordChips keywords={c.placeKeywords} />}
        </div>
      );
    }
    case "placeNews": {
      const c = post.content;
      return (
        <div className="space-y-3">
          <CopyBlock title="소식 제목" text={c.title} copyLabel="제목 복사" />
          <CopyBlock title="소식 본문 (혜택·기간 안내 포함)" text={c.fullBody || c.body} copyLabel="본문 복사" />
        </div>
      );
    }
    case "reviewReply": {
      const c = post.content;
      const locked = c.sentiment === "negative" && !c.ownerReadConfirmed;
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={c.sentiment === "negative" ? "danger" : c.sentiment === "mixed" ? "warning" : "success"}>{SENTIMENT_LABELS[c.sentiment]}</Badge>
          </div>
          <p className="rounded-xl bg-subtle px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap text-muted">{c.reviewText}</p>
          <CopyBlock
            title="고른 답글"
            text={c.chosenText}
            copyLabel="답글 복사"
            disabled={locked || !c.chosenText}
            hint={locked ? "불만 리뷰예요. '고치기'에서 리뷰를 읽었다고 확인하면 복사할 수 있어요." : undefined}
          />
        </div>
      );
    }
    case "eventIdeas": {
      const c = post.content;
      return (
        <ol className="space-y-2">
          {c.ideas.map((idea, i) => (
            <li key={`${idea.name}-${i}`} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">{idea.name}</span>
                <Badge tone="neutral">{BENEFIT_TYPE_LABELS[idea.benefitType]}</Badge>
                {c.chosenIndex === i && <Badge tone="brand">고른 안</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted">{idea.promoLine}</p>
            </li>
          ))}
        </ol>
      );
    }
  }
}

/** 대표 키워드: 스마트플레이스에는 한 칸에 하나씩 넣으므로 하나씩 복사 */
export function KeywordChips({ keywords }: { keywords: string[] }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-ink">대표 키워드 (한 칸에 하나씩)</p>
      <ul className="flex flex-wrap gap-2">
        {keywords.map((k) => (
          <li key={k}>
            <CopyButton text={k} label={k} copiedLabel={`${k} 복사했어요`} size="md" />
          </li>
        ))}
      </ul>
    </div>
  );
}
