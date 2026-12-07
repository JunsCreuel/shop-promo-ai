"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { findMedicalTerms, replaceMedicalTerm } from "@/lib/shop/medicalTerms";
import { cn } from "@/lib/utils/cn";
import { suggestionText } from "./MedicalTermModal";

/**
 * 가게 정보 입력 화면에서 자주 쓰는 입력 칸 묶음.
 * 모두 "라벨 + 칸 + 도움말 + 글자 수 + 오류"를 한 번에 그린다.
 */

interface BaseFieldProps {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  /** 최대 글자 수 (라벨 오른쪽에 "12/40") */
  max?: number;
  help?: ReactNode;
  error?: string;
  required?: boolean;
  placeholder?: string;
  /** 의료 표현 안내를 칸 아래에 보여 줄지 */
  checkMedical?: boolean;
  className?: string;
}

function Counter({ value, max }: { value: string; max?: number }) {
  if (!max) return null;
  const over = value.length > max;
  return <span className={cn(over && "font-semibold text-red-600")}>{`${value.length}/${max}`}</span>;
}

/** 칸 아래 의료 표현 안내 + "바꾸기" 버튼 */
export function MedicalHint({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const findings = findMedicalTerms(value);
  if (findings.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
      <p className="flex items-center gap-1.5 font-semibold">
        <Icon name="alert" className="h-4 w-4" />
        의료 표현으로 오해될 수 있어요
      </p>
      <ul className="mt-1 space-y-1">
        {findings.map((f) => (
          <li key={f.term} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              &lsquo;{f.matched}&rsquo; → {suggestionText(f)}
            </span>
            {f.replacement && (
              <button
                type="button"
                className="rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                onClick={() => onChange(replaceMedicalTerm(value, f))}
              >
                바꾸기
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  max,
  help,
  error,
  required,
  placeholder,
  checkMedical,
  className,
  inputMode,
  type = "text",
  autoComplete,
}: BaseFieldProps & {
  inputMode?: "text" | "numeric" | "tel" | "url" | "email";
  type?: "text" | "tel" | "url" | "date";
  autoComplete?: string;
}) {
  const id = useId();
  return (
    <FormField label={label} htmlFor={id} help={help} error={error} required={required} aside={<Counter value={value} max={max} />} className={className}>
      <Input
        id={id}
        type={type}
        value={value}
        inputMode={inputMode}
        autoComplete={autoComplete ?? "off"}
        placeholder={placeholder}
        invalid={Boolean(error)}
        onChange={(e) => onChange(e.target.value)}
      />
      {checkMedical && <MedicalHint value={value} onChange={onChange} />}
    </FormField>
  );
}

export function TextAreaField({ label, value, onChange, max, help, error, required, placeholder, checkMedical, className, rows = 4 }: BaseFieldProps & { rows?: number }) {
  const id = useId();
  return (
    <FormField label={label} htmlFor={id} help={help} error={error} required={required} aside={<Counter value={value} max={max} />} className={className}>
      <Textarea id={id} value={value} rows={rows} placeholder={placeholder} invalid={Boolean(error)} onChange={(e) => onChange(e.target.value)} />
      {checkMedical && <MedicalHint value={value} onChange={onChange} />}
    </FormField>
  );
}

/**
 * 한 줄씩 적는 목록 (예: 가게 장점). 줄마다 입력 칸 + 지우기, 아래에 "추가".
 */
export function ListRowsField({
  label,
  values,
  onChange,
  maxItems,
  maxChars,
  help,
  error,
  errorFor,
  placeholder,
  addLabel = "추가",
  checkMedical,
}: {
  label: ReactNode;
  values: string[];
  onChange: (values: string[]) => void;
  maxItems: number;
  maxChars: number;
  help?: ReactNode;
  error?: string;
  /** 줄별 오류 (index → 문장) */
  errorFor?: (index: number) => string | undefined;
  placeholder?: string;
  addLabel?: string;
  checkMedical?: boolean;
}) {
  const baseId = useId();
  const set = (index: number, value: string) => onChange(values.map((v, i) => (i === index ? value : v)));
  return (
    <FormField label={label} htmlFor={`${baseId}-0`} help={help} error={error} aside={`${values.length}/${maxItems}`}>
      <ul className="space-y-2">
        {values.map((value, index) => (
          <li key={index} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Input
                id={`${baseId}-${index}`}
                value={value}
                placeholder={placeholder}
                invalid={Boolean(errorFor?.(index))}
                aria-label={`${typeof label === "string" ? label : "항목"} ${index + 1}`}
                onChange={(e) => set(index, e.target.value)}
              />
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== index))}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-red-600"
                aria-label={`${index + 1}번째 지우기`}
              >
                <Icon name="trash" className="h-5 w-5" />
              </button>
            </div>
            {errorFor?.(index) && <p className="text-sm text-red-600">{errorFor(index)}</p>}
            {value.length > maxChars && <p className="text-sm text-red-600">{`${maxChars}자 이하로 적어 주세요. (지금 ${value.length}자)`}</p>}
            {checkMedical && <MedicalHint value={value} onChange={(v) => set(index, v)} />}
          </li>
        ))}
      </ul>
      {values.length < maxItems && (
        <Button variant="ghost" size="sm" className="mt-1" onClick={() => onChange([...values, ""])}>
          <Icon name="plus" className="h-4 w-4" />
          {addLabel}
        </Button>
      )}
    </FormField>
  );
}

/**
 * 짧은 말 목록 (예: 쓰지 않을 말, 검색 이름). 칸에 적고 Enter 또는 "추가" → 동그란 표로 쌓인다.
 */
export function ChipsField({
  label,
  values,
  onChange,
  maxItems,
  maxChars,
  help,
  error,
  placeholder,
}: {
  label: ReactNode;
  values: string[];
  onChange: (values: string[]) => void;
  maxItems: number;
  maxChars: number;
  help?: ReactNode;
  error?: string;
  placeholder?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  function add() {
    const word = draft.replace(/,/g, " ").trim();
    if (!word) return;
    if (word.length > maxChars) return setHint(`${maxChars}자 이하로 적어 주세요.`);
    if (values.some((v) => v.replace(/\s+/g, "").toLowerCase() === word.replace(/\s+/g, "").toLowerCase())) return setHint("이미 있어요.");
    if (values.length >= maxItems) return setHint(`${maxItems}개까지 넣을 수 있어요.`);
    onChange([...values, word]);
    setDraft("");
    setHint(null);
  }

  return (
    <FormField label={label} htmlFor={id} help={help} error={error ?? hint ?? undefined} aside={`${values.length}/${maxItems}`}>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((value) => (
            <li key={value} className="flex items-center gap-1 rounded-full border border-line bg-subtle py-1 pl-3 pr-1 text-[15px]">
              {value}
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== value))}
                className="flex h-7 w-7 items-center justify-center rounded-full text-ink hover:text-body"
                aria-label={`${value} 빼기`}
              >
                <CloseMark size={20} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          enterKeyHint="done"
          onChange={(e) => {
            setDraft(e.target.value);
            setHint(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button variant="secondary" onClick={add} disabled={!draft.trim()} className="shrink-0">
          추가
        </Button>
      </div>
    </FormField>
  );
}

/** 고르기 버튼 묶음 (예: 분위기, 업종). 눌러서 값을 넣는다. */
export function ChoiceChips({
  options,
  value,
  onPick,
  label,
}: {
  options: readonly string[];
  value: string;
  onPick: (value: string) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => onPick(option)}
            className={cn(
              "min-h-9 rounded-full border px-3 py-1 text-sm font-semibold transition-colors",
              selected ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line bg-surface text-ink hover:bg-subtle",
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
