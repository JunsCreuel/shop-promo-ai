import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = { title: "회원가입" };

export default async function SignupPage() {
  if (await getSessionUser()) redirect("/dashboard");

  return (
    <>
      <h1 className="text-[22px] font-bold text-ink">회원가입</h1>
      <p className="mt-1.5 mb-6 text-[15px] text-muted">
        가입하고 가게 정보를 넣으면 가게 페이지와 배너를 바로 만들 수 있어요.
      </p>
      <SignupForm />
    </>
  );
}
