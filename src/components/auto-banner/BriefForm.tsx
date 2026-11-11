"use client";

import { useRef, type ReactNode } from "react";
import { PURPOSES, type MenuItem, type Purpose, type ShopInput } from "./options";
import { exampleFor } from "./examples";
import { CONTENT_MAX, INDUSTRIES, MODEL_MAX, type Brief } from "./brief";

/**
 * 만들기 입력 양식 (2026-10-27 사용자 지시: 후커블처럼 칸마다 나눈 양식, 한 줄 입력창 대신).
 * 만들 것 · 가게 이름 · 업종 · 사진(배너에 넣을 사진 / 메뉴판·전단) + 사진으로 내용 채우기 · 알릴 것 · 알릴 내용
 * · 메뉴·가격 · 혜택·기간 · 전화·주소 · 등장 인물 · 세부 설정 · 만들기.
 * 배너에 넣을 사진은 브라우저 안 주소(blob:)로만 쓴다. 메뉴판·전단 사진은 작게 줄인 data URL (AI 가 읽음).
 */

const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none placeholder:text-faint focus:border-2 focus:border-ink";
const SIZES = [
  { id: "xbanner", label: "X배너" },
  { id: "a2", label: "포스터" },
  { id: "banner3000", label: "현수막" },
  { id: "sns", label: "SNS" },
  { id: "cards", label: "카드뉴스" },
];

type Props = {
  shop: ShopInput;
  onShop: (patch: Partial<ShopInput>) => void;
  brief: Brief;
  onBrief: (patch: Partial<Brief>) => void;
  purpose: Purpose;
  onPurpose: (p: Purpose) => void;
  size: string;
  onSize: (id: string) => void;
  sizeLocked: (id: string) => boolean;
  photos: string[];
  onPhotos: (p: string[]) => void;
  docs: string[];
  onDocs: (files: FileList | null) => void;
  onRemoveDoc: (i: number) => void;
  onFill: () => void;
  filling: boolean;
  fillMsg: string | null;
  optionsOpen: boolean;
  onToggleOptions: () => void;
  options: ReactNode;
  onSubmit: () => void;
  busy: boolean;
  missing: string[];
  cost: string;
};

