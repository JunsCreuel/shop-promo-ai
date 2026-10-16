import type { Metadata } from "next";
import { connection } from "next/server";
import { PasswordResetForm } from "@/components/auth/PasswordResetForm";

export const metadata: Metadata = { title: "비밀번호 찾기" };

export default async function ResetPasswordPage() {
  // 요청마다 그린다 (보안 헤더의 nonce 를 붙이기 위해)
  await connection();
  return (
    <>
      <h1 className="text-[22px] font-bold text-ink">비밀번호 찾기</h1>
      <p className="mt-1.5 mb-6 text-[15px] text-muted">
        가입한 이메일을 넣어 주시면 비밀번호를 다시 정하는 링크를 보내 드려요.
      </p>
      <PasswordResetForm />
    </>
  );
}
