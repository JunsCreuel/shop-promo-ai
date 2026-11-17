import { channelsFor } from "@/config/channels";
import { CHANNEL_LABELS, FIELD_LABELS } from "@/lib/event/prompts/ko";
import type { EventFacts } from "@/lib/event/schema";
import { FeedImage } from "./FeedImage";

/**
 * 세트 기획 결과를 채널별로 글로 보여 준다 (2단계). 복사 버튼·이미지는 5단계에서 붙인다.
 * 채널 순서·글자 수는 config/channels.ts 에서 읽는다.
 */
export function PlanView({ plan, compact = false, image }: { plan: Record<string, Record<string, unknown>>; compact?: boolean; image?: { facts: EventFacts; seed: string; admin?: boolean } }) {
  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {channelsFor("KR").map((c) => {
        const ch = plan[c.id];
        if (!ch) return null;
        // 예전 지시문으로 만든 결과의 칸(예: 본문 하나였던 caption)도 비교할 수 있게 그대로 보여 준다
        const known = new Set(c.fields.map((f) => f.key));
        const legacy = Object.entries(ch).filter(([k, v]) => !known.has(k) && typeof v === "string");
        return (
          <section key={c.id} className="rounded-card border border-line-soft bg-white p-4">
            <h3 className="text-[15px] font-bold text-ink">{CHANNEL_LABELS[c.id]}</h3>
            <div className="mt-3 space-y-3">
              {/* ③-2 채널 이미지 (글자·색 틀): 가격·기간·가게 이름은 입력값 그대로, 큰 문구만 AI */}
              {image && c.image && c.id === "ig_feed" && typeof ch.imageHeadline === "string" && (
                <div className="mx-auto max-w-[360px]">
                  <FeedImage facts={image.facts} headline={ch.imageHeadline} seed={image.seed} eventId={image.seed} admin={image.admin} />
                </div>
              )}
              {c.fields.filter((f) => !f.hidden && ch[f.key] !== undefined).map((f) => {
                const v = ch[f.key];
                const items = Array.isArray(v) ? v.map(String) : [];
                const text = typeof v === "string" ? v : f.kind === "tags" ? items.join(" ") : items.join("\n");
                const count = f.kind === "text" ? `${Array.from(text).length}/${f.maxChars}자` : `${items.length}/${f.maxItems ?? items.length}개`;
                return (
                  <div key={f.key}>
                    <p className="flex items-baseline justify-between text-sm text-muted">
                      <span>{FIELD_LABELS[f.key] ?? f.key}</span>
                      <span className="tabular-nums">{count}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-keep text-[15px] leading-relaxed text-ink">{text}</p>
                  </div>
                );
              })}
              {legacy.map(([k, v]) => (
                <div key={k}>
                  <p className="flex items-baseline justify-between text-sm text-muted">
                    <span>{FIELD_LABELS[k] ?? k}</span>
                    <span className="tabular-nums">{Array.from(v as string).length}자</span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-keep text-[15px] leading-relaxed text-ink">{v as string}</p>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
