import type { Metadata } from "next";
import { ReviewScreen } from "@/components/review/ReviewScreen";
import { Logo } from "@/components/ui/Logo";
import { getReview } from "@/lib/reviews/store";

type Props = { params: Promise<{ token: string }> };

/** 링크를 받은 사람만 여는 화면. 검색에 나오지 않게 하고, 주소를 다른 사이트에 넘기지 않는다 */
export const metadata: Metadata = { title: "시안 확인", robots: { index: false, follow: false }, referrer: "same-origin" };

/** /review/{token} — 사장님 시안 확인 (로그인 없음) */
export default async function ReviewPage({ params }: Props) {
  const view = await getReview((await params).token);
  if (view) return <ReviewScreen key={view.token} view={view} />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-120 flex-col justify-center gap-4 px-4">
      <Logo className="text-base" />
      <h1 className="text-xl font-bold">시안을 찾을 수 없어요</h1>
      <p className="text-base text-body">담당자에게 링크를 다시 받아 주세요.</p>
    </main>
  );
}
