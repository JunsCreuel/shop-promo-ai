"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { FEED_FONT, FEED_SIZE, feedFileName, layoutFeedImage, paletteFor, type FeedLayout } from "@/lib/event/feedImage";
import type { EventFacts } from "@/lib/event/schema";

/**
 * ③-2 인스타 피드 이미지 (글자·색 틀). 배치는 lib/event/feedImage.ts, 여기서는 Canvas 로 그려 PNG 로 보여 주고 저장한다.
 * AI 호출 없음 (원가 0원). 실제 크기 1080×1350 으로 그리고 화면에는 줄여서 보여 준다.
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

export function FeedImage({ facts, headline, seed }: { facts: EventFacts; headline: string; seed: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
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
      const b = await new Promise<Blob | null>((ok) => draw(layout).toBlob(ok, "image/png"));
      if (!alive || !b) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    })();
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
    // key 가 같으면 다시 그리지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div>
      <div className="overflow-hidden rounded-card border border-line-soft bg-subtle" style={{ aspectRatio: `${FEED_SIZE.width} / ${FEED_SIZE.height}` }}>
        {url && <img src={url} alt="인스타 피드 이미지" className="h-full w-full" />}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={!blob} onClick={() => blob && void save([{ blob, name: feedFileName(facts.storeName) }])}>
          이미지 저장
        </Button>
        {retry}
      </div>
    </div>
  );
}
