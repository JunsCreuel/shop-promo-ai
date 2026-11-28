import type { Metadata } from "next";
import EditorLoader from "@/components/banner-editor/EditorLoader";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { printHqAllowed, screenOnly, watermarkOn } from "@/lib/credits/plans";

// 2026-11-25 P-001 #26: 포스터·피드를 고치는 중에도 브라우저 탭이 "배너 편집"이었음
export const metadata: Metadata = { title: "디자인 수정" };

/** 배너 편집기 ( /banner ). 로그인해야 들어온다 (proxy.ts). ?d=… 이면 내 디자인을 연다 */
export default async function BannerPage({ searchParams }: PageProps<"/banner">) {
  const { d, tool } = await searchParams;
  // 펼친 채로 열 도구 (?tool=, P-016 구조 4 W5 · P-025 위치 옮기기·지우기)
  const pick = tool === "text" || tool === "photo" || tool === "size" || tool === "move" ? tool : null;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  const hq = Boolean(credits && (credits.unlimited || printHqAllowed(credits.plan)));
  const watermark = Boolean(credits && !credits.unlimited && watermarkOn(credits.plan));
  const screen = Boolean(credits && !credits.unlimited && screenOnly(credits.plan));
  return <EditorLoader designId={typeof d === "string" ? d.slice(0, 40) : null} hq={hq} watermark={watermark} screenOnly={screen} unlimited={Boolean(credits?.unlimited)} tool={pick} />;
}
