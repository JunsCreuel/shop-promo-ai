"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { TemplateDesignId } from "@/lib/templates/registry";
import type { TemplateRequest } from "@/lib/templates/requests";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "./api";

export interface TemplateOption {
  id: TemplateDesignId;
  name: string;
  description: string;
  /** 서버에서 이 가게 정보로 그린 미리보기 (작게 줄여서 보여 줌) */
  preview: ReactNode;
}

/**
 * 템플릿 고르기. 미리보기는 실제 가게 정보·고른 문구로 그린 것이라 고르기 전에 모양을 볼 수 있다.
 * 고르면 POST /api/landing/template → 화면을 새로 그린다(router.refresh).
 */
export function TemplatePicker({
  shopId,
  selectedId,
  options,
}: {
  shopId: string;
  /** 지금 고른 템플릿 (아직 안 골랐으면 null) */
  selectedId: TemplateDesignId | null;
  options: TemplateOption[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState<TemplateDesignId | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // 휴대폰에서 옆으로 넘기는 목록: 지금 쓰는 템플릿이 먼저 보이게 한다
  useEffect(() => {
    const list = listRef.current;
    const card = list?.querySelector<HTMLElement>("[data-selected='true']");
    if (list && card && list.scrollWidth > list.clientWidth) list.scrollLeft = card.offsetLeft - list.offsetLeft - 20;
  }, [selectedId]);

  async function choose(id: TemplateDesignId) {
    setSaving(id);
    const res = await postJson("/api/landing/template", { shopId, templateId: id } satisfies TemplateRequest);
    setSaving(null);
    if (!res.ok) {
      toast.show(res.message, "error");
      return;
    }
    toast.show("템플릿을 바꿨어요", "success");
    router.refresh();
  }

  return (
    <ul ref={listRef} className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
      {options.map((option) => {
        const selected = option.id === selectedId;
        return (
          <li
            key={option.id}
            className={cn(
              "flex w-[228px] shrink-0 snap-start flex-col rounded-2xl border bg-surface p-3 md:w-auto",
              selected ? "border-brand-600 ring-2 ring-brand-200" : "border-line",
            )}
            data-testid={`template-option-${option.id}`}
            data-selected={selected}
          >
            <div className="relative mx-auto h-[300px] w-[195px] overflow-hidden rounded-xl border border-line bg-white" aria-hidden inert>
              {/* 실제 휴대폰 너비(390px)로 그린 뒤 반으로 줄인다. 아래 고정 예약 줄은 작은 그림에서는 숨긴다. */}
              <div className="pointer-events-none w-[390px] origin-top-left scale-50 [&_[data-sticky-cta]]:hidden">{option.preview}</div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <h3 className="text-[16px] font-bold text-ink">{option.name}</h3>
              {selected && <Badge tone="brand">쓰는 중</Badge>}
            </div>
            <p className="mt-1 flex-1 text-sm leading-relaxed text-muted">{option.description}</p>
            <Button
              className="mt-3"
              block
              variant={selected ? "secondary" : "primary"}
              disabled={selected || saving !== null}
              loading={saving === option.id}
              onClick={() => choose(option.id)}
            >
              {selected ? "지금 쓰는 템플릿" : "이 템플릿 쓰기"}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
