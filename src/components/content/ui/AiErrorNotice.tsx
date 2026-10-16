import Link from "next/link";
import { Notice } from "@/components/ui";
import type { AiFailure } from "./hooks";

/**
 * AI 호출이 실패했을 때 보여 주는 안내. 서버가 준 문장(message)을 그대로 보여 주고,
 * 이유(reason)에 따라 원장님이 갈 곳을 알려 준다. (모르는 이유가 와도 문장은 보인다.)
 */
export function AiErrorNotice({ failure }: { failure: AiFailure }) {
  const reason: string = failure.reason;

  if (reason === "not_implemented") {
    return (
      <Notice tone="info" title="AI 글 만들기는 준비 중이에요">
        조금만 기다려 주세요. 준비되면 이 화면에서 바로 만들 수 있어요.
      </Notice>
    );
  }

  const link =
    reason === "missing_data"
      ? { href: "/dashboard/shop", label: "가게 정보 입력하기" }
      : reason === "plan_not_allowed" || reason === "subscription_inactive" || reason === "quota_exceeded"
        ? { href: "/dashboard/billing", label: "요금제 보기" }
        : reason === "unauthorized"
          ? { href: "/login", label: "다시 로그인하기" }
          : null;

  const calm = ["quota_exceeded", "daily_retry_cap", "rate_limited", "busy", "missing_data"].includes(reason);

  return (
    <Notice tone={calm ? "warning" : "danger"} title={failure.message || "글을 만들지 못했어요"}>
      {failure.missingInfo && failure.missingInfo.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {failure.missingInfo.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {(reason === "api_error" || reason === "internal_error" || reason === "refusal" || reason === "checks_failed") && (
        <p className="mt-1">횟수는 줄지 않았어요. 잠시 후 다시 눌러 주세요.</p>
      )}
      {link && (
        <Link href={link.href} className="mt-2 inline-flex min-h-11 items-center font-semibold underline">
          {link.label}
        </Link>
      )}
    </Notice>
  );
}
