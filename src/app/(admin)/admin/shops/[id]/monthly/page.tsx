import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "월간 계획·리포트" };

/** [모듈 G 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="월간 계획·리포트" description="프리미엄 매장의 월간 콘텐츠 계획과 리포트." icon="chart" />;
}
