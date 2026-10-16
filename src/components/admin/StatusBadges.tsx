import { PLANS } from "@/config/plans";
import { P9_STATUS_LABELS, SUBSCRIPTION_NONE_LABEL } from "@/lib/admin/labels";
import { SUBSCRIPTION_STATUS_LABELS, type P9Status, type PlanId, type ShopStatus, type SubscriptionStatus } from "@/lib/types";
import { Badge, type BadgeTone } from "@/components/ui/Badge";

/** 매니저 화면의 작은 상태 표시들 */

const PLAN_TONES: Record<PlanId, BadgeTone> = { lite: "neutral", standard: "info", premium: "brand" };

export function PlanBadge({ plan }: { plan: PlanId }) {
  return <Badge tone={PLAN_TONES[plan]}>{PLANS[plan].name}</Badge>;
}

const SUBSCRIPTION_TONES: Record<SubscriptionStatus, BadgeTone> = {
  active: "success",
  trialing: "info",
  manual: "success",
  past_due: "danger",
  canceled: "neutral",
};

export function SubscriptionBadge({ status }: { status: SubscriptionStatus | null }) {
  if (!status) return <Badge tone="warning">{SUBSCRIPTION_NONE_LABEL}</Badge>;
  return <Badge tone={SUBSCRIPTION_TONES[status]}>{SUBSCRIPTION_STATUS_LABELS[status]}</Badge>;
}

export function PublishBadge({ status }: { status: ShopStatus }) {
  return <Badge tone={status === "published" ? "success" : "neutral"}>{status === "published" ? "공개 중" : "비공개"}</Badge>;
}

const P9_TONES: Record<P9Status, BadgeTone> = {
  none: "neutral",
  pass: "success",
  warn: "warning",
  block: "danger",
  failed: "danger",
};

export function P9Badge({ status, prefix = "공개 전 검사" }: { status: P9Status; prefix?: string }) {
  return (
    <Badge tone={P9_TONES[status]}>
      {prefix ? `${prefix} ` : ""}
      {P9_STATUS_LABELS[status]}
    </Badge>
  );
}
