"use client";

import Link from "next/link";
import { Badge, ButtonLink, EmptyState, FormField, Select } from "@/components/ui";
import type { ClientEvent } from "@/lib/banner/clientData";

/** 2단계(이벤트 배너): 어떤 이벤트를 알릴지 고르기 + 배너에 그대로 들어갈 가게 데이터 보여 주기 */
export function EventPanel({
  events,
  selectedId,
  onSelect,
}: {
  events: ClientEvent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (events.length === 0) {
    return (
      <EmptyState
        icon="calendar"
        title="등록된 이벤트가 없어요"
        description="가게 정보에서 이벤트(혜택·조건·기간)를 넣으면 이벤트 배너를 만들 수 있어요."
        action={<ButtonLink href="/dashboard/shop">이벤트 넣으러 가기</ButtonLink>}
      />
    );
  }
  const event = events.find((e) => e.id === selectedId) ?? null;
  return (
    <div className="space-y-4">
      <FormField label="알릴 이벤트" htmlFor="banner-event">
        <Select id="banner-event" value={selectedId ?? ""} onChange={(e) => onSelect(e.target.value)} placeholder="이벤트를 골라 주세요">
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
              {e.ended ? " (끝남)" : !e.active ? " (쉬는 중)" : ""}
            </option>
          ))}
        </Select>
      </FormField>

      {event && (
        <div className="rounded-xl border border-line bg-subtle p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-semibold">배너에 그대로 들어가는 내용</p>
            {event.ended && <Badge tone="warning">기간이 끝났어요</Badge>}
          </div>
          <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-muted">혜택</dt>
            <dd className="min-w-0 break-words">{event.benefitText || "—"}</dd>
            <dt className="text-muted">대상</dt>
            <dd className="min-w-0 break-words">{event.target || "—"}</dd>
            <dt className="text-muted">기간</dt>
            <dd className="min-w-0 break-words">{event.period || "—"}</dd>
            <dt className="text-muted">조건</dt>
            <dd className="min-w-0 break-words">{event.conditions || "—"}</dd>
          </dl>
          <p className="mt-3 text-sm text-muted">
            혜택·조건·기간은 가게 정보에서 고치면 배너에도 바로 바뀌어요.{" "}
            <Link href="/dashboard/shop" className="font-semibold text-brand-700 underline">
              가게 정보 고치기
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
