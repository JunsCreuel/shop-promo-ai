import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "리뷰 답글" };

/** [모듈 E 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="리뷰 답글" description="리뷰를 붙여 넣으면 답글 초안을 만들어요." icon="message" />;
}
