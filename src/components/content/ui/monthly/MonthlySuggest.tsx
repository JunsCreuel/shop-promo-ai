"use client";

import { useId, useRef, useState } from "react";
import { Badge, ButtonLink, Card, CopyButton, FormField, Notice, Select } from "@/components/ui";
import type { AiRunMode, P7Output, QuotaRemaining } from "@/lib/ai/types";
import type { MonthlyPlanRequest } from "@/lib/types/api";
import { formatKoreanDate, nextYearMonth } from "@/lib/utils/time";
import { formatMonthDay, toSuggestView, type SuggestPost, type SuggestView } from "../../lib/monthlyView";
import { TOPIC_LABELS } from "../../lib/topics";
import type { ContentShop } from "../../lib/types";
import { AiErrorNotice } from "../AiErrorNotice";
import { GenerateBar, ResultNotes } from "../GenerateControls";
import { useAiCall, useQuota } from "../hooks";

interface Shown {
  yearMonth: string;
  view: SuggestView;
  createdAt?: string;
  warnings: string[];
  mode?: AiRunMode;
}

function monthLabel(yearMonth: string) {
  return `${Number(yearMonth.slice(5, 7))}월`;
}

/** 인스타그램 화면으로 넘어가 이 주제로 바로 만들기 (주소 값은 인스타그램 화면이 다시 검사한다) */
function instagramHref(post: SuggestPost): string {
  const q = new URLSearchParams({ topic: post.topic });
  if (post.menuId) q.set("menuId", post.menuId);
  if (post.eventId) q.set("eventId", post.eventId);
  const request = (post.detail || post.noticeText).slice(0, 200);
  if (request) q.set("request", request);
  return `/dashboard/content/instagram?${q.toString()}`;
}

/** 카톡 메모 등에 붙여 넣기 좋은 글 */
function suggestionText(yearMonth: string, view: SuggestView, shop: ContentShop): string {
  const lines = [`${monthLabel(yearMonth)} 올릴 거리`];
  if (view.monthGoal.goal) lines.push(`목표: ${view.monthGoal.goal}`);
  for (const week of view.weeks) {
    if (week.instagramPosts.length === 0) continue;
    lines.push("", `${week.weekIndex}주차${week.theme ? ` · ${week.theme}` : ""}`);
    for (const p of week.instagramPosts) {
      const menu = shop.menus.find((m) => m.id === p.menuId)?.name;
      lines.push(`- ${formatMonthDay(p.suggestedDate)} ${TOPIC_LABELS[p.topic]}${menu ? `(${menu})` : ""}: ${p.detail}`);
    }
  }
  if (view.ownerAsks.length > 0) lines.push("", "준비할 것", ...view.ownerAsks.map((a) => `- ${a}`));
  return lines.join("\n");
}

/**
 * 이번 달 올릴 거리 (P7 주제 추천 모드, 스탠다드부터).
 * 주차별로 올리면 좋은 인스타그램 주제를 받고, 항목마다 "이 주제로 글 만들기"로 이어진다.
 */
