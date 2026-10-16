"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { MissingInfoHint } from "@/lib/shop/completeness";
import type { ShopSection } from "@/lib/shop/schemas";

/**
 * "AI 문구가 더 좋아지려면" 안내. 빠진 정보를 누르면 그 구역으로 간다.
 */
export function MissingInfoCard({ hints, onGo }: { hints: MissingInfoHint[]; onGo: (section: ShopSection) => void }) {
  const [open, setOpen] = useState(false);
  const important = hints.filter((h) => h.level === "important");
  const nice = hints.filter((h) => h.level === "nice");

  if (hints.length === 0) {
    return (
      <Card>
        <p className="flex items-center gap-2 text-[15px] text-brand-800">
          <Icon name="check" className="h-5 w-5" />
          AI 문구에 필요한 정보가 다 들어 있어요.
        </p>
      </Card>
    );
  }

  // 접혀 있을 때는 중요한 것 3개까지 (중요한 것이 없으면 나머지에서 3개)
  const shown = open ? [...important, ...nice] : (important.length > 0 ? important : nice).slice(0, 3);
  const hidden = hints.length - shown.length;

  return (
    <Card
      title="AI 문구가 더 좋아지려면"
      description={
        important.length > 0
          ? `빠진 정보 ${important.length}개 때문에 페이지에 빈칸이나 '(확인 필요)'가 생길 수 있어요. AI 는 없는 사실을 지어내지 않아요.`
          : "꼭 필요한 정보는 다 있어요. 아래를 채우면 문구가 더 구체적이 돼요."
      }
      flush
    >
      <ul className="divide-y divide-line border-t border-line" data-testid="missing-info">
        {shown.map((hint) => (
          <li key={hint.id}>
            <button type="button" onClick={() => onGo(hint.section)} className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-subtle">
              <span
                className={
                  hint.level === "important"
                    ? "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500"
                    : "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-line"
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink">{hint.label}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-muted">{hint.effect}</span>
              </span>
              <Icon name="chevronRight" className="mt-0.5 h-5 w-5 shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      {(hidden > 0 || open) && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="w-full border-t border-line px-5 py-3 text-sm font-semibold text-brand-700 hover:bg-subtle"
        >
          {open ? "접기" : `${hidden}개 더 보기`}
        </button>
      )}
    </Card>
  );
}
