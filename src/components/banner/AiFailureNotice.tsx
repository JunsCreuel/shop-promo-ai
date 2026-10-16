import Link from "next/link";
import { Notice } from "@/components/ui";
import type { AiFailureReason } from "@/lib/ai/types";

export interface AiFailure {
  reason: AiFailureReason;
  message: string;
  missingInfo?: string[];
}

/** AI 호출이 실패했을 때 원장님께 보여 주는 안내 (이유에 따라 갈 곳을 알려 줌) */
export function AiFailureNotice({ failure }: { failure: AiFailure }) {
  if (failure.reason === "not_implemented") {
    return (
      <Notice tone="info" title="AI 문구 만들기는 준비 중이에요">
        지금은 아래 칸에 직접 써서 저장할 수 있어요.
      </Notice>
    );
  }
  const link =
    failure.reason === "missing_data"
      ? { href: "/dashboard/shop", label: "가게 정보 입력하기" }
      : failure.reason === "plan_not_allowed" || failure.reason === "subscription_inactive"
        ? { href: "/dashboard/billing", label: "요금제 보기" }
        : failure.reason === "unauthorized"
          ? { href: "/login", label: "다시 로그인하기" }
          : null;
  return (
    <Notice tone={failure.reason === "quota_exceeded" || failure.reason === "daily_retry_cap" ? "warning" : "danger"} title={failure.message}>
      {failure.missingInfo && failure.missingInfo.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {failure.missingInfo.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {link && (
        <Link href={link.href} className="mt-1 inline-block font-semibold underline">
          {link.label}
        </Link>
      )}
    </Notice>
  );
}
