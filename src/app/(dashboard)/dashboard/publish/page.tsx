import type { Metadata } from "next";
import { requireDashboardShop } from "@/lib/auth/context";
import { getAppUrl } from "@/lib/env";
import { isSubscriptionUsable, type CopySource } from "@/lib/types";
import { publishReadiness } from "@/lib/templates/readiness";
import { loadLandingState } from "@/lib/templates/server";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { LandingTemplate } from "@/components/templates/LandingTemplate";
import { PreviewFrame } from "@/components/templates/publish/PreviewFrame";
import { PublishPanel } from "@/components/templates/publish/PublishPanel";
import { PublishSlugCard } from "@/components/templates/publish/PublishSlugCard";

export const metadata: Metadata = { title: "미리보기·공개" };

/**
 * /dashboard/publish — 손님 페이지 미리보기, 공개 전 검사(P9) 후 공개/비공개, 가게 주소
 * 미리보기는 손님 페이지(/s/[slug])와 같은 함수(buildLandingView)·같은 템플릿으로 그린다.
 */
export default async function PublishPage() {
  const { shop, subscription } = await requireDashboardShop();
  const { landing, slotDefs, view, publicCopy } = await loadLandingState(shop);

  const readiness = publishReadiness({
    shop,
    subscriptionUsable: isSubscriptionUsable(subscription),
    publicCopy,
    view,
  });
  const slotLabels = Object.fromEntries(slotDefs.map((d) => [d.slotId, d.label]));
  const sources: Record<string, CopySource> = Object.fromEntries(publicCopy.items.map((i) => [i.path, i.source]));
  const p9 = landing?.p9;
  const checkedAt = p9?.checkedAt ?? null;
  const stale = checkedAt === null || publicCopy.items.some((i) => i.updatedAt > checkedAt);
  const published = shop.status === "published";

  return (
    <div className="space-y-6">
      <PageHeader title="미리보기·공개" description="손님에게 보일 모습을 확인하고 가게 페이지를 공개해요." />

      <div id="slug" className="scroll-mt-28">
        <PublishSlugCard
          shopId={shop.id}
          slug={shop.slug}
          shopName={shop.name}
          neighborhood={shop.region.neighborhood}
          published={published}
          appUrl={getAppUrl()}
        />
      </div>

      <Card title="공개하기">
        <PublishPanel
          shopId={shop.id}
          published={published}
          publicPath={shop.slug ? `/s/${shop.slug}` : null}
          publishedAt={shop.publishedAt}
          blockers={readiness.blockers}
          warnings={readiness.warnings}
          slotLabels={slotLabels}
          sources={sources}
          lastCheck={{ status: p9?.status ?? "none", checkedAt, stale }}
        />
      </Card>

      <section aria-labelledby="preview-title" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="preview-title" className="text-[19px] font-bold text-ink">
              미리보기
            </h2>
            <p className="mt-1 text-sm text-muted">손님 화면과 똑같이 보여요. 숨겨진 칸은 여기서도 보이지 않아요.</p>
          </div>
          <ButtonLink href="/dashboard/design" variant="ghost" size="md">
            문구·디자인 고치기
          </ButtonLink>
        </div>
        <PreviewFrame>
          <LandingTemplate view={view} />
        </PreviewFrame>
      </section>
    </div>
  );
}
