import type { Metadata } from "next";
import { planAllows } from "@/components/content/lib/gating";
import { loadContentPage } from "@/components/content/server/page";
import { latestSuggestions } from "@/components/content/server/monthly";
import { GateNotice } from "@/components/content/ui/GateNotice";
import { MonthlySuggest } from "@/components/content/ui/monthly/MonthlySuggest";
import { nextYearMonth } from "@/lib/utils/time";

export const metadata: Metadata = { title: "이번 달 올릴 거리" };

/** /dashboard/content/monthly — 이번 달 올릴 거리 (P7 주제 추천 모드, 스탠다드부터) */
export default async function MonthlySuggestPage() {
  const page = await loadContentPage("P7", []);
  const thisMonth = page.today.slice(0, 7);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[19px] font-bold text-ink">이번 달 올릴 거리</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          무엇을 올릴지 고민될 때, 이번 달 주차별 인스타그램 주제를 추천받아 보세요. 항목을 누르면 바로 글을 만들 수 있어요.
        </p>
      </div>
      {page.gate.kind === "ready" ? (
        <MonthlySuggest
          shop={page.contentShop}
          today={page.today}
          actor={page.actingAs}
          initialQuota={page.quota}
          saved={await latestSuggestions(page.shop.id, [thisMonth, nextYearMonth(thisMonth)])}
          canUseInstagram={planAllows(page.shop.plan, "P4", page.actingAs)}
        />
      ) : (
        <GateNotice gate={page.gate} featureLabel="이번 달 올릴 거리" />
      )}
    </div>
  );
}
