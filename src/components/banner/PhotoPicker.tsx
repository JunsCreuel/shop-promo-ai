"use client";

import type { ClientPhoto } from "@/lib/banner/clientData";
import { cn } from "@/lib/utils/cn";

/** 배경 사진 고르기 (선택). 가게 정보에 올린 사진 중에서. */
export function PhotoPicker({
  photos,
  value,
  recommendedId,
  onChange,
}: {
  photos: ClientPhoto[];
  value: string;
  /** AI 가 어울린다고 고른 사진 */
  recommendedId: string;
  onChange: (photoId: string) => void;
}) {
  if (photos.length === 0) {
    return <p className="text-sm text-muted">가게 정보에 사진을 올리면 배너 배경으로 쓸 수 있어요.</p>;
  }
  const options = [{ id: "", url: "", note: "사진 없이" }, ...photos];
  return (
    <div role="radiogroup" aria-label="배경 사진" className="flex gap-2 overflow-x-auto pb-1">
      {options.map((photo) => {
        const selected = photo.id === value;
        return (
          <button
            key={photo.id || "none"}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={photo.id ? photo.note || "가게 사진" : "사진 없이"}
            onClick={() => onChange(photo.id)}
            className={cn(
              "relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-subtle text-sm text-muted",
              selected ? "border-brand-600" : "border-transparent",
            )}
          >
            {photo.id ? (
              // 사진 주소는 서버가 https·에뮬레이터 주소만 골라 준다 (clientData.ts safeImageUrl)
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.url} alt="" className="h-full w-full object-cover" />
            ) : (
              "사진 없이"
            )}
            {photo.id && photo.id === recommendedId && (
              <span className="absolute inset-x-0 bottom-0 bg-brand-700/85 py-0.5 text-center text-[11px] font-semibold text-white">추천</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
