import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "가게 목록" };

/** [모듈 G 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="가게 목록" description="전체 가게의 요금제·결제 상태와 다음 방문일을 봐요." icon="users" />;
}
