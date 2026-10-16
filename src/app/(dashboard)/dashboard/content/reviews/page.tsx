import type { Metadata } from "next";
import { loadContentPage } from "@/components/content/server/page";
import { GateNotice } from "@/components/content/ui/GateNotice";
import { ReviewReplyStudio } from "@/components/content/ui/reviews/ReviewReplyStudio";
import { SavedDrafts } from "@/components/content/ui/SavedDrafts";

export const metadata: Metadata = { title: "리뷰 답글" };

/** /dashboard/content/reviews — 플레이스 리뷰 답글 초안 (P10, 스탠다드부터) */
export default async function ReviewRepliesPage() {
  const page = await loadContentPage("P10", ["reviewReply"]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[19px] font-bold text-ink">리뷰 답글</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          손님 리뷰를 붙여 넣으면 답글 후보 2개를 만들어요. 원장님이 고르고 확인한 뒤에 직접 올려요.
        </p>
      </div>
      {page.gate.kind === "ready" ? (
        <ReviewReplyStudio shop={page.contentShop} actor={page.actingAs} initialQuota={page.quota} initialPosts={page.posts} />
      ) : (
        <>
          <GateNotice gate={page.gate} featureLabel="리뷰 답글" />
          {page.posts.length > 0 && <SavedDrafts shopId={page.shop.id} initialPosts={page.posts} canEdit title="저장한 리뷰 답글" />}
        </>
      )}
    </div>
  );
}
