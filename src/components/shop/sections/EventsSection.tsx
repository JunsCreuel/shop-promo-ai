"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import type { EditorEvent, ShopEditorData } from "@/lib/shop/editorData";
import { SHOP_LIST_LIMITS, SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { eventsSectionSchema } from "@/lib/shop/schemas";
import { EVENT_BENEFIT_TYPES, type EventBenefitType } from "@/lib/types";
import { TextAreaField, TextField } from "../fields";
import { collectTermWarnings, MedicalTermModal } from "../MedicalTermModal";
import { MoveButtons } from "../MoveButtons";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";
import { moveItem, newKey } from "./formUtils";

type Saved = ShopEditorData["events"];

interface EventForm extends Omit<EditorEvent, "id" | "startDate" | "endDate"> {
  key: string;
  id?: string;
  startDate: string;
  endDate: string;
}

export const BENEFIT_TYPE_LABELS: Record<EventBenefitType, string> = {
  discount: "할인",
  gift: "선물·증정",
  extraCare: "관리 추가",
  companion: "동반 방문",
  revisitReward: "재방문 혜택",
  referral: "소개 혜택",
  package: "묶음 상품",
  offPeak: "한가한 시간 혜택",
  other: "기타",
};

const toForm = (saved: Saved): EventForm[] =>
  saved.events.map((e) => ({ ...e, key: e.id, linkedMenuIds: [...e.linkedMenuIds], startDate: e.startDate ?? "", endDate: e.endDate ?? "" }));

const toInput = (form: EventForm[]) => ({
  events: form.map((e) => ({
    id: e.id,
    title: e.title,
    benefitText: e.benefitText,
    conditions: e.conditions,
    target: e.target,
    startDate: e.startDate || null,
    endDate: e.endDate || null,
    active: e.active,
    benefitType: e.benefitType,
    linkedMenuIds: e.linkedMenuIds,
  })),
});

function emptyEvent(): EventForm {
  return {
    key: newKey(),
    title: "",
    benefitText: "",
    conditions: "",
    target: "",
    startDate: "",
    endDate: "",
    active: true,
    benefitType: "other",
    linkedMenuIds: [],
  };
}

export function EventsSection({
  shopId,
  saved,
  menus,
  onSaved,
  onDirtyChange,
}: SectionProps<"events"> & { menus: ShopEditorData["menus"]["menus"] }) {
  const f = useSectionForm({
    shopId,
    section: "events",
    saved,
    toForm,
    toInput,
    schema: eventsSectionSchema,
    onSaved,
    onDirtyChange,
    findWarnings: (form) =>
      collectTermWarnings(
        form.flatMap((e, i) => [
          { where: `이벤트 ${i + 1} 이름`, text: e.title },
          { where: `이벤트 ${i + 1} 혜택`, text: e.benefitText },
        ]),
      ),
  });
  const { form: events, setForm, errors } = f;
  const update = (index: number, patch: Partial<EventForm>) =>
    setForm((prev) => prev.map((e, i) => (i === index ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-5">
      <Notice title="혜택과 조건은 배너·페이지에 그대로 표시돼요">
        &lsquo;첫 방문 20% 할인&rsquo;처럼 숫자가 든 혜택은 템플릿이 그대로 보여 주고, AI 문구에는 숫자를 넣지 않아요. 조건(대상·기간·횟수)을 꼭 같이 적어 주세요.
      </Notice>

      {errors.events && <Notice tone="danger">{errors.events}</Notice>}

      {events.length === 0 ? (
        <EmptyState
          icon="sparkle"
          title="진행 중인 이벤트가 없어요"
          description="이벤트가 없으면 비워 두셔도 돼요. 넣으면 이벤트 배너와 페이지의 이벤트 칸이 만들어져요."
          action={
            <Button onClick={() => setForm([emptyEvent()])}>
              <Icon name="plus" className="h-4 w-4" />
              이벤트 넣기
            </Button>
          }
        />
      ) : (
        <ol className="space-y-4">
          {events.map((event, index) => {
            const err = (field: string) => errors[`events.${index}.${field}`];
            return (
              <li key={event.key}>
                <Card
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      {event.title || "새 이벤트"}
                      <span
                        className={
                          event.active
                            ? "rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700"
                            : "rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-muted"
                        }
                      >
                        {event.active ? "진행 중" : "쉬는 중"}
                      </span>
                    </span>
                  }
                  actions={
                    <MoveButtons
                      label={event.title || `이벤트 ${index + 1}`}
                      onUp={index > 0 ? () => setForm((prev) => moveItem(prev, index, -1)) : undefined}
                      onDown={index < events.length - 1 ? () => setForm((prev) => moveItem(prev, index, 1)) : undefined}
                      onDelete={() => setForm((prev) => prev.filter((_, i) => i !== index))}
                    />
                  }
                >
                  <div className="space-y-4">
                    <TextField
                      label="이벤트 이름"
                      required
                      value={event.title}
                      onChange={(v) => update(index, { title: v })}
                      max={L.eventTitle}
                      error={err("title")}
                      placeholder="예: 가을 첫 방문 이벤트"
                      checkMedical
                    />
                    <TextField
                      label="혜택"
                      value={event.benefitText}
                      onChange={(v) => update(index, { benefitText: v })}
                      max={L.eventBenefit}
                      error={err("benefitText")}
                      placeholder="예: 첫 방문 20% 할인"
                      help="배너에 크게 표시돼요."
                      checkMedical
                    />
                    <TextAreaField
                      label="조건"
                      value={event.conditions}
                      onChange={(v) => update(index, { conditions: v })}
                      max={L.eventConditions}
                      rows={2}
                      error={err("conditions")}
                      placeholder="예: 1인 1회, 다른 이벤트와 중복 적용 불가"
                      help="혜택 바로 옆에 같이 표시돼요. 조건 없이 보이는 혜택은 오해를 살 수 있어요."
                    />
                    <TextField
                      label="대상"
                      value={event.target}
                      onChange={(v) => update(index, { target: v })}
                      max={L.eventTarget}
                      error={err("target")}
                      placeholder="예: 첫 방문 손님"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <TextField label="시작일" type="date" value={event.startDate} onChange={(v) => update(index, { startDate: v })} error={err("startDate")} />
                      <TextField label="종료일" type="date" value={event.endDate} onChange={(v) => update(index, { endDate: v })} error={err("endDate")} />
                    </div>
                    <p className="-mt-2 text-sm text-muted">기간이 정해져 있지 않으면 비워 두세요.</p>
                    <FormField label="혜택 종류" htmlFor={`event-type-${event.key}`} help="이벤트 제안과 배너 모양을 고를 때 써요.">
                      <Select
                        id={`event-type-${event.key}`}
                        value={event.benefitType}
                        onChange={(e) => update(index, { benefitType: e.target.value as EventBenefitType })}
                        options={EVENT_BENEFIT_TYPES.map((t) => ({ value: t, label: BENEFIT_TYPE_LABELS[t] }))}
                      />
                    </FormField>
                    {menus.length > 0 && (
                      <FormField label="연결된 메뉴" help="이 이벤트가 어떤 메뉴에 해당하는지 고르면 배너에 같이 쓸 수 있어요. (저장된 메뉴만 보여요)">
                        <div className="grid gap-1 sm:grid-cols-2">
                          {menus.map((menu) => (
                            <Checkbox
                              key={menu.id}
                              id={`event-${event.key}-menu-${menu.id}`}
                              label={menu.name}
                              checked={event.linkedMenuIds.includes(menu.id)}
                              onChange={(e) =>
                                update(index, {
                                  linkedMenuIds: e.target.checked
                                    ? [...event.linkedMenuIds, menu.id].slice(0, SHOP_LIST_LIMITS.linkedMenus)
                                    : event.linkedMenuIds.filter((id) => id !== menu.id),
                                })
                              }
                            />
                          ))}
                        </div>
                      </FormField>
                    )}
                    <Checkbox
                      id={`event-active-${event.key}`}
                      checked={event.active}
                      onChange={(e) => update(index, { active: e.target.checked })}
                      label="지금 진행 중"
                      description="끄면 페이지·배너에 보이지 않아요. 지우지 않고 잠시 쉬게 할 때 쓰세요."
                    />
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      {events.length > 0 && events.length < SHOP_LIST_LIMITS.events && (
        <Button variant="secondary" block onClick={() => setForm((prev) => [...prev, emptyEvent()])}>
          <Icon name="plus" className="h-4 w-4" />
          이벤트 추가
        </Button>
      )}

      <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} />
      <MedicalTermModal warnings={f.pendingWarnings} onClose={f.closeWarnings} onConfirm={() => f.save(true)} />
    </div>
  );
}
