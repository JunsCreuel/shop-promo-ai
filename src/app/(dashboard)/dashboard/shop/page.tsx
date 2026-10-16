import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "가게 정보" };

/** [모듈 B 이 구현] 지금은 자리만 있다. */
export default function Page() {
  return <ComingSoon title="가게 정보" description="기본 정보, 메뉴·가격, 이벤트, 사진을 입력해요." icon="store" />;
}
