import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "인스타그램 게시물" };

/** [모듈 E 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="인스타그램 게시물" description="주제를 고르면 게시물 글을 만들어요." icon="message" />;
}
