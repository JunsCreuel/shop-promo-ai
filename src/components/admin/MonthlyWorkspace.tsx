"use client";

import { useState } from "react";
import type { QuotaRemaining } from "@/lib/ai/types";
import type { AdminMonthlyView, ShopRefNames } from "@/lib/admin/types";
import { MonthlyPlanPanel, type VisitChoice } from "./MonthlyPlanPanel";
import { MonthlyReportPanel } from "./MonthlyReportPanel";

/** 한 달치 계획·리포트 화면. 두 칸이 같은 월간 문서를 나눠 쓰므로 여기서 한 번에 들고 있는다. */
export function MonthlyWorkspace({
  shopId,
  initialMonthly,
  visits,
  refs,
  today,
  remainingPlan,
  remainingReport,
}: {
  shopId: string;
  initialMonthly: AdminMonthlyView;
  visits: VisitChoice[];
  refs: ShopRefNames;
  today: string;
  remainingPlan: QuotaRemaining | null;
  remainingReport: QuotaRemaining | null;
}) {
  const [monthly, setMonthly] = useState(initialMonthly);
  return (
    <div className="space-y-5">
      <MonthlyPlanPanel
        shopId={shopId}
        monthly={monthly}
        onMonthly={setMonthly}
        visits={visits}
        refs={refs}
        today={today}
        remaining={remainingPlan}
      />
      <MonthlyReportPanel shopId={shopId} monthly={monthly} onMonthly={setMonthly} remaining={remainingReport} />
    </div>
  );
}
