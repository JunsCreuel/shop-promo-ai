import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "방문 기록" };

/** [모듈 G 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="방문 기록" description="방문 메모와 할 일, 다음 방문일을 남겨요." icon="calendar" />;
}
