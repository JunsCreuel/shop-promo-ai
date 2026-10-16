import type { Metadata } from "next";
import { loadContentPage } from "@/components/content/server/page";
import { EventIdeasStudio } from "@/components/content/ui/events/EventIdeasStudio";
import { GateNotice } from "@/components/content/ui/GateNotice";
import { SavedDrafts } from "@/components/content/ui/SavedDrafts";

export const metadata: Metadata = { title: "이벤트 제안" };

/** /dashboard/content/events — 이벤트 아이디어 3가지 (P6, 스탠다드부터) */
export default async function EventIdeasPage() {
  const page = await loadContentPage("P6", ["eventIdeas"]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[19px] font-bold text-ink">이벤트 제안</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          작은 가게가 감당할 수 있는 이벤트 아이디어 3가지를 드려요. 할인율·기간 같은 숫자는 원장님이 정해요.
        </p>
      </div>
      {page.gate.kind === "ready" ? (
        <EventIdeasStudio shop={page.contentShop} today={page.today} actor={page.actingAs} initialQuota={page.quota} initialPosts={page.posts} />
      ) : (
        <>
          <GateNotice gate={page.gate} featureLabel="이벤트 제안" />
          {page.posts.length > 0 && <SavedDrafts shopId={page.shop.id} initialPosts={page.posts} canEdit title="저장한 이벤트 제안" />}
        </>
      )}
    </div>
  );
}
