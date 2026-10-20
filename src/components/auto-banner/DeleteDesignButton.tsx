"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { removeDesign } from "./designsClient";

/** 내 디자인 지우기 (한 번 더 눌러야 지운다) */
export function DeleteDesignButton({ id }: { id: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        if (!ask) return setAsk(true);
        setPending(true);
        await removeDesign(id);
        router.refresh();
      }}
      onBlur={() => setAsk(false)}
      className={`press shrink-0 rounded-full px-2 py-1 text-xs ${ask ? "bg-danger text-white" : "text-muted hover:bg-subtle hover:text-ink"}`}
    >
      {ask ? "지우기" : "✕"}
    </button>
  );
}
