import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { listDesigns } from "@/lib/designs/designs";
import { SIZE_SHORT } from "@/components/auto-banner/options";
import { DeleteDesignButton } from "@/components/auto-banner/DeleteDesignButton";
import { LogoutButton } from "@/components/auth/LogoutButton";

export const metadata: Metadata = { title: "내 디자인" };

/** 내 디자인 ( /designs ). 만든 디자인 목록, 누르면 배너 만들기 화면에서 이어서 고친다 */
export default async function DesignsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/designs");
  const designs = await listDesigns(user).catch(() => null);
  const date = (iso: string) => (iso ? new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap font-display text-lg font-bold">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <Link href="/create" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              배너 만들기
            </Link>
            <LogoutButton className="h-11 px-3" />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-5 py-12">
        <div className="flex items-end justify-between gap-4">
          <h1 className="text-2xl font-bold">내 디자인</h1>
          <Link href="/create" className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800">
            새로 만들기
          </Link>
        </div>
        {designs === null ? (
          <p className="mt-10 text-sm text-danger">목록을 불러오지 못했어요.</p>
        ) : designs.length === 0 ? (
          <p className="mt-10 text-sm text-muted">아직 만든 디자인이 없어요.</p>
        ) : (
          <ul className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
            {designs.map((d) => (
              <li key={d.id} className="group relative">
                <Link href={d.mode === "editor" ? `/banner?d=${d.id}` : d.mode === "cards" ? `/create/cards?d=${d.id}` : `/create?d=${d.id}`} className="press block overflow-hidden rounded-card border border-line bg-subtle hover:border-brand-500">
                  <span className="flex aspect-[3/4] items-center justify-center overflow-hidden bg-subtle">
                    {d.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.thumb} alt="" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-sm text-faint">{SIZE_SHORT[d.sizeId] ?? d.sizeId}</span>
                    )}
                  </span>
                </Link>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{d.title || "디자인"}</p>
                    <p className="text-xs text-muted">
                      {SIZE_SHORT[d.sizeId] ?? d.sizeId} · {date(d.updatedAt)}
                    </p>
                  </div>
                  <DeleteDesignButton id={d.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
