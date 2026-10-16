import { Icon } from "@/components/ui";
import { PHOTO_KIND_LABELS } from "@/lib/types";
import type { ContentPhoto } from "../../lib/types";

/**
 * AI 가 추천한 사진. 가게에 올린 사진이면 그 사진을, 없으면 "찍으면 좋은 장면"을 보여 준다.
 * (손님 얼굴·관리 전후 비교 사진은 추천하지 않는다 — engine-prompts.md P4)
 */
export function PhotoSuggestionList({
  suggestions,
  photos,
}: {
  suggestions: Array<{ photoId: string; description: string }>;
  photos: ContentPhoto[];
}) {
  if (suggestions.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-[15px] font-semibold text-ink">어울리는 사진</p>
      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {suggestions.map((s, i) => {
          const photo = s.photoId ? photos.find((p) => p.id === s.photoId) : undefined;
          return (
            <li key={`${s.photoId}-${i}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
              {photo ? (
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-subtle">
                  {/* 저장소의 공개 주소를 그대로 보여 준다 (작은 미리보기라 next/image 최적화는 쓰지 않음) */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.note || PHOTO_KIND_LABELS[photo.kind]} className="h-full w-full object-cover" loading="lazy" />
                </div>
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-line bg-subtle text-muted">
                  <Icon name="image" className="h-6 w-6" />
                </div>
              )}
              <p className="min-w-0 text-sm leading-snug text-ink">
                {photo ? <span className="font-semibold">올려 둔 사진 · </span> : <span className="font-semibold text-amber-800">새로 찍으면 좋아요 · </span>}
                {s.description}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
