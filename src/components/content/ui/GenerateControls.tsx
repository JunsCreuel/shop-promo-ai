"use client";

import { useId } from "react";
import { Badge, Button, FormField, Notice, Textarea } from "@/components/ui";
import type { AiRunMode, QuotaRemaining } from "@/lib/ai/types";
import { QuotaBadge } from "./QuotaBadge";

/** 원장님 요청 칸 최대 글자 수 (서버도 200자로 자른다 — engine-prompts.md 보안 항목) */
export const OWNER_REQUEST_MAX = 200;

/** "원하는 점" 입력 칸 (선택) */
export function OwnerRequestField({
  value,
  onChange,
  placeholder,
  label = "원하는 점 (선택)",
  help = "강조하고 싶은 점이나 말투를 적어 주세요. 가격·할인 숫자는 글에 넣지 않고 가게 정보에서 붙여요.",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  help?: string;
}) {
  const id = useId();
  return (
    <FormField label={label} htmlFor={id} help={help} aside={`${value.length}/${OWNER_REQUEST_MAX}`}>
      <Textarea id={id} rows={2} maxLength={OWNER_REQUEST_MAX} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

/** 만들기 버튼 + 남은 횟수 + 기다리는 안내 */
export function GenerateBar({
  label,
  loading,
  disabled,
  quota,
  onClick,
  hasResult,
}: {
  label: string;
  loading: boolean;
  disabled?: boolean;
  quota: QuotaRemaining | null;
  onClick: () => void;
  /** 이미 만든 결과가 있으면 "다시 만들기" 안내 */
  hasResult?: boolean;
}) {
  const noneLeft = quota !== null && quota.remaining <= 0;
  return (
    <div className="space-y-2">
      <Button size="lg" block onClick={onClick} loading={loading} disabled={disabled || noneLeft} data-testid="generate-button">
        {loading ? "만들고 있어요…" : hasResult ? `${label} 다시 하기` : label}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <QuotaBadge quota={quota} />
        {hasResult && !loading && <span className="text-sm text-muted">다시 만들면 횟수를 1번 써요</span>}
      </div>
      {loading && <p className="text-sm text-muted">AI 가 글을 쓰고 있어요. 길게는 30초쯤 걸릴 수 있어요.</p>}
      {noneLeft && (
        <Notice tone="warning" title="이번 달 횟수를 다 썼어요">
          다음 달 1일에 다시 채워져요. 저장해 둔 초안은 언제든 복사할 수 있어요.
        </Notice>
      )}
    </div>
  );
}

/** 결과 위 안내: 시험용 결과인지, 서버 경고, 원장님이 채우면 좋은 정보, 반영하지 못한 요청 */
export function ResultNotes({
  mode,
  warnings = [],
  missingInfo = [],
  notApplied = "",
}: {
  mode?: AiRunMode;
  warnings?: string[];
  missingInfo?: string[];
  notApplied?: string;
}) {
  return (
    <div className="space-y-2">
      {mode === "mock" && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Badge tone="neutral">시험용 결과</Badge>
          지금은 시험 모드라 예시 글이 나와요.
        </p>
      )}
      {missingInfo.length > 0 && (
        <Notice tone="info" title="이 정보를 넣으면 글이 더 좋아져요">
          <ul className="list-disc space-y-0.5 pl-5">
            {missingInfo.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Notice>
      )}
      {notApplied && (
        <Notice tone="info" title="요청 중 반영하지 못한 부분">
          {notApplied}
        </Notice>
      )}
      {warnings.length > 0 && (
        <Notice tone="warning" title="한 번 더 확인해 주세요">
          <ul className="list-disc space-y-0.5 pl-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}
