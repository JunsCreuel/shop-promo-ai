import type { Metadata } from "next";
import { oneLine } from "@/components/content/lib/captions";
import { idSchema } from "@/components/content/lib/postSchemas";
import { isInstagramTopic } from "@/components/content/lib/topics";
import { loadContentPage } from "@/components/content/server/page";
import { GateNotice } from "@/components/content/ui/GateNotice";
import { InstagramStudio, type InstagramPrefill } from "@/components/content/ui/instagram/InstagramStudio";
import { SavedDrafts } from "@/components/content/ui/SavedDrafts";

export const metadata: Metadata = { title: "인스타그램 게시물" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * 주소의 ?topic=&menuId=&eventId=&request= 로 미리 채우기 ("이번 달 올릴 거리"에서 넘어올 때).
 * 주소 값은 누구나 바꿀 수 있으므로 모양을 검사하고, 가게에 없는 id 는 화면이 무시한다.
 */
function parsePrefill(params: Record<string, string | string[] | undefined>): InstagramPrefill {
  const topic = first(params.topic);
  const eventId = idSchema.safeParse(first(params.eventId));
  const menuId = idSchema.safeParse(first(params.menuId));
  const request = oneLine(first(params.request) ?? "").slice(0, 200);
  return {
    topic: isInstagramTopic(topic) ? topic : undefined,
    eventId: eventId.success ? eventId.data : undefined,
    menuId: menuId.success ? menuId.data : undefined,
    request: request || undefined,
  };
}

/** /dashboard/content/instagram — 인스타그램 게시물 (P4, 스탠다드부터) */
export default async function InstagramPage({ searchParams }: PageProps<"/dashboard/content/instagram">) {
  const page = await loadContentPage("P4", ["instagram"]);
  const prefill = parsePrefill(await searchParams);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[19px] font-bold text-ink">인스타그램 게시물</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">주제를 고르면 캡션·해시태그·사진 위 문구를 만들어요. 혜택·기간은 가게 정보에서 그대로 붙어요.</p>
      </div>
      {page.gate.kind === "ready" ? (
        <InstagramStudio
          shop={page.contentShop}
          today={page.today}
          actor={page.actingAs}
          initialQuota={page.quota}
          initialPosts={page.posts}
          prefill={prefill}
        />
      ) : (
        <>
          <GateNotice gate={page.gate} featureLabel="인스타그램 게시물" />
          {page.posts.length > 0 && <SavedDrafts shopId={page.shop.id} initialPosts={page.posts} canEdit title="저장한 인스타그램 초안" />}
        </>
      )}
    </div>
  );
}
