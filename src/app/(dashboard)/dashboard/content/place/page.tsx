import type { Metadata } from "next";
import { loadContentPage } from "@/components/content/server/page";
import { GateNotice } from "@/components/content/ui/GateNotice";
import { PlaceStudio } from "@/components/content/ui/place/PlaceStudio";
import { SavedDrafts } from "@/components/content/ui/SavedDrafts";

export const metadata: Metadata = { title: "네이버 플레이스 글" };

/** /dashboard/content/place — 네이버 플레이스 소개글·대표 키워드, 소식 글 (P5, 라이트부터) */
export default async function PlacePage() {
  const page = await loadContentPage("P5", ["placeIntro", "placeNews"]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[19px] font-bold text-ink">네이버 플레이스 글</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">
          손님이 네이버 지도에서 찾을 때 보는 소개글과 소식 글이에요. 동네·업종·대표 메뉴 이름을 자연스럽게 넣어 써요.
        </p>
      </div>
      {page.gate.kind === "ready" ? (
        <PlaceStudio shop={page.contentShop} today={page.today} actor={page.actingAs} initialQuota={page.quota} initialPosts={page.posts} />
      ) : (
        <>
          <GateNotice gate={page.gate} featureLabel="플레이스 글" />
          {page.posts.length > 0 && <SavedDrafts shopId={page.shop.id} initialPosts={page.posts} canEdit showKind title="저장한 플레이스 초안" />}
        </>
      )}
    </div>
  );
}
