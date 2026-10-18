"use client";

import { useRef } from "react";
import { EXAMPLES } from "./parse";

/**
 * Suno 처럼 한 칸짜리 입력창.
 * ＋ 사진 올리기 · 조건 설정 열기 · 예시 넣기 · 만들기
 * 사진은 브라우저 안 주소(blob:)로만 쓰고 서버로 보내지 않는다.
 */
type Props = {
  text: string;
  onText: (t: string) => void;
  photos: string[];
  onPhotos: (p: string[]) => void;
  optionsOpen: boolean;
  onToggleOptions: () => void;
  onSubmit: () => void;
  submitLabel?: string;
};

const ICON_BTN = "press inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-ink hover:bg-subtle";

export function PromptBox({ text, onText, photos, onPhotos, optionsOpen, onToggleOptions, onSubmit, submitLabel = "만들기" }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  function addFiles(files: FileList | null) {
    if (!files) return;
    const urls = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 6 - photos.length)
      .map((f) => URL.createObjectURL(f));
    onPhotos([...photos, ...urls]);
  }

  function dice() {
    const others = EXAMPLES.filter((e) => e !== text);
    onText(others[Math.floor(Math.random() * others.length)]);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-panel border border-line bg-white p-4 text-left shadow-float md:p-5"
    >
      <label htmlFor="prompt" className="sr-only">
        만들고 싶은 배너 설명
      </label>
      <textarea
        id="prompt"
        value={text}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSubmit();
          }
        }}
        rows={2}
        maxLength={500}
        placeholder="가게 홈페이지·네이버 플레이스 주소를 붙여 넣거나, 만들고 싶은 걸 적어 주세요"
        className="w-full resize-none bg-transparent px-1 text-base leading-relaxed text-ink outline-none placeholder:text-muted md:text-lg"
      />

      {photos.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="올린 사진">
          {photos.map((p, i) => (
            <li key={p} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 사진 미리보기 */}
              <img src={p} alt={i === 0 ? "대표 사진" : `사진 ${i + 1}`} className="h-14 w-14 rounded-btn object-cover" />
              {i === 0 && <span className="absolute bottom-1 left-1 rounded-full bg-ink/80 px-2 text-xs text-white">대표</span>}
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(p);
                  onPhotos(photos.filter((x) => x !== p));
                }}
                aria-label="이 사진 빼기"
                className="absolute -right-2 -top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => fileRef.current?.click()} className={ICON_BTN} aria-label="사진 올리기 (가게 사진·메뉴판)" title="사진 올리기">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M10 4v12M4 10h12" />
          </svg>
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
        <button
          type="button"
          onClick={onToggleOptions}
          aria-expanded={optionsOpen}
          className={`press inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${optionsOpen ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:bg-subtle"}`}
        >
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M4 5h12M4 10h12M4 15h12" />
            <circle cx="8" cy="5" r="1.8" fill="currentColor" />
            <circle cx="13" cy="10" r="1.8" fill="currentColor" />
            <circle cx="7" cy="15" r="1.8" fill="currentColor" />
          </svg>
          조건 설정
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={dice} className={ICON_BTN} aria-label="예시 문장 넣기" title="예시 넣기">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
              <rect x="3" y="3" width="14" height="14" rx="3.5" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="7.5" cy="7.5" r="1.3" fill="currentColor" />
              <circle cx="12.5" cy="12.5" r="1.3" fill="currentColor" />
              <circle cx="12.5" cy="7.5" r="1.3" fill="currentColor" />
              <circle cx="7.5" cy="12.5" r="1.3" fill="currentColor" />
            </svg>
          </button>
          <button type="submit" className="press inline-flex h-11 items-center gap-2 rounded-full bg-brand-700 px-6 text-base font-medium text-white hover:bg-brand-800 active:bg-brand-900">
            <svg width="16" height="16" viewBox="0 0 100 100" aria-hidden>
              <path fill="currentColor" d="M50 0 C54 36 64 46 100 50 C64 54 54 64 50 100 C46 64 36 54 0 50 C36 46 46 36 50 0 Z" />
            </svg>
            {submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
