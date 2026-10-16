import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "템플릿·문구" };

/** [모듈 C 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="템플릿·문구" description="템플릿을 고르고 AI 문구를 만들어요." icon="layout" />;
}
