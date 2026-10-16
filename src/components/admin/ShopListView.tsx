"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PLAN_ORDER, PLANS } from "@/config/plans";
import { relativeDay, shortDate } from "@/lib/admin/dates";
import { attentionReasons, DEFAULT_SHOP_FILTERS, filterShopRows, isVisitDue, type ShopListFilters } from "@/lib/admin/filters";
import { formatUsd, SUBSCRIPTION_NONE_LABEL } from "@/lib/admin/labels";
import type { AdminShopRow } from "@/lib/admin/types";
import { SUBSCRIPTION_STATUSES, SUBSCRIPTION_STATUS_LABELS } from "@/lib/types/subscription";
import { cn } from "@/lib/utils/cn";
import { ownerTitle } from "@/lib/utils/name";
import { Badge } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { PlanBadge, PublishBadge, SubscriptionBadge } from "./StatusBadges";

/**
 * /admin 가게 목록: 찾기·거르기 + 목록 (휴대폰은 카드, 큰 화면은 표).
 * 값은 서버가 고른 목록용 필드뿐이다 (메모·결제 키 없음). 거르기는 화면에서 바로 한다.
 */
export function ShopListView({ rows, today }: { rows: AdminShopRow[]; today: string }) {
  const [filters, setFilters] = useState<ShopListFilters>(DEFAULT_SHOP_FILTERS);
  const visible = useMemo(() => filterShopRows(rows, filters, today), [rows, filters, today]);
  const set = <K extends keyof ShopListFilters>(key: K, value: ShopListFilters[K]) => setFilters((f) => ({ ...f, [key]: value }));
  const changed = JSON.stringify(filters) !== JSON.stringify(DEFAULT_SHOP_FILTERS);

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div className="relative">
          <label htmlFor="shop-search" className="sr-only">
            가게 찾기
          </label>
          <Input
            id="shop-search"
            type="search"
            placeholder="가게 이름, 주소, 원장님 이름·이메일로 찾기"
            value={filters.q}
            maxLength={100}
            onChange={(e) => set("q", e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <Select
            aria-label="요금제"
            value={filters.plan}
            onChange={(e) => set("plan", e.target.value as ShopListFilters["plan"])}
            options={[{ value: "all", label: "요금제 전체" }, ...PLAN_ORDER.map((p) => ({ value: p, label: PLANS[p].name }))]}
          />
          <Select
            aria-label="구독 상태"
            value={filters.subscription}
            onChange={(e) => set("subscription", e.target.value as ShopListFilters["subscription"])}
            options={[
              { value: "all", label: "구독 상태 전체" },
              ...SUBSCRIPTION_STATUSES.map((s) => ({ value: s, label: SUBSCRIPTION_STATUS_LABELS[s] })),
              { value: "none", label: SUBSCRIPTION_NONE_LABEL },
            ]}
          />
          <Select
            aria-label="공개 여부"
            value={filters.published}
            onChange={(e) => set("published", e.target.value as ShopListFilters["published"])}
            options={[
              { value: "all", label: "공개 여부 전체" },
              { value: "published", label: "공개 중" },
              { value: "draft", label: "비공개" },
            ]}
          />
          <Select
            aria-label="방문"
            value={filters.visit}
            onChange={(e) => set("visit", e.target.value as ShopListFilters["visit"])}
            options={[
              { value: "all", label: "방문 일정 전체" },
              { value: "due", label: "7일 안 방문·지난 예정" },
            ]}
          />
          <Select
            aria-label="줄 세우기"
            className="col-span-2 lg:col-span-1"
            value={filters.sort}
            onChange={(e) => set("sort", e.target.value as ShopListFilters["sort"])}
            options={[
              { value: "recent", label: "최근 가입순" },
              { value: "nextVisit", label: "다음 방문 빠른 순" },
              { value: "cost", label: "이번 달 AI 원가 큰 순" },
              { value: "name", label: "가게 이름순" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox
            id="attention-only"
            label="확인이 필요한 가게만"
            checked={filters.attentionOnly}
            onChange={(e) => set("attentionOnly", e.target.checked)}
          />
          <div className="flex items-center gap-3 text-sm text-muted">
            <span data-testid="shop-count">
              {rows.length}곳 중 {visible.length}곳
            </span>
            {changed && (
              <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => setFilters(DEFAULT_SHOP_FILTERS)}>
                조건 지우기
              </button>
            )}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon="store"
          title={rows.length === 0 ? "아직 가입한 가게가 없어요" : "조건에 맞는 가게가 없어요"}
          description={rows.length === 0 ? "원장님이 가입하고 가게를 만들면 여기에 보여요." : "찾는 말이나 거르는 조건을 바꿔 보세요."}
        />
      ) : (
        <>
          <ul className="space-y-3 md:hidden" aria-label="가게 목록">
            {visible.map((row) => (
              <li key={row.id}>
                <ShopCard row={row} today={today} />
              </li>
            ))}
          </ul>
          <ShopTable rows={visible} today={today} />
        </>
      )}
    </div>
  );
}

function shopName(row: AdminShopRow) {
  return row.name || "(이름 없는 가게)";
}

function ownerLabel(row: AdminShopRow) {
  if (row.ownerName) return ownerTitle(row.ownerName);
  return row.ownerEmail || "원장님 정보 없음";
}

function VisitText({ row, today }: { row: AdminShopRow; today: string }) {
  if (!row.lastVisitDate && !row.nextVisitAt) return <span className="text-muted">방문 기록 없음</span>;
  return (
    <span className="flex flex-col gap-0.5">
      {row.nextVisitAt && (
        <span className={cn("whitespace-nowrap", isVisitDue(row, today) && "font-semibold text-brand-800")}>
          다음 {shortDate(row.nextVisitAt, today)} ({relativeDay(row.nextVisitAt, today)})
        </span>
      )}
      {row.lastVisitDate && <span className="whitespace-nowrap text-muted">마지막 {shortDate(row.lastVisitDate, today)}</span>}
    </span>
  );
}

function UsageText({ row }: { row: AdminShopRow }) {
  if (!row.usage) return <span className="text-muted">읽지 못했어요</span>;
  return (
    <span className="flex flex-col gap-0.5">
      <span>
        <span className="whitespace-nowrap">원장님 {row.usage.ownerCounted}회</span> ·{" "}
        <span className="whitespace-nowrap">매니저 {row.usage.managerCounted}회</span>
      </span>
      <span className="text-muted">원가 {formatUsd(row.usage.costUsd)}</span>
    </span>
  );
}

function AttentionBadges({ row }: { row: AdminShopRow }) {
  const reasons = attentionReasons(row);
  if (reasons.length === 0) return <span className="text-sm text-muted">-</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {reasons.map((r) => (
        <Badge key={r} tone="danger">
          {r}
        </Badge>
      ))}
    </span>
  );
}

