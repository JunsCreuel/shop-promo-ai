"use client";

import { useEffect, useMemo, useState, type MutableRefObject } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";
import { canvasSansFamily } from "../banner-editor/fonts";
import type { Layer } from "../banner-editor/templates";
import { LiveCanvas } from "../auto-banner/LiveCanvas";
import { STYLE_PRESETS, type StyleId } from "../auto-banner/presets";
import { callCards, callImage, onCredits, type CardsAi } from "../auto-banner/aiClient";
import { CARD_SIZES, composeCard } from "./composeCard";
import { CREDIT_COST, cardsAllowed, fmtCredits, type CreditStatus } from "@/lib/credits/plans";

/**
 * 인스타 카드뉴스 (/create/cards, 스탠다드·프로 전용).
 * 문장 한 줄 → AI 가 5~8장 글·인스타 본문·해시태그를 짠다(/api/auto/cards) → 표지 사진 1장(쿠폰으로 무료)
 * → 트렌디 스타일로 장마다 그린다. 장마다 바로 고치고(LiveCanvas) 실제 크기 PNG 로 내려받는다.
 */

const CARD_STYLE_IDS: StyleId[] = ["trend_clean", "trend_pop", "trend_sport", "trend_retro", "trend_premium"];
const COUNTS = [5, 6, 7, 8];

type Shape = "portrait" | "square";
type Run =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; ai: CardsAi; image: string | null; cutout: string | null; photo: "loading" | "ok" | "error" };

