import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/AppHeader";
import InfoTemplatesLoader from "@/components/auto-banner/InfoTemplatesLoader";

export const metadata: Metadata = { title: "정보형 X배너 템플릿" };

/** 정보형 X배너 템플릿 미리보기 ( /create/templates ) */
export default function InfoTemplatesPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <AppHeader links={[{ href: "/create", label: "자동 제작으로" }]} logout={false} />
      <div className="mx-auto max-w-[800px] px-5 pb-8 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">정보형 X배너 템플릿</h1>
      </div>
      <InfoTemplatesLoader />
    </div>
  );
}
