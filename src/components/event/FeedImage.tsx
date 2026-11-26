"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { FEED_FONT, FEED_SIZE, feedFileName, layoutFeedImage, paletteFor, type FeedLayout } from "@/lib/event/feedImage";
import type { EventFacts } from "@/lib/event/schema";
import { blobFrom } from "@/lib/blobFrom";

/**
 * ③-2 인스타 피드 이미지. 배치는 lib/event/feedImage.ts, 여기서는 Canvas 로 글자·색 밑그림을 그리고(입력값 그대로),
 * eventId 가 있으면 그 밑그림을 /api/event/image 로 보내 이미지 AI 마무리 렌더를 받는다 (2026-11-13 사용자 선택 A, "코드로만 그리면 PPT 형식").
 * 마무리 이미지는 서버가 글자를 입력값과 대조한 것만 온다. 실패하면 밑그림을 그대로 보여 준다.
 * 실제 크기 1080×1350 으로 그리고 화면에는 줄여서 보여 준다.
 */

const font = (size: number, weight: number) => `${weight} ${size}px ${FEED_FONT}`;

function draw(layout: FeedLayout): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = layout.width;
  c.height = layout.height;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = layout.palette.bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.textBaseline = "top";
  for (const o of layout.ops) {
    if (o.kind === "rect") {
      ctx.fillStyle = o.color;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      continue;
    }
    ctx.font = font(o.size, o.weight);
    ctx.fillStyle = o.color;
    ctx.textAlign = o.align;
    ctx.fillText(o.text, o.x, o.y);
    if (o.strike) {
      const left = o.align === "left" ? o.x : o.x - o.width;
      ctx.fillRect(left, o.y + o.size * 0.55, o.width, Math.max(2, o.size * 0.06));
    }
  }
  return c;
}

type Stage = "drawing" | "finishing" | "done" | "failed" | "draft";

export function FeedImage({ facts, headline, seed, eventId, admin = false }: { facts: EventFacts; headline: string; seed: string; eventId?: string; admin?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  // 마무리된 이미지 (관리자가 첫 화면 예시로 올릴 때 보냄, 2026-11-17)
  const [finished, setFinished] = useState<string | null>(null);
  const [shown, setShown] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("drawing");
  const asked = useRef<string | null>(null);
  const { save, retry } = useSaveFiles();
  const key = JSON.stringify([facts.storeName, facts.treatments, facts.period, headline, seed]);

  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    (async () => {
      const text = [facts.storeName, headline, facts.period, ...facts.treatments.flatMap((t) => [t.name, t.eventPrice, t.regularPrice ?? "", t.discount ?? ""])].join("");
      // 글꼴이 다 받아진 뒤 그려야 다른 글꼴로 재지 않음 (Pretendard 는 글자 묶음별로 받으므로 쓸 글자를 넘김)
      await Promise.all([500, 600, 700, 800].map((w) => document.fonts.load(font(40, w), text).catch(() => [])));
      const measureCtx = document.createElement("canvas").getContext("2d")!;
      const layout = layoutFeedImage({
        facts,
        headline,
        palette: paletteFor(seed),
        measure: (t, size, weight) => {
          measureCtx.font = font(size, weight);
          return measureCtx.measureText(t).width;
        },
      });
      const canvas = draw(layout);
      const b = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      if (!alive || !b) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
      setDraft(eventId ? canvas.toDataURL("image/png") : null);
      setStage(eventId ? "finishing" : "draft");
    })();
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
    // key 가 같으면 다시 그리지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // 밑그림이 나오면 한 번 마무리 렌더 요청 (같은 밑그림으로 두 번 보내지 않음)
  async function finish(image: string) {
    setStage("finishing");
    try {
      const res = await fetch("/api/event/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, image }) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; image?: string };
      if (!res.ok || !body.ok || !body.image) throw new Error("finish");
      const b = await blobFrom(body.image);
      setFinished(body.image);
      setShown("idle");
      setBlob(b);
      setUrl(URL.createObjectURL(b));
      setStage("done");
    } catch {
      setStage("failed");
    }
  }
  // 관리자: 마무리된 세트를 첫 화면 예시 띠에 올림 (/api/admin/showcase, 글은 서버가 저장된 세트에서 꺼냄)
  async function showOnHome() {
    if (!finished || !eventId) return;
    setShown("sending");
    try {
      const res = await fetch("/api/admin/showcase", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, image: finished }) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
      setShown(res.ok && body.ok ? "sent" : "failed");
    } catch {
      setShown("failed");
    }
  }

  useEffect(() => {
    if (!draft || !eventId || asked.current === key) return;
    asked.current = key;
    void finish(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  return (
    <div>
      <div className="overflow-hidden rounded-card border border-line-soft bg-subtle" style={{ aspectRatio: `${FEED_SIZE.width} / ${FEED_SIZE.height}` }}>
        <div className="relative h-full w-full">
          {url && <img src={url} alt="인스타 피드 이미지" className="h-full w-full" />}
          {stage === "finishing" && (
            <div className="absolute inset-x-0 bottom-0 bg-ink/70 px-4 py-3 text-center text-sm font-semibold text-white">PROMO가 마무리 중…</div>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={!blob || stage === "finishing"} onClick={() => blob && void save([{ blob, name: feedFileName(facts.storeName) }])}>
          이미지 저장
        </Button>
        {stage === "failed" && draft && (
          <>
            <span className="text-sm text-muted">마무리하지 못했어요</span>
            <Button size="sm" variant="ghost" onClick={() => void finish(draft)}>
              다시 마무리
            </Button>
          </>
        )}
        {admin && stage === "done" && finished && (
          <Button size="sm" variant="ghost" disabled={shown === "sending" || shown === "sent"} onClick={() => void showOnHome()}>
            {shown === "sent" ? "첫 화면에 올렸어요" : shown === "sending" ? "올리는 중…" : "첫 화면 예시로 올리기"}
          </Button>
        )}
        {shown === "failed" && <span className="text-sm text-red-600">올리지 못했어요</span>}
        {retry}
      </div>
    </div>
  );
}