export function BriefForm(p: Props) {
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const bad = (label: string) => p.missing.includes(label);
  // 회색 예시글은 고른 업종·알릴 것에 맞춰 바뀐다
  const ex = exampleFor(p.brief.industry, p.purpose);
  const setMenu = (i: number, patch: Partial<MenuItem>) => p.onShop({ menus: p.shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const urls = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 3 - p.photos.length)
      .map((f) => URL.createObjectURL(f));
    p.onPhotos([...p.photos, ...urls]);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!p.busy) p.onSubmit();
      }}
      className="space-y-6"
      noValidate
    >
      <Field label="만들 것" required>
        <div className="flex flex-wrap gap-2" role="group" aria-label="만들 것">
          {SIZES.map((s) => {
            const on = p.size === s.id;
            const locked = p.sizeLocked(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => p.onSize(s.id)}
                disabled={locked}
                aria-pressed={on}
                className={`press h-10 rounded-full border px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${on ? "border-ink bg-ink font-medium text-white" : "border-line bg-white text-body hover:border-ink"}`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="가게 이름" required count={`${p.shop.name.length}/40`} error={bad("가게 이름")}>
        <input className={INPUT} value={p.shop.name} maxLength={40} onChange={(e) => p.onShop({ name: e.target.value })} placeholder={`예) ${ex.name}`} aria-label="가게 이름" aria-invalid={bad("가게 이름")} />
      </Field>

      <Field label="업종" required error={bad("업종")}>
        <select className={`${INPUT} appearance-none`} value={p.brief.industry} onChange={(e) => p.onBrief({ industry: e.target.value as Brief["industry"] })} aria-label="업종" aria-invalid={bad("업종")}>
          <option value="">업종 고르기</option>
          {INDUSTRIES.map((i) => (
            <option key={i.id} value={i.id}>
              {i.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="사진" count={`${p.photos.length + p.docs.length}/6`}>
        <div className="grid grid-cols-2 gap-3">
          <PhotoGroup title="배너에 넣을 사진" items={p.photos} max={3} onAdd={() => photoRef.current?.click()} onRemove={(i) => {
            URL.revokeObjectURL(p.photos[i]);
            p.onPhotos(p.photos.filter((_, j) => j !== i));
          }} />
          <PhotoGroup title="메뉴판·가격표·전단" items={p.docs} max={3} onAdd={() => docRef.current?.click()} onRemove={p.onRemoveDoc} />
        </div>
        <input ref={photoRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addPhotos(e.target.files)} />
        <input ref={docRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => p.onDocs(e.target.files)} />
        <div className="mt-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" aria-hidden />
          <button
            type="button"
            onClick={p.onFill}
            disabled={p.filling || p.photos.length + p.docs.length === 0}
            className="press inline-flex h-10 items-center gap-2 rounded-full border border-brand-300 bg-brand-50 px-4 text-sm font-medium text-brand-800 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {p.filling && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />}
            사진으로 내용 채우기
          </button>
          <span className="h-px flex-1 bg-line" aria-hidden />
        </div>
        {p.fillMsg && (
          <p className="mt-2 text-center text-sm text-danger" role="alert">
            {p.fillMsg}
          </p>
        )}
      </Field>

      <Field label="알릴 것" required>
        <div className="flex flex-wrap gap-2" role="group" aria-label="알릴 것">
          {PURPOSES.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => p.onPurpose(x.id)}
              aria-pressed={p.purpose === x.id}
              className={`press h-10 rounded-full border px-4 text-sm transition-colors ${p.purpose === x.id ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-line bg-white text-body hover:border-ink"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="알릴 내용" required count={`${p.brief.content.length}/${CONTENT_MAX}`} error={bad("알릴 내용")}>
        <textarea
          value={p.brief.content}
          maxLength={CONTENT_MAX}
          onChange={(e) => p.onBrief({ content: e.target.value })}
          rows={4}
          placeholder={ex.content}
          aria-label="알릴 내용"
          aria-invalid={bad("알릴 내용")}
          className="w-full resize-y rounded-btn border border-line bg-white px-4 py-3 text-base leading-relaxed outline-none placeholder:text-faint focus:border-2 focus:border-ink"
        />
      </Field>

      <Field label="메뉴·가격" count={`${p.shop.menus.filter((m) => m.name.trim()).length}/8`}>
        <div className="space-y-2">
          {p.shop.menus.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input className={`${INPUT} min-w-0 flex-1`} value={m.name} onChange={(e) => setMenu(i, { name: e.target.value })} placeholder={`예) ${ex.menuName}`} aria-label={`메뉴 ${i + 1} 이름`} />
              <input className={`${INPUT} !w-32 shrink-0`} value={m.price} onChange={(e) => setMenu(i, { price: e.target.value })} placeholder={ex.menuPrice} inputMode="numeric" aria-label={`메뉴 ${i + 1} 가격`} />
              {p.shop.menus.length > 1 && (
                <button type="button" onClick={() => p.onShop({ menus: p.shop.menus.filter((_, j) => j !== i) })} className="press h-12 w-12 shrink-0 rounded-btn border border-line text-muted hover:bg-subtle" aria-label="이 줄 지우기">
                  ×
                </button>
              )}
            </div>
          ))}
          {p.shop.menus.length < 8 && (
            <button type="button" onClick={() => p.onShop({ menus: [...p.shop.menus, { name: "", price: "" }] })} className="press h-10 rounded-btn px-2 text-sm font-medium text-brand-700 hover:bg-brand-50">
              + 추가
            </button>
          )}
        </div>
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="혜택">
          <input className={INPUT} value={p.shop.benefit} maxLength={60} onChange={(e) => p.onShop({ benefit: e.target.value })} placeholder={ex.benefit ? `예) ${ex.benefit}` : undefined} aria-label="혜택" />
        </Field>
        <Field label="기간">
          <input className={INPUT} value={p.shop.period} maxLength={40} onChange={(e) => p.onShop({ period: e.target.value })} placeholder={`예) ${ex.period}`} aria-label="기간" />
        </Field>
        <Field label="전화">
          <input className={INPUT} value={p.shop.phone} maxLength={30} onChange={(e) => p.onShop({ phone: e.target.value })} placeholder="예) 02-123-4567" inputMode="tel" aria-label="전화" />
        </Field>
        <Field label="주소">
          <input className={INPUT} value={p.brief.address} maxLength={80} onChange={(e) => p.onBrief({ address: e.target.value })} placeholder="예) 강남구 테헤란로 12, 2층" aria-label="주소" />
        </Field>
      </div>

      <Field label="등장 인물" optional count={`${p.brief.model.length}/${MODEL_MAX}`}>
        <input className={INPUT} value={p.brief.model} maxLength={MODEL_MAX} onChange={(e) => p.onBrief({ model: e.target.value })} placeholder={`예) ${ex.model}`} aria-label="등장 인물" />
      </Field>

      <div>
        <button type="button" onClick={p.onToggleOptions} aria-expanded={p.optionsOpen} className="press flex min-h-12 w-full items-center justify-between rounded-btn border border-line-soft bg-white px-4 text-base font-medium hover:border-line">
          세부 설정
          <span className={`text-faint transition-transform duration-200 ease-out ${p.optionsOpen ? "rotate-45" : ""}`} aria-hidden>
            +
          </span>
        </button>
        {p.optionsOpen && <div className="mt-3">{p.options}</div>}
      </div>

      {/* PC 는 왼쪽 칸이 따로 스크롤되고 아래 여백(pb-10)이 있어 그만큼 내려 붙인다 */}
      <div className="sticky bottom-0 -mx-5 border-t border-line-soft bg-white/95 px-5 py-4 backdrop-blur lg:-bottom-10">
        {p.missing.length > 0 && (
          <p className="mb-2 text-sm text-danger" role="alert">
            {p.missing.join(" · ")}을(를) 채워 주세요
          </p>
        )}
        <button
          type="submit"
          disabled={p.busy}
          aria-busy={p.busy}
          className="press inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-700 text-base font-bold text-white hover:bg-brand-800 active:bg-brand-900 disabled:cursor-not-allowed disabled:bg-brand-300"
        >
          {p.busy ? (
            <>
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              제작 중
            </>
          ) : (
            <>
              만들기 <span className="font-medium text-white/70">{p.cost}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function Field({ label, required, optional, count, error, children }: { label: string; required?: boolean; optional?: boolean; count?: string; error?: boolean; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className={`text-sm font-bold ${error ? "text-danger" : "text-ink"}`}>
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
          {optional && <span className="ml-1.5 text-xs font-medium text-muted">선택</span>}
        </p>
        {count && <span className="text-xs tabular-nums text-faint">{count}</span>}
      </div>
      {children}
    </div>
  );
}

function PhotoGroup({ title, items, max, onAdd, onRemove }: { title: string; items: string[]; max: number; onAdd: () => void; onRemove: (i: number) => void }) {
  return (
    <div className="rounded-card border border-line-soft bg-subtle p-3">
      <p className="text-xs font-medium text-body">{title}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((src, i) => (
          <li key={src.slice(-40) + i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 사진 미리보기 */}
            <img src={src} alt={`${title} ${i + 1}`} className="h-14 w-14 rounded-btn object-cover" />
            <button type="button" onClick={() => onRemove(i)} aria-label="이 사진 빼기" className="absolute -right-2 -top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-white">
              ×
            </button>
          </li>
        ))}
        {items.length < max && (
          <li>
            <button type="button" onClick={onAdd} aria-label={`${title} 올리기`} className="press inline-flex h-14 w-14 items-center justify-center rounded-btn border border-dashed border-line bg-white text-muted hover:border-ink hover:text-ink">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="5" width="15" height="14" rx="2" />
                <circle cx="8.5" cy="10" r="1.5" />
                <path d="m18 15-4-4-8 8M19 2v6M16 5h6" />
              </svg>
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
