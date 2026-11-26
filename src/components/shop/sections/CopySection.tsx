"use client";

import { Card } from "@/components/ui/Card";
import type { ShopEditorData } from "@/lib/shop/editorData";
import { SHOP_LIST_LIMITS, SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { copySectionSchema } from "@/lib/shop/schemas";
import { MOOD_PRESETS } from "@/lib/types";
import { ChipsField, ChoiceChips, TextField } from "../fields";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";

type Copy = ShopEditorData["copy"];
type FactKey = keyof Copy["firstVisitFacts"];

const toForm = (saved: Copy): Copy => structuredClone(saved);
const toInput = (form: Copy) => form;

/**
 * 첫 방문 손님이 많이 묻는 것 (engine-prompts.md firstVisitFacts).
 * 자주 쓰는 답을 눌러서 넣고, 필요하면 고쳐 쓴다. 비워 두면 AI 는 그 내용을 쓰지 않는다.
 */
const FACTS: Array<{ key: FactKey; label: string; question: string; choices: string[]; multi?: boolean }> = [
  {
    key: "membershipPolicy",
    label: "회원권 안내",
    question: "회원권을 권하나요?",
    choices: ["회원권 권유 없음", "회원권 있음, 권유는 하지 않아요", "1회 관리도 가능해요"],
  },
  { key: "careBy", label: "관리하는 사람", question: "누가 관리하나요?", choices: ["원장 직접 관리", "원장과 관리사가 함께 관리", "전담 관리사가 관리"] },
  {
    key: "afterCare",
    label: "관리 후 안내",
    question: "관리 후 바로 화장·외출할 수 있나요?",
    choices: ["관리 후 바로 메이크업 가능", "관리 후 바로 일상생활 가능", "관리 후 당일 메이크업은 피해 주세요"],
  },
  { key: "amenities", label: "편의 시설", question: "어떤 시설이 있나요? (여러 개 고를 수 있어요)", choices: ["세안대", "파우더룸", "샤워실", "개별 관리실", "탈의실"], multi: true },
  { key: "menWelcome", label: "남성 손님 안내", question: "남성 손님도 받나요?", choices: ["남성 손님도 환영해요", "여성 전용이에요"] },
];

/** 여러 개 고르는 칸: "세안대, 파우더룸" 에 넣고 빼기 */
function toggleInList(current: string, item: string): string {
  const items = current
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const next = items.includes(item) ? items.filter((s) => s !== item) : [...items, item];
  return next.join(", ");
}

export function CopySection({ shopId, saved, onSaved, onDirtyChange }: SectionProps<"copy">) {
  const f = useSectionForm({ shopId, section: "copy", saved, toForm, toInput, schema: copySectionSchema, onSaved, onDirtyChange });
  const { form, setForm, errors } = f;
  const setFact = (key: FactKey, value: string) => setForm((prev) => ({ ...prev, firstVisitFacts: { ...prev.firstVisitFacts, [key]: value } }));

  return (
    <div className="space-y-5">
      <Card title="문구 분위기" description="AI 가 페이지·배너·SNS 글을 쓸 때 말투를 맞춰요.">
        <div className="space-y-3">
          <ChoiceChips label="분위기 고르기" options={MOOD_PRESETS} value={form.mood} onPick={(v) => setForm((prev) => ({ ...prev, mood: prev.mood === v ? "" : v }))} />
          <TextField
            label="분위기 (직접 적기)"
            value={form.mood}
            onChange={(v) => setForm((prev) => ({ ...prev, mood: v }))}
            max={L.mood}
            error={errors.mood}
            placeholder="예: 차분한"
            help="비워 두면 차분하고 믿음 가는 말투로 써요."
          />
        </div>
      </Card>

      <Card title="쓰지 않을 말" description="여기 적은 말은 AI 가 어떤 문구에도 쓰지 않아요. 서버가 한 번 더 확인해요.">
        <ChipsField
          label="쓰지 않을 말"
          values={form.avoidWords}
          onChange={(v) => setForm((prev) => ({ ...prev, avoidWords: v }))}
          maxItems={SHOP_LIST_LIMITS.avoidWords}
          maxChars={L.avoidWord}
          error={errors.avoidWords}
          placeholder="예: 저렴"
          help="가게 느낌과 맞지 않는 말이나 피하고 싶은 표현을 하나씩 넣어 주세요."
        />
      </Card>

      <Card title="첫 방문 손님이 많이 묻는 것" description="자주 묻는 질문(FAQ)과 안심 문구에 쓰여요. 아는 것만 골라 주세요. 비워 두면 AI 가 지어내지 않아요.">
        <div className="space-y-6">
          {FACTS.map((fact) => {
            const value = form.firstVisitFacts[fact.key];
            return (
              <div key={fact.key} className="space-y-2">
                <p className="text-[15px] font-semibold text-ink">{fact.question}</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label={fact.label}>
                  {fact.choices.map((choice) => {
                    const selected = fact.multi
                      ? value.split(",").map((s) => s.trim()).includes(choice)
                      : value === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setFact(fact.key, fact.multi ? toggleInList(value, choice) : selected ? "" : choice)}
                        className={
                          selected
                            ? "min-h-9 rounded-full border border-brand-600 bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-800"
                            : "min-h-9 rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold text-ink hover:bg-subtle"
                        }
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
                <TextField
                  label={fact.label}
                  value={value}
                  onChange={(v) => setFact(fact.key, v)}
                  max={L.firstVisitFact}
                  error={errors[`firstVisitFacts.${fact.key}`]}
                  placeholder="직접 적어도 돼요"
                />
              </div>
            );
          })}
        </div>
      </Card>

      <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} />
    </div>
  );
}
