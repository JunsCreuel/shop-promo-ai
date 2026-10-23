"use client";

import { useRef } from "react";
import { EXAMPLES } from "./parse";
import { useSiteList } from "@/components/content/SiteText";

/**
 * 만들기 입력창 (트리포 스튜디오 느낌의 큰 유리 상자, DESIGN.md 6장).
 * 글 칸 · 아래 줄 왼쪽 크기 알약 · 오른쪽 사진 올리기·조건 설정·예시 넣기·만들기
 * tone: dark = 첫 화면(어두운 사진 배경 위), light = /create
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
  /** 만드는 중이면 보내기 버튼을 잠근다 (여러 번 눌리지 않게) */
  busy?: boolean;
  submitLabel?: string;
  tone?: "dark" | "light";
  /** 지금 고른 크기와 바꾸기 (없으면 알약을 안 보여 줌) */
  size?: string;
  onSize?: (id: string) => void;
  /** 고를 수 없는 크기 (요금제) */
  sizeLocked?: (id: string) => boolean;
};

const QUICK_SIZES = [
  { id: "xbanner", label: "X배너" },
  { id: "a2", label: "포스터" },
  { id: "banner3000", label: "현수막" },
  // 카드뉴스는 따로 만드는 화면(/create/cards)으로 넘어간다
  { id: "cards", label: "카드뉴스" },
];

export function PromptBox({ text, onText, photos, onPhotos, optionsOpen, onToggleOptions, onSubmit, submitLabel = "만들기", tone = "light", size, onSize, sizeLocked, busy = false }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const examples = useSiteList("examples", EXAMPLES);
  const dark = tone === "dark";
  const iconBtn = `press inline-flex h-10 w-10 items-center justify-center rounded-full border ${dark ? "border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white" : "border-line bg-white text-ink hover:bg-subtle"}`;

  function addFiles(files: FileList | null) {
    if (!files) return;
    const urls = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 6 - photos.length)
      .map((f) => URL.createObjectURL(f));
    onPhotos([...photos, ...urls]);
  }

  function dice() {
    const others = examples.filter((e) => e !== text);
    onText(others[Math.floor(Math.random() * others.length)]);
  }

  return (
    <div className="glow-border rounded-[28px]">
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onSubmit();
      }}
      className={`rounded-[28px] p-5 text-left md:p-6 ${
        dark ? "border border-white/15 bg-white/[0.06] shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl" : "border border-line bg-white shadow-float"
      }`}
    >
      <label htmlFor="prompt" className="sr-only">
        만들고 싶은 홍보물
      </label>
      <textarea
        id="prompt"
        value={text}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!busy) onSubmit();
          }
        }}
        rows={3}
        maxLength={500}
        placeholder="가게 이름, 이벤트, 원하는 분위기를 적어 주세요"
        className={`w-full resize-none bg-transparent px-1 text-base leading-relaxed outline-none md:text-lg ${dark ? "text-white placeholder:text-white/40" : "text-ink placeholder:text-muted"}`}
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

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {size && onSize && (
          <div className={`flex items-center gap-1 rounded-full border p-1 ${dark ? "border-white/15 bg-black/20" : "border-line bg-subtle"}`} role="group" aria-label="크기">
            {QUICK_SIZES.map((q) => {
              const on = size === q.id;
              const locked = sizeLocked?.(q.id) ?? false;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSize(q.id)}
                  disabled={locked}
                  aria-pressed={on}
                  className={`press h-8 rounded-full px-3.5 text-sm transition-colors disabled:opacity-35 ${
                    on ? (dark ? "bg-white/15 font-medium text-brand-300" : "bg-white font-medium text-brand-700 shadow-sm") : dark ? "text-white/75 hover:text-white" : "text-body hover:text-ink"
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} className={iconBtn} aria-label="사진 올리기 (가게 사진·메뉴판)" title="사진 올리기">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="5" width="15" height="14" rx="2" />
              <circle cx="8.5" cy="10" r="1.5" />
              <path d="m18 15-4-4-8 8M19 2v6M16 5h6" />
            </svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
          <button type="button" onClick={onToggleOptions} aria-expanded={optionsOpen} className={`${iconBtn} ${optionsOpen ? (dark ? "!bg-white/20 !text-white" : "!bg-ink !text-white") : ""}`} aria-label="조건 설정" title="조건 설정">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M4 5h12M4 10h12M4 15h12" />
              <circle cx="8" cy="5" r="1.8" fill="currentColor" />
              <circle cx="13" cy="10" r="1.8" fill="currentColor" />
              <circle cx="7" cy="15" r="1.8" fill="currentColor" />
            </svg>
          </button>
          <button type="button" onClick={dice} className={iconBtn} aria-label="예시 문장 넣기" title="예시 넣기">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" />
            </svg>
          </button>
          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand-700 px-6 text-base font-bold text-white hover:bg-brand-800 active:bg-brand-900 disabled:cursor-not-allowed disabled:bg-brand-300"
          >
            {busy ? (
              <>
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
                제작 중
              </>
            ) : (
              <>
                {submitLabel}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 5v7a3 3 0 0 0 3 3h11M15 11l4 4-4 4" />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
    </div>
  );
}