function ShopCard({ row, today }: { row: AdminShopRow; today: string }) {
  return (
    <Link
      href={`/admin/shops/${row.id}`}
      className="block rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-subtle"
      data-testid="admin-shop-row"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[16px] font-bold text-ink">{shopName(row)}</p>
          <p className="mt-0.5 truncate text-sm text-muted">{ownerLabel(row)}</p>
        </div>
        <Icon name="chevronRight" className="mt-1 h-5 w-5 shrink-0 text-muted" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <PlanBadge plan={row.plan} />
        <SubscriptionBadge status={row.subscriptionStatus} />
        <PublishBadge status={row.status} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">방문</dt>
          <dd className="mt-0.5">
            <VisitText row={row} today={today} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">이번 달 AI</dt>
          <dd className="mt-0.5">
            <UsageText row={row} />
          </dd>
        </div>
      </dl>
      {attentionReasons(row).length > 0 && (
        <div className="mt-3">
          <AttentionBadges row={row} />
        </div>
      )}
    </Link>
  );
}

function ShopTable({ rows, today }: { rows: AdminShopRow[]; today: string }) {
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-line bg-surface md:block">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-subtle text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              가게
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              요금제·구독
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              방문
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              이번 달 AI
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              확인할 것
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className="align-top hover:bg-subtle/60" data-testid="admin-shop-row">
              <td className="max-w-[15rem] px-4 py-3">
                <Link href={`/admin/shops/${row.id}`} className="font-semibold text-ink hover:text-brand-700 hover:underline">
                  {shopName(row)}
                </Link>
                <p className="mt-0.5 truncate text-muted">{ownerLabel(row)}</p>
                {row.slug && <p className="mt-0.5 truncate text-xs text-muted">/s/{row.slug}</p>}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  <PlanBadge plan={row.plan} />
                  <SubscriptionBadge status={row.subscriptionStatus} />
                  <PublishBadge status={row.status} />
                </div>
              </td>
              <td className="px-4 py-3">
                <VisitText row={row} today={today} />
              </td>
              <td className="px-4 py-3">
                <UsageText row={row} />
              </td>
              <td className="px-4 py-3">
                <AttentionBadges row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
