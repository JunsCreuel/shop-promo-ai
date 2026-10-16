"use client";

import { useState } from "react";
import type { P7Output } from "@/lib/ai/types";
import { BANNER_TYPE_LABELS, INSTAGRAM_TOPIC_LABELS, NEWS_TOPIC_LABELS } from "@/lib/admin/labels";
import { planToEdits } from "@/lib/admin/planEdits";
import { MONTHLY_LIMITS, type PlanEdits } from "@/lib/admin/schemas";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";

type ListKey = "setupTasks" | "ownerAsks" | "checkMetrics" | "nextVisitChecks";
const LIST_FIELDS: Array<{ key: ListKey; label: string }> = [
  { key: "setupTasks", label: "첫 주에 고칠 것" },
  { key: "ownerAsks", label: "원장님께 부탁할 것" },
  { key: "checkMetrics", label: "다음 리포트 때 여쭤볼 숫자 (값은 쓰지 않아요)" },
  { key: "nextVisitChecks", label: "다음 방문 때 확인할 것" },
];

/**
 * 월간 계획 글 고치기. 날짜·주제·형식처럼 계획의 "모양"은 그대로 두고 글만 고친다
 * (서버도 같은 규칙으로 저장 — src/lib/admin/planEdits.ts).
 */
export function PlanEditor({
  plan,
  pending,
  onSave,
  onCancel,
}: {
  plan: P7Output;
  pending: boolean;
  onSave: (edits: PlanEdits, status: "draft" | "confirmed") => void;
  onCancel: () => void;
}) {
  const [edits, setEdits] = useState<PlanEdits>(() => planToEdits(plan));
  const max = MONTHLY_LIMITS.planText;

  const setWeek = (wi: number, change: (w: PlanEdits["weeks"][number]) => PlanEdits["weeks"][number]) =>
    setEdits((e) => ({ ...e, weeks: e.weeks.map((w, i) => (i === wi ? change(w) : w)) }));

  const setList = (key: ListKey, items: string[]) => setEdits((e) => ({ ...e, [key]: items }));

  return (
    <div className="space-y-5">
      <FormField label="이번 달 목표" htmlFor="plan-goal">
        <Input
          id="plan-goal"
          maxLength={max}
          value={edits.monthGoal.goal}
          onChange={(e) => setEdits((x) => ({ ...x, monthGoal: { ...x.monthGoal, goal: e.target.value } }))}
        />
      </FormField>
      <FormField label="목표를 고른 이유" htmlFor="plan-reason">
        <Textarea
          id="plan-reason"
          rows={2}
          maxLength={max}
          value={edits.monthGoal.reason}
          onChange={(e) => setEdits((x) => ({ ...x, monthGoal: { ...x.monthGoal, reason: e.target.value } }))}
        />
      </FormField>

      {plan.weeks.map((week, wi) => (
        <fieldset key={week.weekIndex} className="space-y-3 rounded-xl border border-line p-4">
          <legend className="px-1 font-bold">{week.weekIndex}주차</legend>
          <FormField label="주제" htmlFor={`plan-w${wi}-theme`}>
            <Input
              id={`plan-w${wi}-theme`}
              maxLength={max}
              value={edits.weeks[wi].theme}
              onChange={(e) => setWeek(wi, (w) => ({ ...w, theme: e.target.value }))}
            />
          </FormField>
          {week.instagramPosts.map((post, pi) => (
            <div key={`p${pi}`} className="space-y-2 rounded-lg bg-subtle p-3">
              <p className="text-sm font-semibold">
                인스타그램 · {post.suggestedDate} · {INSTAGRAM_TOPIC_LABELS[post.topic]}
              </p>
              <Textarea
                aria-label={`${week.weekIndex}주차 인스타그램 ${pi + 1} 설명`}
                rows={2}
                maxLength={max}
                value={edits.weeks[wi].instagramPosts[pi].detail}
                onChange={(e) =>
                  setWeek(wi, (w) => ({
                    ...w,
                    instagramPosts: w.instagramPosts.map((p, i) => (i === pi ? { ...p, detail: e.target.value } : p)),
                  }))
                }
              />
              <Input
                aria-label={`${week.weekIndex}주차 인스타그램 ${pi + 1} 새로 찍을 사진`}
                placeholder="새로 찍을 사진 (없으면 비워 두세요)"
                maxLength={max}
                value={edits.weeks[wi].instagramPosts[pi].photoNeeded}
                onChange={(e) =>
                  setWeek(wi, (w) => ({
                    ...w,
                    instagramPosts: w.instagramPosts.map((p, i) => (i === pi ? { ...p, photoNeeded: e.target.value } : p)),
                  }))
                }
              />
            </div>
          ))}
          {week.banners.map((banner, bi) => (
            <div key={`b${bi}`} className="space-y-2 rounded-lg bg-subtle p-3">
              <p className="text-sm font-semibold">
                {BANNER_TYPE_LABELS[banner.bannerType]} · {banner.neededBy}까지
              </p>
              <Input
                aria-label={`${week.weekIndex}주차 배너 ${bi + 1} 이유`}
                maxLength={max}
                value={edits.weeks[wi].banners[bi].reason}
                onChange={(e) =>
                  setWeek(wi, (w) => ({ ...w, banners: w.banners.map((b, i) => (i === bi ? { ...b, reason: e.target.value } : b)) }))
                }
              />
              <Textarea
                aria-label={`${week.weekIndex}주차 배너 ${bi + 1} 설명`}
                rows={2}
                maxLength={max}
                value={edits.weeks[wi].banners[bi].detail}
                onChange={(e) =>
                  setWeek(wi, (w) => ({ ...w, banners: w.banners.map((b, i) => (i === bi ? { ...b, detail: e.target.value } : b)) }))
                }
              />
            </div>
          ))}
          {week.placeNews.map((news, ni) => (
            <div key={`n${ni}`} className="space-y-2 rounded-lg bg-subtle p-3">
              <p className="text-sm font-semibold">
                플레이스 · {news.suggestedDate} · {NEWS_TOPIC_LABELS[news.topic]}
              </p>
              <Textarea
                aria-label={`${week.weekIndex}주차 플레이스 소식 ${ni + 1} 설명`}
                rows={2}
                maxLength={max}
                value={edits.weeks[wi].placeNews[ni].detail}
                onChange={(e) =>
                  setWeek(wi, (w) => ({
                    ...w,
                    placeNews: w.placeNews.map((n, i) => (i === ni ? { ...n, detail: e.target.value } : n)),
                  }))
                }
              />
            </div>
          ))}
        </fieldset>
      ))}

      {LIST_FIELDS.map(({ key, label }) => (
        <ListEditor key={key} label={label} items={edits[key]} onChange={(items) => setList(key, items)} />
      ))}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          취소
        </Button>
        <Button variant="secondary" onClick={() => onSave(edits, "draft")} loading={pending}>
          초안으로 저장
        </Button>
        <Button onClick={() => onSave(edits, "confirmed")} loading={pending}>
          저장하고 확정
        </Button>
      </div>
    </div>
  );
}

function ListEditor({ label, items, onChange }: { label: string; items: string[]; onChange: (items: string[]) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-[15px] font-semibold">{label}</p>
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            aria-label={`${label} ${i + 1}`}
            maxLength={MONTHLY_LIMITS.planListItem}
            value={item}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <button
            type="button"
            aria-label={`${label} ${i + 1} 지우기`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-red-700"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <Icon name="trash" className="h-5 w-5" />
          </button>
        </div>
      ))}
      {items.length < MONTHLY_LIMITS.planListCount && (
        <Button variant="ghost" size="sm" onClick={() => onChange([...items, ""])}>
          <Icon name="plus" className="h-4 w-4" />
          추가
        </Button>
      )}
    </div>
  );
}
