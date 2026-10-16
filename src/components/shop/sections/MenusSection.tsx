"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import type { ShopEditorData } from "@/lib/shop/editorData";
import { DURATION_MAX_MIN, SHOP_LIST_LIMITS, SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { menusSectionSchema } from "@/lib/shop/schemas";
import { formatDuration, formatWon } from "@/lib/utils/won";
import { TextAreaField, TextField } from "../fields";
import { collectTermWarnings, MedicalTermModal } from "../MedicalTermModal";
import { MoveButtons } from "../MoveButtons";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";
import { digitsOnly, formatThousands, moveItem, newKey, numberOrNull } from "./formUtils";

type Saved = ShopEditorData["menus"];

/** 화면 입력 상태: 가격·시간은 글자로 (예: "70,000") */
interface MenuForm {
  key: string;
  id?: string;
  name: string;
  description: string;
  isSignature: boolean;
  price: string;
  durationMin: string;
}

const toForm = (saved: Saved): MenuForm[] =>
  saved.menus.map((m) => ({
    key: m.id,
    id: m.id,
    name: m.name,
    description: m.description,
    isSignature: m.isSignature,
    price: m.price === null ? "" : formatThousands(String(m.price)),
    durationMin: m.durationMin === null ? "" : String(m.durationMin),
  }));

const toInput = (form: MenuForm[]) => ({
  menus: form.map((m) => ({
    id: m.id,
    name: m.name,
    description: m.description,
    isSignature: m.isSignature,
    price: numberOrNull(m.price),
    durationMin: numberOrNull(m.durationMin),
  })),
});

function emptyMenu(): MenuForm {
  return { key: newKey(), name: "", description: "", isSignature: false, price: "", durationMin: "" };
}

export function MenusSection({ shopId, saved, onSaved, onDirtyChange }: SectionProps<"menus">) {
  const f = useSectionForm({
    shopId,
    section: "menus",
    saved,
    toForm,
    toInput,
    schema: menusSectionSchema,
    onSaved,
    onDirtyChange,
    findWarnings: (form) =>
      collectTermWarnings(
        form.flatMap((m, i) => [
          { where: `메뉴 ${i + 1} 이름`, text: m.name },
          { where: `메뉴 ${i + 1} 설명`, text: m.description },
        ]),
      ),
  });
  const { form: menus, setForm, errors } = f;
  const update = (index: number, patch: Partial<MenuForm>) =>
    setForm((prev) => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  return (
    <div className="space-y-5">
      <Notice title="여기 적은 가격은 페이지와 배너에 그대로 표시돼요">
        가격을 바꾸면 페이지·메뉴판 배너가 다음에 열 때부터 바로 바뀌어요. AI 문구에는 가격·시간 숫자를 넣지 않아서, 가격만 바꿀 때는 문구를 다시 만들 필요가 없어요.
      </Notice>

      {errors.menus && <Notice tone="danger">{errors.menus}</Notice>}

      {menus.length === 0 ? (
        <EmptyState
          icon="store"
          title="아직 메뉴가 없어요"
          description="대표 메뉴 몇 개만 먼저 넣어도 돼요. 메뉴 소개와 메뉴판 배너에 쓰여요."
          action={
            <Button onClick={() => setForm([emptyMenu()])}>
              <Icon name="plus" className="h-4 w-4" />
              첫 메뉴 넣기
            </Button>
          }
        />
      ) : (
        <ol className="space-y-4">
          {menus.map((menu, index) => {
            const err = (field: string) => errors[`menus.${index}.${field}`];
            const priceNumber = numberOrNull(menu.price);
            const minutes = numberOrNull(menu.durationMin);
            return (
              <li key={menu.key}>
                <Card
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-muted">{index + 1}.</span>
                      {menu.name || "새 메뉴"}
                      {menu.isSignature && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">대표</span>}
                    </span>
                  }
                  actions={
                    <MoveButtons
                      label={menu.name || `메뉴 ${index + 1}`}
                      onUp={index > 0 ? () => setForm((prev) => moveItem(prev, index, -1)) : undefined}
                      onDown={index < menus.length - 1 ? () => setForm((prev) => moveItem(prev, index, 1)) : undefined}
                      onDelete={() => setForm((prev) => prev.filter((_, i) => i !== index))}
                    />
                  }
                >
                  <div className="space-y-4">
                    <TextField
                      label="메뉴 이름"
                      required
                      value={menu.name}
                      onChange={(v) => update(index, { name: v })}
                      max={L.menuName}
                      error={err("name")}
                      placeholder="예: 수분 진정 관리"
                      help="문구에 원문 그대로 쓰여요."
                      checkMedical
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <TextField
                        label="가격 (원)"
                        inputMode="numeric"
                        value={menu.price}
                        onChange={(v) => update(index, { price: formatThousands(digitsOnly(v).slice(0, 9)) })}
                        error={err("price")}
                        placeholder="예: 70,000"
                        help={priceNumber !== null ? formatWon(priceNumber) : "모르면 비워 두세요"}
                      />
                      <TextField
                        label="소요 시간 (분)"
                        inputMode="numeric"
                        value={menu.durationMin}
                        onChange={(v) => update(index, { durationMin: digitsOnly(v).slice(0, 3) })}
                        error={err("durationMin")}
                        placeholder="예: 60"
                        help={minutes !== null && minutes <= DURATION_MAX_MIN ? formatDuration(minutes) : "분 단위 숫자"}
                      />
                    </div>
                    <TextAreaField
                      label="메뉴 설명"
                      value={menu.description}
                      onChange={(v) => update(index, { description: v })}
                      max={L.menuDescription}
                      rows={3}
                      error={err("description")}
                      placeholder="예: 건조하고 예민해진 피부를 편안하게 가라앉히는 관리예요."
                      help="어떤 분께 맞는지, 어떻게 진행하는지 적어 주면 메뉴 소개 문구가 좋아져요."
                      checkMedical
                    />
                    <Checkbox
                      id={`menu-signature-${menu.key}`}
                      checked={menu.isSignature}
                      onChange={(e) => update(index, { isSignature: e.target.checked })}
                      label="대표 메뉴로 내세우기"
                      description="페이지와 배너에서 먼저 보여 줘요. 1~3개를 권해요."
                    />
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      {menus.length > 0 && menus.length < SHOP_LIST_LIMITS.menus && (
        <Button variant="secondary" block onClick={() => setForm((prev) => [...prev, emptyMenu()])}>
          <Icon name="plus" className="h-4 w-4" />
          메뉴 추가
        </Button>
      )}

      <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} />
      <MedicalTermModal warnings={f.pendingWarnings} onClose={f.closeWarnings} onConfirm={() => f.save(true)} />
    </div>
  );
}
