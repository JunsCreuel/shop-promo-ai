import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getOnboarding } from "@/lib/onboarding/store";
import { Welcome } from "@/components/onboarding/Welcome";

export const metadata: Metadata = { title: "시작하기" };

/** 가입 후 질문 ( /create/welcome ). 이미 답했으면 내 디자인으로 */
export default async function WelcomePage() {
  const user = await requireUser();
  const done = await getOnboarding(user.uid).catch(() => null);
  if (done) redirect("/designs");
  return <Welcome />;
}
