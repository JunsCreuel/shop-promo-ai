import type { Metadata } from "next";
import Link from "next/link";
import { PLANS, QUOTAS_ARE_PLACEHOLDERS } from "@/config/plans";
import { requireDashboardContext } from "@/lib/auth/context";
import { buildChecklist } from "@/lib/dashboard/checklist";
import { getLandingContent } from "@/lib/db/content";
import { getAppUrl } from "@/lib/env";
import { getQuotaSummary } from "@/lib/quota/summary";
import { SUBSCRIPTION_STATUS_LABELS } from "@/lib/types";
import { ownerTitle } from "@/lib/utils/name";
import { formatKoreanDate } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "홈" };

/** 대시보드 홈: 가게 상태, 요금제, 남은 생성 횟수, 다음 할 일 */
export default async function DashboardHomePage() {
  const { user, shop, subscription, actingAs } = await requireDashboardContext();

  if (!shop) {
    return (
      <div>
        <PageHeader title={`${ownerTitle(user.name)}, 반가워요`} description="가게 정보부터 입력하면 페이지와 배너를 만들 수 있어요." />
        <EmptyState
          icon="store"
          title="아직 가게 정보가 없어요"
          description="가게 이름, 동네, 메뉴와 가격을 넣어 주세요. 한 번만 넣으면 페이지와 배너에 같이 쓰여요."
          action={<ButtonLink href="/dashboard/shop">가게 정보 입력하기</ButtonLink>}
        />
      </div>
    );
  }

  const [landing, quota] = await Promise.all([getLandingContent(shop.id), getQuotaSummary(shop)]);
  const checklist = buildChecklist(shop, landing);
  const doneCount = checklist.filter((c) => c.done).length;
  const plan = PLANS[shop.plan];
  const publicUrl = shop.slug ? `${getAppUrl()}/s/${shop.slug}` : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={actingAs === "manager" ? `${shop.name} 관리` : `${ownerTitle(user.name)}, 안녕하세요`}
        description="오늘 할 일을 확인해 보세요."
      />

      <Card title="가게 페이지">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={shop.status === "published" ? "success" : "neutral"}>
            {shop.status === "published" ? "공개 중" : "비공개"}
          </Badge>
          {shop.publishedAt && shop.status === "published" && (
            <span className="text-sm text-muted">{formatKoreanDate(shop.publishedAt)} 공개</span>
          )}
        </div>
        {publicUrl ? (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-subtle px-3 py-2 text-sm text-ink">{publicUrl}</code>
            <div className="flex gap-2">
              <CopyButton text={publicUrl} label="주소 복사" />
              <ButtonLink href={`/s/${shop.slug}`} variant="secondary" size="sm" target="_blank" rel="noopener noreferrer">
                <Icon name="external" className="h-4 w-4" />
                열어 보기
              </ButtonLink>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">공개하면 가게 주소가 생겨요.</p>
        )}
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card title="요금제">
          <p className="text-[17px] font-bold">{plan.name}</p>
          <p className="mt-1 text-sm text-muted">
            {subscription ? SUBSCRIPTION_STATUS_LABELS[subscription.status] : "아직 결제 전이에요."}
          </p>
          {subscription?.nextBillingAt && (
            <p className="mt-1 text-sm text-muted">다음 결제일 {formatKoreanDate(subscription.nextBillingAt)}</p>
          )}
          <Link href="/dashboard/billing" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
            요금제·결제 보기
          </Link>
        </Card>

        <Card title="이번 달 AI 생성">
          {quota ? (
            <ul className="space-y-1.5 text-[15px]">
              {quota.owner
                .filter((item) => item.enabled)
                .map((item) => (
                  <li key={item.feature} className="flex justify-between gap-2">
                    <span className="text-muted">{item.label}</span>
                    <span className="font-semibold">
                      {item.remaining} / {item.limit}
                    </span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">남은 횟수 보기는 준비 중이에요.</p>
          )}
          {QUOTAS_ARE_PLACEHOLDERS && <p className="mt-3 text-xs text-muted">지금 한도는 시험용 임시값이에요.</p>}
        </Card>
      </div>

      <Card title="다음 할 일" description={`${checklist.length}개 중 ${doneCount}개 완료`} flush>
        <ul className="divide-y divide-line">
          {checklist.map((item) => (
            <li key={item.id}>
              <Link href={item.href} className="flex items-start gap-3 px-5 py-4 hover:bg-subtle">
                <span
                  className={cn(
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                    item.done ? "border-brand-600 bg-brand-600 text-white" : "border-line text-transparent",
                  )}
                >
                  <Icon name="check" className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[15px] font-semibold", item.done && "text-muted")}>{item.label}</span>
                  {!item.done && <span className="mt-0.5 block text-sm text-muted">{item.description}</span>}
                </span>
                <Icon name="chevronRight" className="mt-0.5 h-5 w-5 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
