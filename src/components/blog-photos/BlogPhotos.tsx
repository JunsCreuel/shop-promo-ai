"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/Textarea";
import { useSaveFiles, type SaveFile } from "@/components/ui/saveFiles";
import { reportCredits } from "@/components/auto-banner/aiClient";
import { BLOG_PHOTOS_FREE, blogPhotosAllowed, fmtCredits, perkLabel, type CreditStatus } from "@/lib/credits/plans";
import { accountOf, remainLabel, usedTail } from "@/components/auto-banner/usage";
import { BLOG_TEXT_MAX, type BlogSpot } from "./paragraphs";
import { UPCOMING_LABEL } from "@/config/site";
import { blobFrom } from "@/lib/blobFrom";

/**
 * 블로그 사진 화면 (2026-11-20 P-035, 대표 "블로그 포스트용 일반 사진, 그 내용에 어울리는", 추천안대로):
 * 블로그 글 붙여넣기 → 만들기(300크레딧) → 문단을 그대로 보여 주고 고른 자리마다 글자 없는 사진이 오는 대로 채워짐.
 * 사진마다 다시 그리기(쿠폰 6장까지 무료, 그 뒤 50) · 다운로드, 전부 다운로드. 글·사진은 저장하지 않는다 (화면을 닫으면 사라짐).
 */

type Spot = BlogSpot & { sig: string };
type Plan = { paragraphs: string[]; spots: Spot[]; ticket: string | null };
type Photo = { status: "loading" } | { status: "done"; src: string } | { status: "error"; message: string };

/** 예시는 정보성 글 (가게·음식 소개 글은 사진을 만들지 않음) */
const PLACEHOLDER = "예) 겨울철 건조한 두피, 이렇게 관리해요\n\n샴푸는 미지근한 물로, 손톱 대신 손끝으로 두피를 문지르듯 감아 주세요.\n\n드라이어는 두피에서 한 뼘 떨어뜨리고, 마지막은 찬 바람으로 마무리해요.";

/** 우리 앱이 처리하지 않은 앞단 오류(HTML 401·403·502·503)면 한 번 더 보낸다 (FullResults 와 같은 이유: 동시에 보낸 요청 하나가 앞단에서 막힘) */
async function postJson(url: string, body: unknown): Promise<{ res: Response; data: Record<string, unknown> | null }> {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (data || i >= 1 || ![401, 403, 502, 503].includes(res.status)) return { res, data };
  }
}

const message = (data: Record<string, unknown> | null, fallback: string) => (typeof data?.message === "string" && data.message.length <= 200 ? data.message : fallback);

