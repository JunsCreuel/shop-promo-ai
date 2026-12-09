import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { APP_NAME, INVITE_CODE } from "@/lib/clients/app";
import { JoinButton } from "@/components/app/JoinButton";

export const metadata: Metadata = { title: APP_NAME };

/** 사장님 앱 초대 링크 ( /app/join/코드 ): 로그인 → "가게 연결하기" → /app */
export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/app/join/${code}`)}`);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[560px] flex-col justify-center px-6 text-center">
      <h1 className="text-xl font-bold">{APP_NAME}</h1>
      {INVITE_CODE.test(code) ? <JoinButton code={code} /> : <p className="mt-3 text-base text-body">초대 링크가 맞지 않아요.</p>}
    </div>
  );
}
