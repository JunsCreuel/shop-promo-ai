import type { Metadata } from "next";
import Link from "next/link";
import { StudioShell } from "@/components/layout/StudioShell";
import { ResumeDraftRow } from "@/components/auto-banner/ResumeDraft";
import { designHref } from "@/components/layout/designHref";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { listDesigns } from "@/lib/designs/designs";
import { sizeLabel } from "@/components/auto-banner/options";
import { DeleteDesignButton, DesignItem } from "@/components/auto-banner/DeleteDesignButton";
import { formatDateTime } from "@/lib/locale/format";

export const metadata: Metadata = { title: "내 디자인" };

/** 내 디자인 ( /designs ). 만든 디자인 목록, 누르면 홍보물 만들기 화면에서 이어서 고친다 */
export default async function DesignsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/designs");
  const designs = await listDesigns(user).catch(() => null);
  // 서버에서 그리므로 한국 시간으로 (예전엔 서버 시간 UTC 로 보였음, 2026-11-19)
  const date = (iso: string) => formatDateTime(iso);

  return (
    <StudioShell admin={user.role === "manager"} owner={user.uid}>
      <div className="lg:h-full lg:overflow-y-auto">
        <div className="mx-auto max-w-[1120px] px-5 py-12">
          <div className="flex items-end justify-between gap-4">
            <h1 className="text-2xl font-bold">내 디자인</h1>
            {/* 빈 상태에서는 아래 큰 버튼 하나만 (주 버튼은 한 화면에 하나) */}
            {designs?.length !== 0 && (
              <Link
                href="/create"
                className="press inline-flex h-11 items-center rounded-btn bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
              >
                새로 만들기
              </Link>
            )}
          </div>
          {/* 탭을 닫았다 와도 적던 주문서 (P-013 ②, 이 기기·이 계정에 초안이 있을 때만) */}
          <ResumeDraftRow owner={user.uid} />
          {designs === null ? (
            <p className="mt-10 text-sm text-danger">목록을 불러오지 못했어요.</p>
          ) : designs.length === 0 ? (
            // 빈 상태 (P-012 C): 회색 무대 위 예시 결과물 한 장(종이 처리: 모서리 2 · shadow-object · 기울이지 않음) + 주 버튼 하나
            <div className="mt-8 flex flex-col items-center rounded-panel bg-subtle px-5 py-12 md:py-16">
              {/* 예시 = 첫 화면 음식점 장과 같은 치즈 떡볶이 (2026-11-27 P-014: 예전 삼겹살 그림 속 칭찬 줄 "신선함이 살아있는, 완벽한 한 끼"는 삭제 판정) */}
              {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 예시 (가짜 가게) */}
              {/* 2026-11-29 P-026: 치즈 떡볶이 그림의 "새로 나왔어요" 배지가 문장이라 첫 화면과 같은 치즈버거 견본으로 */}
              <img
                src="/create/looks/food/diner.webp"
                alt=""
                aria-hidden
                width={504}
                height={672}
                className="w-[180px] rounded-print shadow-object md:w-[220px]"
              />
              <p className="mt-8 text-base text-muted">아직 만든 디자인이 없어요.</p>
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
                <DesignItem key={d.id}>
                  <Link
                    href={designHref(d)}
                    className="press block overflow-hidden rounded-card border border-line bg-subtle hover:border-brand-500"
                  >
                    <span className="flex aspect-[3/4] items-center justify-center overflow-hidden bg-subtle">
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
                  </Link>
                  <div className="mt-2 flex items-start justify-between gap-1">
                    {/* 제목을 눌러도 열림 · 제목은 두 줄까지 (2026-11-25 P-001 #27·#28: 그림만 눌렸고 "제육볶음 정식 9,5…"처럼 잘렸음) */}
                    <Link href={designHref(d)} className="min-w-0 py-1 hover:underline">
                      <p className="line-clamp-2 break-keep text-sm font-semibold">
                        {d.title || "디자인"}
                      </p>
                      <p className="text-xs text-muted">
                        {sizeLabel(d.sizeId)} · {date(d.updatedAt)}
                      </p>
                    </Link>
                    <DeleteDesignButton id={d.id} title={d.title} />
                  </div>
                </DesignItem>
              ))}
            </ul>
          )}
        </div>
      </div>
    </StudioShell>
  );
}