export function BlogPhotos({ initialCredits }: { initialCredits: CreditStatus | null }) {
  const [text, setText] = useState("");
  const [credits, setCredits] = useState(initialCredits);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  // "← 글 고치기"를 눌러도 만든 사진은 남긴다 (P-005 2026-11-25: 누르면 5장이 사라져 다시 볼 길이 없었다). 새로 만들 때만 바뀜
  const [editing, setEditing] = useState(false);
  const [photos, setPhotos] = useState<Record<number, Photo>>({});
  const [freeUsed, setFreeUsed] = useState(0);
  const { save, retry } = useSaveFiles();

  const unlimited = !credits || credits.unlimited;
  const locked = credits && !credits.unlimited && !blogPhotosAllowed(credits.plan) ? perkLabel("blogPhotos") : null;
  const freeLeft = plan?.ticket ? Math.max(0, BLOG_PHOTOS_FREE - freeUsed) : 0;

  function took(data: Record<string, unknown> | null, res: Response) {
    reportCredits(res, data as { credits?: number | null });
    if (data && typeof data.credits === "number") setCredits((c) => (c ? { ...c, balance: data.credits as number } : c));
  }

  async function draw(after: number, spot: Spot, ticket: string | null) {
    setPhotos((p) => ({ ...p, [after]: { status: "loading" } }));
    try {
      const { res, data } = await postJson("/api/auto/blog-photos/photo", { scene: spot.scene, sig: spot.sig, ...(ticket ? { ticket } : {}) });
      took(data, res);
      if (!res.ok || typeof data?.image !== "string") throw new Error(message(data, "사진을 그리지 못했어요."));
      if (data.free === true && ticket) setFreeUsed((n) => n + 1);
      setPhotos((p) => ({ ...p, [after]: { status: "done", src: data.image as string } }));
    } catch (e) {
      setPhotos((p) => ({ ...p, [after]: { status: "error", message: e instanceof Error ? e.message : "사진을 그리지 못했어요." } }));
    }
  }

  async function make() {
    if (busy || locked || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { res, data } = await postJson("/api/auto/blog-photos", { text });
      took(data, res);
      if (!res.ok || !Array.isArray(data?.paragraphs) || !Array.isArray(data?.spots)) throw new Error(message(data, "글을 읽지 못했어요. 잠시 뒤 다시 해 주세요."));
      const next: Plan = { paragraphs: data.paragraphs as string[], spots: data.spots as Spot[], ticket: typeof data.ticket === "string" ? data.ticket : null };
      setPlan(next);
      setEditing(false);
      setFreeUsed(0);
      setPhotos(Object.fromEntries(next.spots.map((s) => [s.after, { status: "loading" } as Photo])));
      window.scrollTo({ top: 0 });
      next.spots.forEach((s) => void draw(s.after, s, next.ticket));
    } catch (e) {
      setError(e instanceof Error ? e.message : "글을 읽지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function files(only?: number): Promise<SaveFile[]> {
    if (!plan) return [];
    const list = plan.spots.map((s, i) => ({ s, i })).filter(({ s }) => only === undefined || s.after === only);
    const out: SaveFile[] = [];
    for (const { s, i } of list) {
      const p = photos[s.after];
      if (p?.status !== "done") continue;
      out.push({ blob: await blobFrom(p.src), name: `blog-photo-${i + 1}.jpg` });
    }
    return out;
  }

  // 손님 화면 단위 = 이용 횟수 (팀장 결정, 요금제팀 P-003 7-4): 체험 "무료 체험 1건/다 씀" · 등급 "새 홍보물 n건" · 관리자 안 보임
  const account = accountOf(credits);
  const remain = remainLabel(account, credits?.balance ?? null, credits?.trial);
  const credit = remain && <span className="text-sm tabular-nums text-body">{remain}</span>;

  if (plan && !editing) {
    const done = plan.spots.filter((s) => photos[s.after]?.status === "done").length;
    // 무료 다시 그리기(쿠폰 6장)를 다 쓰면 "· 1회 사용"
    const redrawCost = unlimited || freeLeft > 0 ? "" : usedTail(account, "1회");
    return (
      <div className="mx-auto max-w-[720px] px-5 pb-16 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setEditing(true)} className="press inline-flex h-10 items-center text-sm text-body hover:text-ink">
            ← 글 고치기
          </button>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {credit}
            {retry}
            {/* 내 디자인 저장은 업데이트 예정 (2026-11-20 사용자 "버튼은 만들어 두되 클릭은 안 되게") */}
            <button type="button" disabled className="h-10 rounded-btn border border-line px-4 text-sm text-muted disabled:cursor-not-allowed">
              내 디자인에 저장 · {UPCOMING_LABEL}
            </button>
            <button
              type="button"
              disabled={done === 0}
              onClick={async () => void save(await files())}
              className="press h-10 rounded-btn bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-40"
            >
              사진 모두 다운로드{done ? ` (${done}장)` : ""}
            </button>
          </div>
        </div>
        <article className="mt-8 space-y-6">
          {plan.paragraphs.map((para, i) => {
            const spot = plan.spots.find((s) => s.after === i);
            const p = spot ? photos[i] : undefined;
            return (
              <div key={i} className="space-y-6">
                <p className="whitespace-pre-wrap break-keep text-base leading-relaxed text-body">{para}</p>
                {spot && (
                  <figure>
                    {p?.status === "done" ? (
                      // eslint-disable-next-line @next/next/no-img-element -- 서버가 보낸 사진 (data URL)
                      <img src={p.src} alt={spot.alt} className="block aspect-[4/3] w-full rounded-card object-cover" />
                    ) : p?.status === "error" ? (
                      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-card bg-subtle px-6 text-center text-sm text-muted">{p.message}</div>
                    ) : (
                      <div className="flex aspect-[4/3] w-full animate-pulse items-center justify-center rounded-card bg-subtle text-sm text-muted">사진 그리는 중…</div>
                    )}
                    <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm text-muted">{spot.alt}</span>
                      <span className="flex items-center gap-1">
                        <button type="button" disabled={p?.status === "loading"} onClick={() => void draw(i, spot, plan.ticket)} className="press h-9 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink disabled:opacity-40">
                          다시 그리기{redrawCost}
                        </button>
                        <button type="button" disabled={p?.status !== "done"} onClick={async () => void save(await files(i))} className="press h-9 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink disabled:opacity-40">
                          다운로드
                        </button>
                      </span>
                    </figcaption>
                  </figure>
                )}
              </div>
            );
          })}
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[720px] px-5 pb-16 pt-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-xl font-bold xl:text-2xl">블로그 사진</h1>
        {credit}
      </div>
      <div className="mt-8">
        <div className="mb-2 flex items-baseline justify-between">
          <label htmlFor="blog-text" className="text-base font-bold text-ink">
            블로그 글
          </label>
          <span className="text-sm tabular-nums text-muted">
            {text.length}/{fmtCredits(BLOG_TEXT_MAX)}
          </span>
        </div>
        <Textarea id="blog-text" rows={16} value={text} maxLength={BLOG_TEXT_MAX} onChange={(e) => setText(e.target.value)} placeholder={PLACEHOLDER} />
      </div>
      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
        {plan && (
          <button type="button" onClick={() => setEditing(false)} className="press h-12 rounded-btn border border-line px-5 text-base text-ink hover:bg-subtle">
            만든 사진 보기
          </button>
        )}
        {locked ? (
          <a href="/pricing" className="text-sm text-body underline underline-offset-4 hover:text-ink">
            {locked} · 요금제
          </a>
        ) : (
          !unlimited && <span className="text-sm text-body">블로그 사진 1회 사용</span>
        )}
        <button
          type="button"
          onClick={() => void make()}
          disabled={busy || Boolean(locked) || !text.trim()}
          className="press h-12 rounded-btn bg-brand-700 px-8 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:opacity-40"
        >
          {busy ? "PROMO가 글을 읽는 중…" : "사진 만들기"}
        </button>
      </div>
    </div>
  );
}
