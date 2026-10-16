"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { P9Issue } from "@/lib/ai/types";
import { p9IssueKey } from "@/lib/db/contentKeys";
import type { CheckRequest, CheckResponse } from "@/lib/types/api";
import type { PublishRequest, UnpublishRequest } from "@/lib/templates/requests";
import type { CopySource, P9Status } from "@/lib/types";
import type { ReadinessItem } from "@/lib/templates/readiness";
import { formatKoreanDate } from "@/lib/utils/time";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "../editor/api";
import { CheckIssues } from "./CheckIssues";

type CheckOk = Extract<CheckResponse, { ok: true }>;

interface CheckState {
  generationId: string;
  status: P9Status;
  issues: P9Issue[];
}

/**
 * 공개하기 순서
 * 1. "검사하고 공개하기" → POST /api/ai/check (surface "landing", 문구는 서버가 저장된 "공개될 문구"를 모음)
 * 2. 문제가 없으면 바로 POST /api/landing/publish
 *    문제가 있으면 목록을 보여 주고, block 은 고치거나 "사실이에요"로 확인해야 공개 버튼이 켜진다.
 * 3. 서버(publish API)가 저장된 검사 기록을 다시 읽어 확인한다 (화면 값을 믿지 않음).
 */
export function PublishPanel({
  shopId,
  published,
  publicPath,
  publishedAt,
  blockers,
  warnings,
  slotLabels,
  sources,
  lastCheck,
}: {
  shopId: string;
  published: boolean;
  /** "/s/{slug}" (주소가 없으면 null) */
  publicPath: string | null;
  publishedAt: string | null;
  blockers: ReadinessItem[];
  warnings: ReadinessItem[];
  slotLabels: Record<string, string>;
  sources: Record<string, CopySource>;
  /** 마지막으로 공개할 때 저장한 검사 상태 */
  lastCheck: { status: P9Status; checkedAt: string | null; stale: boolean };
}) {
  const router = useRouter();
  const toast = useToast();
  const [phase, setPhase] = useState<"idle" | "checking" | "review" | "publishing">("idle");
  const [check, setCheck] = useState<CheckState | null>(null);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);

  const blockIssues = check?.issues.filter((i) => i.severity === "block") ?? [];
  const unconfirmed = blockIssues.filter((i) => !confirmed.has(p9IssueKey(i.path, i.quote)));

  async function publish(state: CheckState, confirmKeys: string[]) {
    setPhase("publishing");
    const res = await postJson<{ ok: true; url: string | null }>("/api/landing/publish", {
      shopId,
      checkGenerationId: state.generationId,
      confirmIssueKeys: confirmKeys,
    } satisfies PublishRequest);
    if (!res.ok) {
      const reason = typeof res.body?.reason === "string" ? res.body.reason : "";
      setError(res.message);
      // 검사 뒤에 문구가 바뀌었으면 다시 검사부터
      if (reason === "stale" || reason === "missing") {
        setCheck(null);
        setPhase("idle");
      } else {
        setPhase(state.issues.length > 0 ? "review" : "idle");
      }
      return;
    }
    toast.show(published ? "다시 검사하고 공개했어요" : "가게 페이지를 공개했어요", "success");
    setCheck(null);
    setConfirmed(new Set());
    setPhase("idle");
    router.refresh();
  }

  async function runCheck() {
    setError(null);
    setPhase("checking");
    const res = await postJson<CheckOk>("/api/ai/check", { shopId, surface: "landing" } satisfies CheckRequest);
    if (!res.ok) {
      setError(res.message);
      setPhase("idle");
      return;
    }
    if (!res.body.generationId) {
      setError("검사 결과를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setPhase("idle");
      return;
    }
    const state: CheckState = {
      generationId: res.body.generationId,
      status: res.body.data.status,
      issues: res.body.data.result?.issues ?? [],
    };
    setCheck(state);
    setConfirmed(new Set());
    if (state.issues.length === 0) {
      await publish(state, []);
    } else {
      setPhase("review");
    }
  }

  async function unpublish() {
    setUnpublishing(true);
    const res = await postJson("/api/landing/unpublish", { shopId } satisfies UnpublishRequest);
    setUnpublishing(false);
    setUnpublishOpen(false);
    if (!res.ok) return toast.show(res.message, "error");
    toast.show("비공개로 바꿨어요", "success");
    router.refresh();
  }

  const busy = phase === "checking" || phase === "publishing";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={published ? "success" : "neutral"}>{published ? "공개 중" : "비공개"}</Badge>
        {published && publishedAt && <span className="text-sm text-muted">{formatKoreanDate(publishedAt)} 공개</span>}
        {published && publicPath && (
          <a
            href={publicPath}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-700 hover:underline"
          >
            <Icon name="external" className="h-4 w-4" />
            손님 페이지 열어 보기
            <span className="sr-only">(새 창)</span>
          </a>
        )}
      </div>

      {blockers.length > 0 && (
        <Notice tone="danger" title="공개하려면 먼저 해 주세요">
          <ReadinessList items={blockers} />
        </Notice>
      )}
      {warnings.length > 0 && (
        <Notice tone="warning" title="공개 전에 확인해 보세요">
          <ReadinessList items={warnings} />
        </Notice>
      )}
      {published && lastCheck.stale && (
        <Notice tone="info">
          {lastCheck.checkedAt
            ? "공개 전 검사 뒤에 바뀐 문구가 있어요. 다시 검사해 두면 안심이에요."
            : "아직 공개 전 검사를 하지 않았어요. 한 번 검사해 두면 안심이에요."}
        </Notice>
      )}

      {error && <Notice tone="danger">{error}</Notice>}

      {phase === "review" && check && (
        <div className="space-y-3">
          <Notice tone={blockIssues.length > 0 ? "warning" : "info"} title="검사에서 확인할 문구가 나왔어요">
            {blockIssues.length > 0
              ? "'고쳐야 해요' 문구를 고치거나, 사실이면 '사실이에요'를 눌러 주세요."
              : "고치지 않아도 공개할 수 있어요. 한 번 읽어 보세요."}
          </Notice>
          <CheckIssues
            shopId={shopId}
            checkGenerationId={check.generationId}
            issues={check.issues}
            slotLabels={slotLabels}
            sources={sources}
            confirmed={confirmed}
            onToggleConfirm={(key) =>
              setConfirmed((prev) => {
                const next = new Set(prev);
                if (next.has(key)) next.delete(key);
                else next.add(key);
                return next;
              })
            }
            onChanged={() => {
              setCheck(null);
              setPhase("idle");
              router.refresh();
            }}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              size="lg"
              disabled={unconfirmed.length > 0}
              onClick={() => publish(check, [...confirmed])}
            >
              {published ? "이대로 다시 공개하기" : "이대로 공개하기"}
            </Button>
            <Button size="lg" variant="secondary" onClick={runCheck}>
              다시 검사하기
            </Button>
          </div>
          {unconfirmed.length > 0 && <p className="text-sm text-muted">확인하지 않은 문구 {unconfirmed.length}개가 남아 있어요.</p>}
        </div>
      )}

      {phase !== "review" && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" loading={busy} disabled={blockers.length > 0 || busy} onClick={runCheck} data-testid="publish-button">
            <Icon name="check" className="h-5 w-5" />
            {published ? "다시 검사하고 공개하기" : "검사하고 공개하기"}
          </Button>
          {published && (
            <Button size="lg" variant="secondary" disabled={busy} onClick={() => setUnpublishOpen(true)}>
              비공개로 바꾸기
            </Button>
          )}
        </div>
      )}
      {phase === "checking" && <p className="text-sm text-muted">공개될 문구를 검사하고 있어요…</p>}
      {phase === "idle" && !published && blockers.length === 0 && (
        <p className="text-sm leading-relaxed text-muted">공개하기 전에 AI 가 문구에 지어낸 내용이나 과장된 표현이 없는지 한 번 더 살펴봐요.</p>
      )}

      <Modal
        open={unpublishOpen}
        onClose={() => setUnpublishOpen(false)}
        title="비공개로 바꿀까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setUnpublishOpen(false)}>
              취소
            </Button>
            <Button variant="danger" loading={unpublishing} onClick={unpublish}>
              비공개로 바꾸기
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">
          손님이 가게 주소로 들어오면 &quot;준비 중&quot; 안내가 보여요. 언제든 다시 공개할 수 있어요.
        </p>
      </Modal>
    </div>
  );
}

function ReadinessList({ items }: { items: ReadinessItem[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
          <span>{item.message}</span>
          <Link href={item.href} className="inline-flex min-h-8 items-center font-semibold underline underline-offset-4">
            {item.hrefLabel}
          </Link>
        </li>
      ))}
    </ul>
  );
}