export function MonthlySuggest({
  shop,
  today,
  actor,
  initialQuota,
  saved,
  canUseInstagram,
}: {
  shop: ContentShop;
  today: string;
  actor: "owner" | "manager";
  initialQuota: QuotaRemaining | null;
  /** 지난번에 받은 추천 (달마다) */
  saved: Record<string, { yearMonth: string; view: SuggestView; createdAt: string }>;
  /** 인스타그램 게시물(P4)을 쓸 수 있으면 "이 주제로 글 만들기"를 보여 준다 */
  canUseInstagram: boolean;
}) {
  const id = useId();
  const thisMonth = today.slice(0, 7);
  const nextMonth = nextYearMonth(thisMonth);
  const monthOptions = [
    { value: thisMonth, label: `${monthLabel(thisMonth)} (이번 달)` },
    { value: nextMonth, label: `${monthLabel(nextMonth)} (다음 달)` },
  ];

  const [yearMonth, setYearMonth] = useState(thisMonth);
  const [shown, setShown] = useState<Shown | null>(saved[thisMonth] ? { ...saved[thisMonth], warnings: [] } : null);
  const resultRef = useRef<HTMLDivElement>(null);
  const ai = useAiCall<P7Output>("/api/ai/monthly-plan");
  const { quota, updateFrom } = useQuota(shop.id, "P7", actor, initialQuota);

  function changeMonth(value: string) {
    setYearMonth(value);
    setShown(saved[value] ? { ...saved[value], warnings: [] } : null);
  }

  async function generate() {
    const body: MonthlyPlanRequest = { shopId: shop.id, yearMonth, mode: "suggest" };
    const result = await ai.run(body);
    updateFrom(result);
    if (!result.ok) return;
    const view = toSuggestView(result.data);
    if (!view) return;
    setShown({ yearMonth, view, warnings: result.warnings, mode: result.mode });
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <div className="space-y-5">
      <Card title="이번 달 무엇을 올릴까요?" description="가게 정보·진행 중인 이벤트·계절에 맞춰 주차별 인스타그램 주제를 추천해요. 한 달에 한 번 받아 두면 편해요.">
        <div className="space-y-4">
          <FormField label="추천받을 달" htmlFor={`${id}-month`}>
            <Select id={`${id}-month`} value={yearMonth} onChange={(e) => changeMonth(e.target.value)} options={monthOptions} />
          </FormField>
          <GenerateBar label="올릴 거리 추천받기" loading={ai.loading} quota={quota} onClick={generate} hasResult={shown !== null} />
          {ai.failure && <AiErrorNotice failure={ai.failure} />}
        </div>
      </Card>

      <div ref={resultRef} className="scroll-mt-24 space-y-4">
        {shown && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 className="text-[17px] font-bold text-ink">{monthLabel(shown.yearMonth)} 올릴 거리</h3>
                {shown.createdAt && <p className="mt-0.5 text-sm text-muted">{formatKoreanDate(shown.createdAt)}에 받은 추천이에요.</p>}
              </div>
              <CopyButton text={suggestionText(shown.yearMonth, shown.view, shop)} label="추천 목록 복사" size="md" />
            </div>
            <ResultNotes mode={shown.mode} warnings={shown.warnings} />

            {shown.view.monthGoal.goal && (
              <Notice tone="info" title={`이번 달 목표: ${shown.view.monthGoal.goal}`}>
                {shown.view.monthGoal.reason}
              </Notice>
            )}

            <ol className="space-y-3" data-testid="suggest-weeks">
              {shown.view.weeks
                .filter((w) => w.instagramPosts.length > 0)
                .map((week) => (
                  <li key={week.weekIndex}>
                    <Card title={`${week.weekIndex}주차`} description={week.theme}>
                      <ul className="space-y-3">
                        {week.instagramPosts.map((post, i) => (
                          <SuggestItem key={`${post.suggestedDate}-${i}`} post={post} shop={shop} canUseInstagram={canUseInstagram} />
                        ))}
                      </ul>
                    </Card>
                  </li>
                ))}
            </ol>

            {shown.view.ownerAsks.length > 0 && (
              <Card title="원장님이 미리 준비할 것">
                <ul className="list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink">
                  {shown.view.ownerAsks.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function SuggestItem({ post, shop, canUseInstagram }: { post: SuggestPost; shop: ContentShop; canUseInstagram: boolean }) {
  const menu = shop.menus.find((m) => m.id === post.menuId);
  const event = shop.events.find((e) => e.id === post.eventId);
  const photo = post.photoId ? shop.photos.find((p) => p.id === post.photoId) : undefined;
  return (
    <li className="rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink">{formatMonthDay(post.suggestedDate)}</span>
        <Badge tone="brand">{TOPIC_LABELS[post.topic]}</Badge>
        {menu && <Badge tone="neutral">{menu.name}</Badge>}
        {event && <Badge tone="neutral">{event.title}</Badge>}
      </div>
      <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{post.detail}</p>
      {post.noticeText && <p className="mt-1 text-sm text-muted">공지: {post.noticeText}</p>}
      {photo ? (
        <p className="mt-1 text-sm text-muted">사진: 올려 둔 사진 ({photo.note || "설명 없음"})</p>
      ) : (
        post.photoNeeded && <p className="mt-1 text-sm text-amber-800">찍으면 좋은 사진: {post.photoNeeded}</p>
      )}
      {canUseInstagram && (
        <ButtonLink href={instagramHref(post)} variant="secondary" size="md" className="mt-3">
          이 주제로 글 만들기
        </ButtonLink>
      )}
    </li>
  );
}
