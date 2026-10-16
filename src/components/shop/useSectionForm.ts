"use client";

import { useEffect, useMemo, useState } from "react";
import type { z } from "zod";
import type { ShopEditorData } from "@/lib/shop/editorData";
import { useToast } from "@/components/ui/Toast";
import { fieldErrorsOf, type ShopSection } from "@/lib/shop/schemas";
import { saveSection } from "./api";
import type { TermWarning } from "./MedicalTermModal";

/**
 * 가게 정보 한 구역의 입력 상태 + 저장 (클라이언트 훅).
 *
 * - form: 화면 입력 상태 (예: 가격은 "70,000" 같은 글자)
 * - toInput(form): API 로 보낼 값
 * - dirty: 저장된 값과 다르면 true ("저장 안 된 변경이 있어요")
 * - save(): 같은 zod 스키마로 미리 검사 → 의료 표현 안내 → PATCH /api/shop/section
 */
export interface SectionFormOptions<Saved, Form> {
  shopId: string;
  section: ShopSection;
  saved: Saved;
  toForm: (saved: Saved) => Form;
  toInput: (form: Form) => unknown;
  schema: z.ZodType;
  /** 저장 전에 보여 줄 의료 표현 안내 (없으면 바로 저장) */
  findWarnings?: (form: Form) => TermWarning[];
  onSaved: (shop: ShopEditorData) => void;
  onDirtyChange?: (section: ShopSection, dirty: boolean) => void;
}

/** 오류가 난 첫 칸으로 화면을 옮긴다 (지금 보이는 구역에서만) */
function focusFirstInvalid() {
  requestAnimationFrame(() => {
    const fields = Array.from(document.querySelectorAll<HTMLElement>('[aria-invalid="true"]'));
    const first = fields.find((el) => el.offsetParent !== null);
    first?.scrollIntoView({ behavior: "smooth", block: "center" });
    first?.focus({ preventScroll: true });
  });
}

export function useSectionForm<Saved, Form>(options: SectionFormOptions<Saved, Form>) {
  const { shopId, section, saved, toForm, toInput, schema, findWarnings, onSaved, onDirtyChange } = options;
  const toast = useToast();
  const [form, setForm] = useState<Form>(() => toForm(saved));
  const [syncedFrom, setSyncedFrom] = useState<Saved>(saved);
  const [showErrors, setShowErrors] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [pendingWarnings, setPendingWarnings] = useState<TermWarning[] | null>(null);
  /** 마지막 저장이 실패한 이유 (저장 줄에 빨갛게 보인다) */
  const [saveError, setSaveError] = useState<string | null>(null);

  const formKey = JSON.stringify(toInput(form));
  const savedKey = JSON.stringify(toInput(toForm(saved)));
  const dirty = formKey !== savedKey;

  // 다른 구역 저장·사진 올리기로 저장된 값이 바뀌었을 때: 여기서 고친 게 없으면 새 값을 따른다.
  if (saved !== syncedFrom) {
    setSyncedFrom(saved);
    if (JSON.stringify(toInput(toForm(syncedFrom))) === formKey) setForm(toForm(saved));
  }

  useEffect(() => {
    onDirtyChange?.(section, dirty);
  }, [dirty, section, onDirtyChange]);

  // 한 번 저장에 실패한 뒤에는 고칠 때마다 다시 검사해서 오류를 바로 지워 준다.
  const liveErrors = useMemo(() => {
    if (!showErrors) return {};
    const result = schema.safeParse(JSON.parse(formKey));
    return result.success ? {} : fieldErrorsOf(result.error);
  }, [showErrors, schema, formKey]);
  const errors = { ...serverErrors, ...liveErrors };

  async function save(skipWarnings = false) {
    const input = toInput(form);
    const check = schema.safeParse(input);
    if (!check.success) {
      setShowErrors(true);
      setServerErrors({});
      const count = Object.keys(fieldErrorsOf(check.error)).length;
      setSaveError(`고칠 칸이 ${count}개 있어요. 빨간 글씨를 확인해 주세요.`);
      focusFirstInvalid();
      return;
    }
    if (!skipWarnings && findWarnings) {
      const warnings = findWarnings(form);
      if (warnings.length > 0) {
        setPendingWarnings(warnings);
        return;
      }
    }
    setPendingWarnings(null);
    setSaving(true);
    const res = await saveSection(shopId, section, input);
    setSaving(false);
    if (!res.ok) {
      setShowErrors(true);
      setServerErrors(res.fieldErrors ?? {});
      setSaveError(res.message);
      if (res.fieldErrors) focusFirstInvalid();
      return;
    }
    setSaveError(null);
    setShowErrors(false);
    setServerErrors({});
    setSavedAt(Date.now());
    onSaved(res.shop);
    setForm(toForm(res.shop[section] as Saved));
    toast.show("저장했어요", "success");
  }

  function reset() {
    setForm(toForm(saved));
    setShowErrors(false);
    setServerErrors({});
    setSaveError(null);
  }

  return {
    form,
    setForm,
    dirty,
    errors,
    saving,
    savedAt,
    saveError,
    save,
    reset,
    pendingWarnings,
    closeWarnings: () => setPendingWarnings(null),
  };
}
