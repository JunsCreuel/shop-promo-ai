"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

/**
 * 한 화면 안에서 바꿔 보는 탭.
 * 사용: <Tabs items={[{ id: "a", label: "기본 정보", content: <A /> }, ...]} />
 */
export function Tabs({
  items,
  defaultTabId,
  onChange,
  className,
}: {
  items: TabItem[];
  defaultTabId?: string;
  onChange?: (id: string) => void;
  className?: string;
}) {
  const [active, setActive] = useState(defaultTabId ?? items[0]?.id);
  const baseId = useId();
  const current = items.find((t) => t.id === active) ?? items[0];

  return (
    <div className={className}>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
        {items.map((tab) => {
          const selected = tab.id === current?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              onClick={() => {
                setActive(tab.id);
                onChange?.(tab.id);
              }}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap transition-colors",
                selected
                  ? "border-brand-700 text-brand-800"
                  : "border-transparent text-muted hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {current && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${current.id}`}
          aria-labelledby={`${baseId}-tab-${current.id}`}
          className="pt-5"
        >
          {current.content}
        </div>
      )}
    </div>
  );
}

/**
 * 주소(경로)로 바뀌는 탭. 지금 경로와 같은 탭이 선택된 모양이 된다.
 * 사용: <LinkTabs items={[{ href: "/dashboard/content/instagram", label: "인스타그램" }, ...]} />
 */
export function LinkTabs({
  items,
  className,
}: {
  items: Array<{ href: string; label: ReactNode }>;
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <nav className={cn("flex gap-1 overflow-x-auto border-b border-line", className)}>
      {items.map((item) => {
        const selected = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap transition-colors",
              selected
                ? "border-brand-700 text-brand-800"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
