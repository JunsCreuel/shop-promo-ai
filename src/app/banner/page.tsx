import type { Metadata } from "next";
import EditorLoader from "@/components/banner-editor/EditorLoader";

export const metadata: Metadata = { title: "배너 편집" };

/** 배너 편집기 ( /banner ). 로그인해야 들어온다 (proxy.ts). ?d=… 이면 내 디자인을 연다 */
export default async function BannerPage({ searchParams }: PageProps<"/banner">) {
  const { d } = await searchParams;
  return <EditorLoader designId={typeof d === "string" ? d.slice(0, 40) : null} />;
}
