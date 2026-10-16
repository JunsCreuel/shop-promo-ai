import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "가게 상세" };

/** [모듈 G 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="가게 상세" description="대신 수정하기, 방문 기록 남기기." icon="store" />;
}
