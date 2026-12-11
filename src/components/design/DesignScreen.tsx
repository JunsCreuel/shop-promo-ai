"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { FullResults } from "@/components/auto-banner/FullResults";
import { fullJobFromDesign } from "@/components/auto-banner/fullSave";
import type { SavedDesign } from "@/components/auto-banner/designsClient";
import { sizeLabel } from "@/components/auto-banner/options";

// 저장된 캔버스는 브라우저에서만 그릴 수 있다
const CanvasDesign = dynamic(() => import("./CanvasDesign"), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-sm text-muted">불러오는 중…</p>,
});

/**
 * 디자인 화면 W2 (P-016 구조 3, 디자인·UX팀 p016-structure.md): ← 내 디자인 · 이름 · 큰 그림 · (시안 줄) · 수정하기 · 다운로드(바닥 주 버튼 하나).
 * 새 홍보물은 결과 화면과 같은 FullResults (저장된 시안 그대로, 다시 그리지 않음), 그 밖은 저장된 그림 한 장.
 */
export function DesignScreen({
  design,
  unlimited,
  watermark,
  screenOnly,
}: {
  design: SavedDesign;
  unlimited: boolean;
  watermark: boolean;
  screenOnly: boolean;
}) {
  const [full] = useState(() => fullJobFromDesign(design));
  return (
    <div className="lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-[640px] px-4 pb-28 pt-3 md:pb-12 md:pt-6">
        <Link
          href="/designs"
          className="press -ml-2 inline-flex h-10 items-center gap-1 rounded-btn px-2 text-sm text-body hover:bg-subtle"
        >
          <span aria-hidden>←</span>내 디자인
        </Link>
        <h1 className="mt-1 break-keep text-xl font-bold text-ink">{design.title || "디자인"}</h1>
        <p className="mt-0.5 text-sm text-muted">{sizeLabel(design.sizeId)}</p>
        <div className="mt-5">
          {full ? (
            <FullResults job={{ ...full.job, id: 1 }} saved={full.saved} unlimited={unlimited} />
          ) : (
            <CanvasDesign design={design} watermark={watermark} screenOnly={screenOnly} />
          )}
        </div>
      </div>
    </div>
  );
}
