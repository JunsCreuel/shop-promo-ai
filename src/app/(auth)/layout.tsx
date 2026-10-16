import Link from "next/link";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";

/** 로그인·회원가입 화면 틀 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-10">
      <Link href="/" className="text-[17px] font-bold text-ink">
        {SITE.name}
      </Link>
      <div className="mt-8 w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {children}
      </div>
    </div>
  );
}
