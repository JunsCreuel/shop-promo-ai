import type { Metadata } from "next";
import EditorLoader from "@/components/banner-editor/EditorLoader";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { printHqAllowed, screenOnly, watermarkOn } from "@/lib/credits/plans";

export const metadata: Metadata = { title: "배너 편집" };

/** 배너 편집기 ( /banner ). 로그인해야 들어온다 (proxy.ts). ?d=… 이면 내 디자인을 연다 */
export default async function BannerPage({ searchParams }: PageProps<"/banner">) {
  const { d } = await searchParams;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  const hq = Boolean(credits && (credits.unlimited || printHqAllowed(credits.plan)));
  const watermark = Boolean(credits && !credits.unlimited && watermarkOn(credits.plan));
  const screen = Boolean(credits && !credits.unlimited && screenOnly(credits.plan));
  return <EditorLoader designId={typeof d === "string" ? d.slice(0, 40) : null} hq={hq} watermark={watermark} screenOnly={screen} />;
}
