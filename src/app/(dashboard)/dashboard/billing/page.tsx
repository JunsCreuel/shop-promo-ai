import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "요금제·결제" };

/** [모듈 F 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="요금제·결제" description="요금제를 고르고 결제 내역을 확인해요." icon="card" />;
}
