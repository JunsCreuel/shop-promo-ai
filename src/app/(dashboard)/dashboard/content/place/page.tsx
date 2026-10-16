import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "네이버 플레이스 글" };

/** [모듈 E 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="네이버 플레이스 글" description="플레이스 소개글과 소식 글을 만들어요." icon="message" />;
}
