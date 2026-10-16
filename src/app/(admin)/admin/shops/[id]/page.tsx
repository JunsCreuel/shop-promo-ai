import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { canManagerEditPlan } from "@/config/plans";
import { relativeDay, shortDate } from "@/lib/admin/dates";
import { requireAdminPageShop } from "@/lib/admin/guard";
import { AUDIT_ACTION_LABELS, PROMPT_LABELS, TRIGGERED_BY_LABELS } from "@/lib/admin/labels";
import { loadAdminShopDetail } from "@/lib/admin/shopDetail";
import { getAppUrl } from "@/lib/env";
import { ownerTitle } from "@/lib/utils/name";
import { formatKoreanDate, kstDate } from "@/lib/utils/time";
import { AdminShopHeader } from "@/components/admin/AdminShopHeader";
import { ManagerMemoForm } from "@/components/admin/ManagerMemoForm";
import { ManualActivateForm } from "@/components/admin/ManualActivateForm";
import { QuotaUsage } from "@/components/admin/QuotaUsage";
import { P9Badge, SubscriptionBadge } from "@/components/admin/StatusBadges";
import { ActAsShopButton } from "@/components/layout/ActingShop";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";

export const metadata: Metadata = { title: "가게 상세" };

/** 매니저 가게 상세: 원장님 연락처·구독·공개 주소, 대신 수정하기, 이번 달 사용량, 메모, 수동 활성화 */
export default async function AdminShopPage({ params }: PageProps<"/admin/shops/[id]">) {
  const { id } = await params;
  const { shop } = await requireAdminPageShop(id);
  const detail = await loadAdminShopDetail(shop);
  const today = kstDate();
  const publicUrl = shop.slug && shop.status === "published" ? `${getAppUrl()}/s/${shop.slug}` : null;
  const canActAs = canManagerEditPlan(shop.plan);
  const { owner, subscription } = detail;

  return (
    <div>
      <AdminShopHeader shop={shop} description={owner ? `${ownerTitle(owner.name)}의 가게` : undefined} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="가게·원장님 정보">
          <dl className="space-y-3 text-[15px]">
            <InfoRow label="원장님">
              {owner ? (
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{ownerTitle(owner.name)}</span>
                  {owner.email && (
                    <a href={`mailto:${owner.email}`} className="break-all text-brand-700 hover:underline">
                      {owner.email}
                    </a>
                  )}
                  {owner.phone && (
                    <a href={`tel:${owner.phone.replace(/[^0-9+]/g, "")}`} className="text-brand-700 hover:underline">
                      {owner.phone}
                    </a>
                  )}
                </span>
              ) : (
                <span className="text-muted">원장님 정보를 찾지 못했어요</span>
              )}
            </InfoRow>
            <InfoRow label="구독">
              <span className="flex flex-col gap-1">
                <span>
                  <SubscriptionBadge status={subscription?.status ?? null} />
                </span>
                {subscription?.nextBillingAt && (
                  <span className="text-sm text-muted">다음 결제일 {formatKoreanDate(subscription.nextBillingAt)}</span>
                )}
                {subscription?.currentPeriodEnd && (
                  <span className="text-sm text-muted">이용 기간 끝 {formatKoreanDate(subscription.currentPeriodEnd)}</span>
                )}
                {subscription?.cancelAtPeriodEnd && <span className="text-sm text-muted">기간이 끝나면 해지돼요</span>}
              </span>
            </InfoRow>
            <InfoRow label="공개 주소">
              {publicUrl ? (
                <span className="flex flex-col gap-2">
                  <code className="break-all rounded-lg bg-subtle px-2 py-1 text-sm">{publicUrl}</code>
                  <span className="flex flex-wrap gap-2">
                    <CopyButton text={publicUrl} label="주소 복사" />
                    <ButtonLink href={`/s/${shop.slug}`} variant="secondary" size="sm" target="_blank" rel="noopener noreferrer">
                      <Icon name="external" className="h-4 w-4" />
                      열어 보기
                    </ButtonLink>
                  </span>
                </span>
              ) : (
                <span className="text-muted">{shop.slug ? `비공개 (주소 /s/${shop.slug})` : "아직 주소가 없어요"}</span>
              )}
            </InfoRow>
            <InfoRow label="공개 전 검사">
              <P9Badge status={detail.landingP9} prefix="" />
            </InfoRow>
            <InfoRow label="가입">{formatKoreanDate(shop.createdAt)}</InfoRow>
          </dl>
        </Card>

        <Card title="대신 수정하기" description="원장님과 같은 편집 화면으로 들어가요. 위쪽에 '매니저 모드' 띠가 보여요.">
          {canActAs ? (
            <div className="space-y-3">
              <ActAsShopButton shopId={shop.id} />
              <div className="flex flex-wrap gap-2">
                <ActAsShopButton shopId={shop.id} to="/dashboard/shop" label="가게 정보" variant="secondary" />
                <ActAsShopButton shopId={shop.id} to="/dashboard/design" label="페이지 문구" variant="secondary" />
                <ActAsShopButton shopId={shop.id} to="/dashboard/banners" label="배너" variant="secondary" />
                <ActAsShopButton shopId={shop.id} to="/dashboard/content" label="SNS 글" variant="secondary" />
              </div>
            </div>
          ) : (
            <Notice tone="info" title="이 가게는 보기만 할 수 있어요">
              대신 수정하기는 프리미엄 가게에서만 할 수 있어요. 라이트·스탠다드 가게는 원장님이 직접 고쳐요.
            </Notice>
          )}
        </Card>

        <Card title="이번 달 AI 생성" className="lg:col-span-2">
          <QuotaUsage quota={detail.quota} usage={detail.usage} />
        </Card>

        <Card title="매니저 메모">
          <ManagerMemoForm shopId={shop.id} initialMemo={shop.managerMemo} />
        </Card>

        <Card
          title="최근 방문"
          actions={
            <Link href={`/admin/shops/${shop.id}/visits`} className="text-sm font-semibold text-brand-700 hover:underline">
              방문 기록 보기
            </Link>
          }
        >
          {detail.recentVisits.length === 0 ? (
            <p className="text-sm text-muted">아직 방문 기록이 없어요.</p>
          ) : (
            <ul className="space-y-3">
              {detail.recentVisits.map((v) => {
                const open = v.todo.filter((t) => !t.done).length;
                return (
                  <li key={v.id} className="rounded-xl bg-subtle px-3 py-2.5 text-sm">
                    <p className="font-semibold">{formatKoreanDate(v.date)} 방문</p>
                    {v.notes && <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-muted">{v.notes}</p>}
                    <p className="mt-1 text-muted">
                      남은 할 일 {open}개
                      {v.nextVisitAt && ` · 다음 방문 ${shortDate(v.nextVisitAt, today)} (${relativeDay(v.nextVisitAt, today)})`}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="최근 AI 생성" description="문구 내용은 대신 수정하기 화면에서 볼 수 있어요.">
          {detail.generations.length === 0 ? (
            <p className="text-sm text-muted">아직 생성 기록이 없어요.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {detail.generations.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="font-semibold">{PROMPT_LABELS[g.promptId]}</span>
                    <span className="ml-2 text-muted">
                      {TRIGGERED_BY_LABELS[g.triggeredBy]} · {shortDate(g.createdAt.slice(0, 10), today)}
                    </span>
                  </span>
                  <span className="flex gap-1">
                    {g.p9Status && g.p9Status !== "none" && <P9Badge status={g.p9Status} prefix="검사" />}
                    {g.warningCount > 0 && <Badge tone="warning">경고 {g.warningCount}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="요금제 수동 활성화" description="PG 결제 전에 계좌이체로 받은 가게를 켤 때 써요. 금액은 기록하지 않아요.">
          <ManualActivateForm shopId={shop.id} shopName={shop.name} currentPlan={shop.plan} today={today} />
        </Card>

        <Card title="매니저 작업 기록" className="lg:col-span-2">
          {detail.audit === null ? (
            <p className="text-sm text-muted">작업 기록을 읽지 못했어요.</p>
          ) : detail.audit.length === 0 ? (
            <p className="text-sm text-muted">아직 기록이 없어요.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {detail.audit.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{AUDIT_ACTION_LABELS[a.action] ?? a.action}</span>
                  <span className="text-muted">
                    {a.managerName || "매니저"} · {formatKoreanDate(a.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-2">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
