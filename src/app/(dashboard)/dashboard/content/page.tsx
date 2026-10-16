import type { Metadata } from "next";
import Link from "next/link";
import { CONTENT_FEATURES, gateFor, type GateState } from "@/components/content/lib/gating";
import { loadContentHub } from "@/components/content/server/page";
import { QuotaBadge } from "@/components/content/ui/QuotaBadge";
import { SavedDrafts } from "@/components/content/ui/SavedDrafts";
import { Badge, ButtonLink, EmptyState, Icon } from "@/components/ui";
import { findQuotaItem } from "@/lib/types/api";

export const metadata: Metadata = { title: "SNS·플레이스 글" };

function GateBadge({ gate }: { gate: GateState }) {
  switch (gate.kind) {
    case "ready":
      return <Badge tone="success">쓸 수 있어요</Badge>;
    case "locked":
      return <Badge tone="neutral">{gate.minPlanName ? `${gate.minPlanName}부터` : "지금 요금제에 없음"}</Badge>;
    case "needsPayment":
      return <Badge tone="warning">결제 후 사용</Badge>;
    case "needsShopInfo":
      return <Badge tone="warning">가게 정보 먼저</Badge>;
  }
}

/** /dashboard/content — SNS·플레이스 글 한눈에 보기 (모듈 E): 기능별로 쓸 수 있는지·남은 횟수, 최근 초안 */
export default async function ContentHubPage() {
  const hub = await loadContentHub();

  if (!hub.shop.name.trim()) {
    return (
      <EmptyState
        icon="store"
        title="가게 정보부터 넣어 주세요"
        description="글에는 가게 이름·동네·메뉴·이벤트가 들어가요. 가게 정보를 먼저 입력하면 바로 만들 수 있어요."
        action={<ButtonLink href="/dashboard/shop">가게 정보 입력하기</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <ul className="grid gap-3 sm:grid-cols-2" data-testid="content-features">
        {CONTENT_FEATURES.map((f) => {
          const gate = gateFor({
            plan: hub.shop.plan,
            feature: f.feature,
            actor: hub.actingAs,
            subscriptionUsable: hub.subscriptionUsable,
            hasShopName: true,
            mode: f.mode,
          });
          const quota = hub.quota ? findQuotaItem(hub.quota, f.feature, hub.actingAs) : null;
          return (
            <li key={f.feature}>
              <Link
                href={f.href}
                className="flex h-full min-h-28 flex-col rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-[17px] font-bold text-ink">{f.label}</span>
                  <GateBadge gate={gate} />
                </span>
                <span className="mt-1 text-sm leading-relaxed text-muted">{f.description}</span>
                <span className="mt-auto flex items-center justify-between gap-2 pt-3">
                  {gate.kind === "ready" ? <QuotaBadge quota={quota} /> : <span className="text-sm text-muted">요금제 안내 보기</span>}
                  <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-muted" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <SavedDrafts
        shopId={hub.shop.id}
        initialPosts={hub.posts}
        canEdit
        showKind
        title="최근 저장한 글"
        emptyText="아직 저장한 글이 없어요. 위에서 하나 골라 만들어 보세요."
      />
    </div>
  );
}
