import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "이벤트 제안" };

/** [모듈 E 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="이벤트 제안" description="다음 달 이벤트 아이디어 3가지를 받아 보세요." icon="calendar" />;
}
