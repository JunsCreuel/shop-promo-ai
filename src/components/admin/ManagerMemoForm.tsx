"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MANAGER_MEMO_MAX } from "@/lib/admin/schemas";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { adminPaths, callApi } from "./api";

/** 매니저 메모 고치기. 원장님·손님 화면에는 보이지 않고 AI 에도 들어가지 않는다. */
export function ManagerMemoForm({ shopId, initialMemo }: { shopId: string; initialMemo: string }) {
  const router = useRouter();
  const toast = useToast();
  const [saved, setSaved] = useState(initialMemo);
  const [memo, setMemo] = useState(initialMemo);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setPending(true);
    setError(null);
    const res = await callApi<{ managerMemo: string }>(adminPaths.memo(shopId), "PUT", { managerMemo: memo });
    setPending(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSaved(res.managerMemo);
    setMemo(res.managerMemo);
    toast.show("메모를 저장했어요", "success");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <FormField
        label="매니저 메모"
        htmlFor="manager-memo"
        help="원장님 화면과 손님 페이지에는 보이지 않아요. AI 문구에도 들어가지 않아요."
        error={error}
        aside={`${memo.length} / ${MANAGER_MEMO_MAX}`}
      >
        <Textarea
          id="manager-memo"
          rows={5}
          maxLength={MANAGER_MEMO_MAX}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="예: 계좌이체 확인함, 다음 방문 때 대표 사진 다시 찍기"
        />
      </FormField>
      <div className="flex justify-end">
        <Button onClick={save} loading={pending} disabled={memo === saved}>
          메모 저장
        </Button>
      </div>
    </div>
  );
}
