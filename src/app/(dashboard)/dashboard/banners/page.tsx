import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "배너" };

/** [모듈 D 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="배너" description="이벤트·메뉴판·공지 배너를 만들고 내려받아요." icon="image" />;
}
