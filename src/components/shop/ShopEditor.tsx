"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { missingCountBySection, missingInfoHints } from "@/lib/shop/completeness";
import type { ShopEditorData } from "@/lib/shop/editorData";
import type { ShopSection } from "@/lib/shop/schemas";
import { cn } from "@/lib/utils/cn";
import { MissingInfoCard } from "./MissingInfoCard";
import { BasicSection } from "./sections/BasicSection";
import { BookingSection } from "./sections/BookingSection";
import { CopySection } from "./sections/CopySection";
import { EventsSection } from "./sections/EventsSection";
import { MemoSection } from "./sections/MemoSection";
import { MenusSection } from "./sections/MenusSection";
import { PhotosSection } from "./sections/PhotosSection";
import { SlugCard } from "./SlugCard";

/**
 * 가게 정보 입력 화면 (원장님·대신 수정 중인 매니저가 같이 씀).
 *
 * - 구역(기본 정보, 메뉴·가격, ...)마다 따로 저장한다. 다른 구역으로 옮겨도 고치던 내용은 남는다
 *   (구역을 숨기기만 하고 지우지 않음). 저장 안 된 구역은 탭에 주황 점.
 * - 주소의 ?section=menus 로 처음 열 구역을 정할 수 있다 (홈 "다음 할 일"에서 바로 오기).
 */

export const SECTION_TABS: Array<{ id: ShopSection; label: string }> = [
  { id: "basic", label: "기본 정보" },
  { id: "menus", label: "메뉴·가격" },
  { id: "events", label: "이벤트" },
  { id: "photos", label: "사진" },
  { id: "booking", label: "예약·연락" },
  { id: "copy", label: "문구 설정" },
  { id: "memo", label: "메모" },
];

export function ShopEditor({
  initialData,
  initialSection,
  actingAs,
  appUrl,
}: {
  initialData: ShopEditorData;
  initialSection: ShopSection;
  actingAs: "owner" | "manager";
  appUrl: string;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [section, setSection] = useState<ShopSection>(initialSection);
  const [dirty, setDirty] = useState<Partial<Record<ShopSection, boolean>>>({});
  const navRef = useRef<HTMLDivElement>(null);

  const hints = useMemo(() => missingInfoHints(data), [data]);
  const missingCounts = useMemo(() => missingCountBySection(hints), [hints]);
  const anyDirty = Object.values(dirty).some(Boolean);

  const onDirtyChange = useCallback((s: ShopSection, d: boolean) => {
    setDirty((prev) => (Boolean(prev[s]) === d ? prev : { ...prev, [s]: d }));
  }, []);

  const lastName = useRef(initialData.basic.name);
  const onSaved = useCallback(
    (shop: ShopEditorData) => {
      setData(shop);
      // 가게 이름이 바뀌면 위쪽 틀(가게 이름 표시)도 새로 그린다.
      if (shop.basic.name !== lastName.current) {
        lastName.current = shop.basic.name;
        router.refresh();
      }
    },
    [router],
  );

  // 저장 안 한 변경이 있으면 창을 닫거나 다른 화면으로 갈 때 물어본다.
  useEffect(() => {
    if (!anyDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    // 화면 안의 다른 메뉴(링크)를 누를 때도 한 번 물어본다.
    const onLinkClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || e.defaultPrevented) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname === window.location.pathname) return;
      if (!window.confirm("저장하지 않은 변경이 있어요. 저장하지 않고 다른 화면으로 갈까요?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onLinkClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onLinkClick, true);
    };
  }, [anyDirty]);

  function go(next: ShopSection) {
    setSection(next);
    const url = new URL(window.location.href);
    url.searchParams.set("section", next);
    window.history.replaceState(window.history.state, "", url);
    navRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const index = SECTION_TABS.findIndex((t) => t.id === section);
  const next = SECTION_TABS[index + 1];
  const common = { shopId: data.id, onSaved, onDirtyChange };

  return (
    <div className="space-y-5">
      {actingAs === "manager" && (
        <Notice tone="info" title="매니저 모드로 원장님 가게를 고치고 있어요">
          저장하면 원장님 화면과 가게 페이지에 바로 반영돼요.
        </Notice>
      )}

      {!data.basic.name && (
        <Notice title="가게 이름부터 넣어 주세요">
          아래 기본 정보에 가게 이름을 넣고 저장하면, 가게 주소(링크)를 추천해 드려요.
        </Notice>
      )}

      {!data.slug && data.basic.name && (
        <SlugCard
          shopId={data.id}
          slug={null}
          shopName={data.basic.name}
          neighborhood={data.basic.region.neighborhood}
          published={data.status === "published"}
          appUrl={appUrl}
          onSaved={(slug) => setData((prev) => ({ ...prev, slug }))}
        />
      )}

      <MissingInfoCard hints={hints} onGo={go} />

      <div ref={navRef} className="scroll-mt-28">
        <nav aria-label="가게 정보 구역" className="-mx-4 overflow-x-auto px-4">
          <ul className="flex gap-2 pb-1">
            {SECTION_TABS.map((tab) => {
              const selected = tab.id === section;
              const missing = missingCounts[tab.id] ?? 0;
              return (
                <li key={tab.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => go(tab.id)}
                    aria-current={selected ? "true" : undefined}
                    data-testid={`section-tab-${tab.id}`}
                    className={cn(
                      "relative flex h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold whitespace-nowrap transition-colors",
                      selected ? "border-brand-700 bg-brand-700 text-white" : "border-line bg-surface text-ink hover:bg-subtle",
                    )}
                  >
                    {tab.label}
                    {missing > 0 && (
                      <span
                        className={cn(
                          "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                          selected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-900",
                        )}
                        aria-label={`빠진 정보 ${missing}개`}
                      >
                        {missing}
                      </span>
                    )}
                    {dirty[tab.id] && <span className="h-2 w-2 rounded-full bg-amber-500" aria-label="저장 안 됨" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div hidden={section !== "basic"}>
        <BasicSection {...common} saved={data.basic} />
        {data.slug && (
          <div className="mt-5">
            <SlugCard
              shopId={data.id}
              slug={data.slug}
              shopName={data.basic.name}
              neighborhood={data.basic.region.neighborhood}
              published={data.status === "published"}
              appUrl={appUrl}
              onSaved={(slug) => setData((prev) => ({ ...prev, slug }))}
            />
          </div>
        )}
      </div>
      <div hidden={section !== "menus"}>
        <MenusSection {...common} saved={data.menus} />
      </div>
      <div hidden={section !== "events"}>
        <EventsSection {...common} saved={data.events} menus={data.menus.menus} />
      </div>
      <div hidden={section !== "photos"}>
        <PhotosSection {...common} saved={data.photos} />
      </div>
      <div hidden={section !== "booking"}>
        <BookingSection {...common} saved={data.booking} shopPhone={data.basic.phone} />
      </div>
      <div hidden={section !== "copy"}>
        <CopySection {...common} saved={data.copy} />
      </div>
      <div hidden={section !== "memo"}>
        <MemoSection {...common} saved={data.memo} actingAs={actingAs} />
      </div>

      {next && (
        <div className="flex justify-end">
          <Button variant="ghost" onClick={() => go(next.id)}>
            다음: {next.label}
            <Icon name="chevronRight" className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
