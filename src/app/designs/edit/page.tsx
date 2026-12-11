import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import { getSessionUser } from "@/lib/auth/session";
import { listDesigns } from "@/lib/designs/designs";
import { sizeLabel } from "@/components/auto-banner/options";
import { formatDateTime } from "@/lib/locale/format";

export const metadata: Metadata = { title: "디자인 수정" };

/**
 * 수정 모드 입구 W3 ( /designs/edit ) — P-016 구조 4 (2026-11-28 대표 승인: 왼쪽 메뉴 "디자인 수정" 탭 + 디자인 화면 [수정하기] 둘 다).
 * 새 홍보물만 모은 목록, 누르면 그 디자인 화면(문구 수정 · 디테일 수정). 카드뉴스·블로그 글은 그 화면에서, 예전 디자인은 고치지 않아 뺀다
 */
export default async function DesignEditPickPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/designs/edit");
  const designs =
    (await listDesigns(user).catch(() => null))?.filter((d) => d.mode === "full") ?? null;
  return (
    <StudioShell admin={user.role === "manager"} owner={user.uid}>
      <div className="lg:h-full lg:overflow-y-auto">
        <div className="mx-auto max-w-[1120px] px-5 py-12">
          <h1 className="text-2xl font-bold">어떤 디자인을 고칠까요?</h1>
          {designs === null ? (
            <p className="mt-10 text-sm text-danger">목록을 불러오지 못했어요.</p>
          ) : designs.length === 0 ? (
            <div className="mt-8 flex flex-col items-center rounded-panel bg-subtle px-5 py-12 md:py-16">
              <p className="text-base text-muted">아직 만든 디자인이 없어요.</p>
              <Link
                href="/create"
                className="press mt-4 inline-flex h-12 items-center rounded-btn bg-brand-700 px-8 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900"
              >
                첫 홍보물 만들기
              </Link>
            </div>
          ) : (
            <ul className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
              {designs.map((d) => (
                <li key={d.id}>
                  <Link href={`/designs/${d.id}/edit`} className="press block">
                    <span className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-card border border-line bg-subtle hover:border-brand-500">
                      {d.thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={d.thumb}
                          alt=""
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-sm text-faint">{sizeLabel(d.sizeId)}</span>
                      )}
                    </span>
                    <span className="mt-2 block py-1">
                      <span className="line-clamp-2 break-keep text-sm font-semibold">
                        {d.title || "디자인"}
                      </span>
                      <span className="block text-xs text-muted">
                        {sizeLabel(d.sizeId)} · {formatDateTime(d.updatedAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </StudioShell>
  );
}
