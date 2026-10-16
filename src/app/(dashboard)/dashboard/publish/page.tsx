import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "미리보기·공개" };

/** [모듈 C 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="미리보기·공개" description="휴대폰 화면으로 미리 보고 가게 페이지를 공개해요." icon="eye" />;
}
