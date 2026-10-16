"use client";

import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import type { ShopEditorData } from "@/lib/shop/editorData";
import { SHOP_TEXT_LIMITS as L } from "@/lib/shop/limits";
import { memoSectionSchema } from "@/lib/shop/schemas";
import { TextAreaField } from "../fields";
import { SaveBar } from "../SaveBar";
import type { SectionProps } from "./types";
import { useSectionForm } from "../useSectionForm";

type Memo = ShopEditorData["memo"];
const toForm = (saved: Memo): Memo => ({ ...saved });
const toInput = (form: Memo) => form;

/** 원장님 메모: 손님 페이지에 안 나가고, AI 문구를 만들 때도 넣지 않는다. */
export function MemoSection({ shopId, saved, actingAs, onSaved, onDirtyChange }: SectionProps<"memo"> & { actingAs: "owner" | "manager" }) {
  const f = useSectionForm({ shopId, section: "memo", saved, toForm, toInput, schema: memoSectionSchema, onSaved, onDirtyChange });
  return (
    <div className="space-y-5">
      <Notice title="손님에게 보이지 않는 메모예요">
        가게 페이지·배너에 나가지 않고, AI 문구를 만들 때도 쓰지 않아요. 원장님과 담당 매니저만 볼 수 있어요.
        {actingAs === "manager" && " (지금 매니저로 보고 있어요)"}
      </Notice>
      <Card>
        <TextAreaField
          label="원장님 메모"
          value={f.form.ownerMemo}
          onChange={(v) => f.setForm({ ownerMemo: v })}
          max={L.ownerMemo}
          rows={8}
          error={f.errors.ownerMemo}
          placeholder="예: 12월 이벤트 아이디어, 다음에 바꿀 사진 메모"
          help="AI 에게 바라는 말투나 강조할 점은 여기에 적지 말고, 문구 화면의 요청 칸에 적어 주세요."
        />
      </Card>
      <SaveBar dirty={f.dirty} saving={f.saving} savedAt={f.savedAt} error={f.saveError} onSave={() => f.save()} onReset={f.reset} />
    </div>
  );
}
