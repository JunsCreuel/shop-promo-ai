import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOnboarding } from "@/lib/onboarding/store";
import { getProfile } from "@/lib/profile/store";
import { inStudio } from "@/lib/site/inStudio";
import { StudioShell } from "@/components/layout/StudioShell";
import AutoLoader from "@/components/auto-banner/AutoLoader";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getSiteContent } from "@/lib/content/store";
import { SiteTextProvider } from "@/components/content/SiteText";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { firstOffer } from "@/components/auto-banner/agent/firstOffer";
import { pastOrders } from "@/lib/designs/designs";
import { getTaste } from "@/lib/taste/store";
import { tasteOpen } from "@/lib/taste/tastes";
import { pickedClient } from "@/lib/clients/picked";
import { appRequestsNew } from "@/lib/clients/briefStore";
import { listAssets } from "@/lib/clients/assets";
import { assetUrl } from "@/lib/clients/assetKinds";
import { clientWish, parseMenu } from "@/lib/clients/clients";
import { ClientBar } from "@/components/admin/ClientBar";

export const metadata: Metadata = { title: "홍보물 만들기" };

/**
 * 배너 자동 제작 ( /create ). 수노 같은 작업 화면 (왼쪽 메뉴 · 만들기 칸 · 결과와 최근 작업).
 * 로그인 없이도 1·2단계를 본다 (2026-11-26 대표 승인 P-012 ③, P-013 ①): "만들기"를 누르면 로그인으로 (AutoCreate toLogin).
 * 분석·그림 API 는 그대로 로그인 필요. 저장본(?d=)은 로그인해야 연다.
 */
export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { name, d, draft } = await searchParams;
  // 관리자(매니저) 계정에만 관리 탭을 보여 준다. 실제 권한은 /admin 쪽에서 다시 확인한다
  const user = await getSessionUser();
  // 예전 주소 /create?d=… (링크·북마크) → 디자인 화면 (P-016 구조 3: 어디서 열어도 같은 화면). 로그인은 그 화면이 묻는다
  if (typeof d === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(d)) redirect(`/designs/${d}`);
  const isAdmin = user?.role === "manager";
  // 남은 크레딧 (처음이면 무료 체험 크레딧으로 만든다). Firestore 가 안 되면 숫자만 빼고 화면은 연다
  // 처음 온 원장님은 가입 후 질문부터 (답이나 건너뛰기 기록이 있으면 넘어감). Firestore 가 안 되면 질문 없이 연다
  // 가입 후 질문 답 · 남은 크레딧 · 관리자가 고친 문장을 동시에 읽는다 (차례로 읽으면 그만큼 화면이 늦게 뜬다)
  const [profile, credits, content, shopProfile, taste, past] = await Promise.all([
    user && !isAdmin ? getOnboarding(user.uid).catch(() => undefined) : undefined,
    user ? getCreditStatus(user).catch(() => null) : null,
    getSiteContent(),
    // 마이페이지에서 저장한 가게 정보 (2026-11-22 결정 15) — 관리자도 저장했으면 씀
    user ? getProfile(user.uid).catch(() => null) : null,
    // 기억한 디자인 취향 (2026-12-04)
    user ? getTaste(user).catch(() => undefined) : undefined,
    // 지난 홍보물 (먼저 제안 2026-12-04) — 디자인 취향과 같은 날부터 (개인정보처리방침 공고)
    user && tasteOpen(user.role, new Date()) ? pastOrders(user.uid).catch(() => []) : [],
  ]);
  if (user && !isAdmin && profile === null && !d) redirect("/create/welcome");
  // 관리자가 관리 가게를 골라 두었으면 그 가게 정보로 연다 (만든 홍보물은 그 가게에 묶임)
  const client = isAdmin ? await pickedClient() : null;
  const shopFor = client ? { name: client.name, phone: client.phone, address: client.address } : shopProfile;
  // 그 가게에 올려 둔 로고 · 가게 사진 (+ 판에서 눌러 넣음)
  // 로그인하면 이 화면부터라, 관리자는 새로 온 앱 요청 건수를 여기서 바로 본다
  const requests = user && isAdmin ? await appRequestsNew(user.uid).catch(() => 0) : 0;
  const assets = client ? await listAssets(client.id).catch(() => []) : [];
  const shopFiles = client ? { logos: assets.filter((a) => a.kind === "logo").map((a) => assetUrl(client.id, a.id)), photos: assets.filter((a) => a.kind === "photo").map((a) => assetUrl(client.id, a.id)) } : undefined;
  return (
    <StudioShell bare={await inStudio()} admin={isAdmin} signedIn={Boolean(user)} owner={user?.uid} requests={requests}>
      {/* 퍼널(가입→다운로드)의 "만들기 화면"은 로그인한 손님만 센다 — 로그인 전 /create(P-013 ①)는 보내지 않음 (서버가 401, 운영 콘솔 오류였음) */}
      {user && <FunnelPing step="create" />}
      {client && <ClientBar id={client.id} name={client.name} />}
      <SiteTextProvider texts={{}} lists={content.lists} admin={false}>
        {/* key: 같은 화면에서 최근 작업을 눌러 ?d= 가 바뀌면 새로 열어 그 저장본을 보여 준다 (2026-11-25 컨설팅 P0-2: 쓰던 주문서가 남아 있었음) */}
        <AutoLoader key={client ? `client-${client.id}` : typeof d === "string" ? d : draft ? "draft" : "new"} initialName={typeof name === "string" ? name.slice(0, 40) : (shopFor?.name ?? "")} initialShop={shopFor ?? undefined} initialWish={client ? clientWish(client) : ""} clientMenu={client ? parseMenu(client.menu) : undefined} forClient={Boolean(client)} shopFiles={shopFiles} initialTaste={taste} initialOffer={firstOffer(profile?.industry ?? "", past, new Date())} initialIndustry={client?.industry || (profile?.industry ?? "")} personal={!client && profile?.who === "personal"} initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} owner={user?.uid ?? ""} resumeDraft={draft === "1"} />
      </SiteTextProvider>
    </StudioShell>
  );
}