export default function CardNews({ initialCredits }: { initialCredits: CreditStatus | null }) {
  const [text, setText] = useState("");
  const [style, setStyle] = useState<StyleId | "">("");
  const [count, setCount] = useState(6);
  const [shape, setShape] = useState<Shape>("portrait");
  const [run, setRun] = useState<Run>({ status: "idle" });
  const [credits, setCredits] = useState(initialCredits);
  // 결과 화면에서 직접 고친 장 (장 번호 → 레이어)
  const [edited, setEdited] = useState<Record<number, Layer[]>>({});
  // 장마다 실제 크기 PNG 를 뽑는 함수 자리 (최대 10장)
  const [exportRefs] = useState<MutableRefObject<(() => Promise<Blob | null>) | null>[]>(() => Array.from({ length: 10 }, () => ({ current: null })));
  const fontFamily = useMemo(() => (typeof document === "undefined" ? "sans-serif" : canvasSansFamily()), []);

  useEffect(
    () =>
      onCredits((e) => {
        if ("out" in e) setRun({ status: "error", message: "크레딧이 부족해요." });
        else if (e.balance !== null) setCredits((c) => (c ? { ...c, balance: e.balance as number } : c));
      }),
    [],
  );

  const allowed = !credits || credits.unlimited || cardsAllowed(credits.plan);

  async function make() {
    if (!text.trim() || run.status === "loading") return;
    setRun({ status: "loading" });
    setEdited({});
    const r = await callCards(text.trim(), style, count);
    if (r.kind === "off") return setRun({ status: "error", message: "카드뉴스 기능이 아직 연결되지 않았어요." });
    if (r.kind === "error") return setRun({ status: "error", message: r.message });
    const ai = r.result;
    setRun({ status: "done", ai, image: null, cutout: null, photo: "loading" });
    const sc = STYLE_PRESETS[ai.style].scheme;
    const img = await callImage(ai.style, "portrait", ai.subject, sc ? [sc.bg, sc.accent] : [], ai.mood, r.ticket, ai.industry);
    setRun((cur) => (cur.status === "done" && cur.ai === ai ? { ...cur, image: img.kind === "ok" ? img.image : null, cutout: img.kind === "ok" ? (img.cutout ?? null) : null, photo: img.kind === "ok" ? "ok" : "error" } : cur));
  }

  const items = useMemo(() => {
    if (run.status !== "done") return [];
    const size = CARD_SIZES[shape];
    const { ai } = run;
    const shop = { name: ai.shop.name, phone: ai.shop.phone, address: ai.shop.address, benefit: ai.shop.benefit, period: ai.shop.period };
    return ai.slides.map((s, i) => ({ size, ...composeCard(STYLE_PRESETS[ai.style], s, i, ai.slides.length, shop, ai.label, size, run.image, i === 0 ? run.cutout : null) }));
  }, [run, shape]);

  async function download(i: number) {
    const blob = await exportRefs[i]?.current?.();
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `카드뉴스-${String(i + 1).padStart(2, "0")}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function downloadAll() {
    for (let i = 0; i < items.length; i++) {
      await download(i);
      await new Promise((ok) => setTimeout(ok, 400));
    }
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-[640px] px-5 pb-16 text-center">
        <p className="rounded-card bg-subtle px-5 py-8 text-body">카드뉴스는 스탠다드·프로 전용이에요.</p>
        <Link href="/pricing" className={cn(buttonClasses({ size: "md" }), "mt-5")}>
          요금제 보기
        </Link>
      </div>
    );
  }

  const caption = run.status === "done" ? `${run.ai.caption.trim()}\n\n${run.ai.hashtags.map((h) => `#${h.replace(/^#/, "").replace(/\s+/g, "")}`).join(" ")}` : "";

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-20">
      <div className="mx-auto max-w-[760px] space-y-4">
        <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="예) 가을 수분 관리 이벤트 카드뉴스, 첫 방문 20% 할인, 수분 관리 7만원 리프팅 9만원, 02-123-4567" maxLength={1600} aria-label="카드뉴스 내용" />
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="스타일">
          <Chip on={style === ""} onClick={() => setStyle("")}>
            AI 추천
          </Chip>
          {CARD_STYLE_IDS.map((id) => (
            <Chip key={id} on={style === id} onClick={() => setStyle(id)}>
              {STYLE_PRESETS[id].name}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-btn bg-subtle p-1" role="radiogroup" aria-label="장 수">
            {COUNTS.map((n) => (
              <Seg key={n} on={count === n} onClick={() => setCount(n)}>
                {n}장
              </Seg>
            ))}
          </div>
          <div className="flex gap-1 rounded-btn bg-subtle p-1" role="radiogroup" aria-label="비율">
            <Seg on={shape === "portrait"} onClick={() => setShape("portrait")}>
              4:5
            </Seg>
            <Seg on={shape === "square"} onClick={() => setShape("square")}>
              1:1
            </Seg>
          </div>
          <div className="ml-auto flex items-center gap-3">
            {credits && !credits.unlimited && (
              <span className="text-sm text-muted">
                크레딧 <b className="font-bold text-ink">{fmtCredits(credits.balance)}</b>
              </span>
            )}
            <Button onClick={() => void make()} loading={run.status === "loading"} disabled={!text.trim()}>
              카드뉴스 만들기<span className="ml-1.5 text-white/70">{fmtCredits(CREDIT_COST.cards)}크레딧</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-10">
        {run.status === "loading" && (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-card bg-subtle text-sm text-muted" role="status">
            <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
            PROMO가 제작 중…
          </div>
        )}
        {run.status === "error" && <p className="rounded-card bg-red-50 px-4 py-3 text-sm text-red-700">{run.message}</p>}
        {run.status === "done" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {STYLE_PRESETS[run.ai.style].name} · {items.length}장{run.photo === "loading" ? " · 사진 만드는 중…" : run.photo === "error" ? " · 사진을 만들지 못했어요" : ""}
              </p>
              <Button variant="secondary" onClick={() => void downloadAll()}>
                모두 내려받기
              </Button>
            </div>
            <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-3">
              {items.map((it, i) => (
                <div key={`${i}-${shape}`} className="w-[300px] shrink-0 snap-start space-y-2">
                  <LiveCanvas
                    item={{ ...it, layers: edited[i] ?? it.layers }}
                    fontFamily={fontFamily}
                    maxH={shape === "portrait" ? 375 : 300}
                    onChange={(layers) => setEdited((e) => ({ ...e, [i]: layers }))}
                    exportRef={exportRefs[i]}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                    <Button variant="ghost" size="sm" onClick={() => void download(i)}>
                      내려받기
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mx-auto max-w-[760px] space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">인스타 본문</h2>
                <CopyButton text={caption} />
              </div>
              <Textarea rows={8} value={caption} readOnly aria-label="인스타 본문" />
              {run.ai.notes && <p className="text-sm text-muted">{run.ai.notes}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("h-10 rounded-full border px-4 text-sm transition-colors", on ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-line bg-surface text-body hover:bg-subtle")}>
      {children}
    </button>
  );
}

function Seg({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("h-9 rounded-lg px-3 text-sm transition-colors", on ? "bg-surface font-medium text-ink shadow-sm" : "text-muted hover:text-ink")}>
      {children}
    </button>
  );
}
