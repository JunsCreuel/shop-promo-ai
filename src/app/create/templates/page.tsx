import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import { getSessionUser } from "@/lib/auth/session";
import InfoTemplatesLoader from "@/components/auto-banner/InfoTemplatesLoader";

export const metadata: Metadata = { title: "정보형 X배너 템플릿" };

/** 정보형 X배너 템플릿 미리보기 ( /create/templates ) */
export default async function InfoTemplatesPage() {
  const user = await getSessionUser();
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      <div className="lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-[800px] px-5 pb-8 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">정보형 X배너 템플릿</h1>
      </div>
      <InfoTemplatesLoader />
      </div>
    </StudioShell>
  );
}
