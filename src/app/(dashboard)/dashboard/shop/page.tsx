import type { Metadata } from "next";
import { requireDashboardContext } from "@/lib/auth/context";
import { getAppUrl } from "@/lib/env";
import { toShopEditorData } from "@/lib/shop/editorData";
import { SHOP_SECTIONS, type ShopSection } from "@/lib/shop/schemas";
import { ownerTitle } from "@/lib/utils/name";
import { CreateShopForm } from "@/components/shop/CreateShopForm";
import { ShopEditor } from "@/components/shop/ShopEditor";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "가게 정보" };

function parseSection(value: string | string[] | undefined): ShopSection {
  const v = Array.isArray(value) ? value[0] : value;
  return (SHOP_SECTIONS as readonly string[]).includes(v ?? "") ? (v as ShopSection) : "basic";
}

/**
 * /dashboard/shop — 가게 정보 입력 (모듈 B)
 * - 가게가 없는 원장님: 가게 만들기
 * - 가게가 있으면: 구역별 입력 화면. 매니저는 "대신 수정하기"로 고른 프리미엄 가게만 (requireDashboardContext 가 확인)
 * 화면(클라이언트)에는 가게 문서를 통째로 보내지 않고 입력에 필요한 값만 보낸다 (toShopEditorData).
 */
export default async function ShopPage({ searchParams }: PageProps<"/dashboard/shop">) {
  const { user, shop, actingAs } = await requireDashboardContext();
  const appUrl = getAppUrl();

  if (!shop) {
    // 여기 오는 사람은 가게가 없는 원장님뿐이다 (가게 없는 매니저는 requireDashboardContext 가 /admin 으로 보냄)
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title={`${ownerTitle(user.name)}, 가게를 등록해 주세요`} description="한 번만 넣으면 가게 페이지·배너·SNS 글에 같이 쓰여요." />
        <CreateShopForm appUrl={appUrl} />
      </div>
    );
  }

  const section = parseSection((await searchParams).section);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="가게 정보"
        description="여기 적은 내용이 가게 페이지·배너·SNS 글의 원본이에요. 구역마다 따로 저장돼요."
      />
      <ShopEditor initialData={toShopEditorData(shop)} initialSection={section} actingAs={actingAs} appUrl={appUrl} />
    </div>
  );
}
