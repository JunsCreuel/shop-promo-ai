"use client";

import Link from "next/link";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import type { ClientMenu } from "@/lib/banner/clientData";
import { BANNER_SIZES, BANNER_SIZE_SHORT_LABELS, MENU_BOARD_CAPACITY } from "@/lib/banner/spec";

/** 2단계(메뉴·가격표): 가격표에 들어갈 메뉴 (가게 정보의 메뉴 순서 그대로) */
export function MenuBoardPanel({ menus, hasPhoto }: { menus: ClientMenu[]; hasPhoto: boolean }) {
  if (menus.length === 0) {
    return (
      <EmptyState
        icon="store"
        title="등록된 메뉴가 없어요"
        description="가게 정보에서 메뉴 이름·가격·소요 시간을 넣으면 가격표 배너를 만들 수 있어요."
        action={<ButtonLink href="/dashboard/shop">메뉴 넣으러 가기</ButtonLink>}
      />
    );
  }
  const capacity = (size: (typeof BANNER_SIZES)[number]) =>
    hasPhoto ? MENU_BOARD_CAPACITY[size].withPhoto : MENU_BOARD_CAPACITY[size].withoutPhoto;
  const smallest = Math.min(...BANNER_SIZES.map(capacity));

  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-muted">
        메뉴 이름·가격·소요 시간은 가게 정보에서 그대로 가져와요. 가격을 바꾸면 가격표도 바로 바뀌어요.
      </p>
      <ol className="divide-y divide-line rounded-xl border border-line bg-surface">
        {menus.map((menu, i) => (
          <li key={menu.id} className="flex items-center gap-3 px-4 py-3 text-[15px]">
            <span className="w-5 shrink-0 text-sm text-muted">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold">
                {menu.isSignature && (
                  <Badge tone="brand" className="mr-1.5 align-middle">
                    대표
                  </Badge>
                )}
                {menu.name}
              </span>
              {menu.duration && <span className="mt-0.5 block text-sm text-muted">{menu.duration}</span>}
            </span>
            <span className="shrink-0 font-semibold">{menu.price || <span className="text-sm font-normal text-muted">가격 없음</span>}</span>
          </li>
        ))}
      </ol>
      {menus.length > smallest && (
        <p className="text-sm leading-relaxed text-muted">
          한 장에 들어가는 메뉴 수: {BANNER_SIZES.map((size) => `${BANNER_SIZE_SHORT_LABELS[size]} ${capacity(size)}개`).join(" · ")}. 넘치는 메뉴는
          “외 N개 메뉴”로 표시돼요. 순서는{" "}
          <Link href="/dashboard/shop" className="font-semibold text-brand-700 underline">
            가게 정보
          </Link>
          에서 바꿀 수 있어요.
        </p>
      )}
    </div>
  );
}
