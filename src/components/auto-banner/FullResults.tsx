"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { draftImage } from "@/components/admin/draftCanvas";
import { draftTexts, type DraftAspect, type DraftInput } from "@/components/admin/fullDraft";
import { pingFunnel } from "@/components/funnel/ping";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { CREDIT_COST, fmtCredits } from "@/lib/credits/plans";
import { LOOK_INFO, gridTexts, isCodeLook, paletteFor, slotLayout, type CustomerLook, type GridCell } from "./fullEngine";
import { saveDesign } from "./designsClient";
import { pxSizeId } from "@/components/banner-editor/templates";
import { CodeSlot } from "@/components/code-looks/CodeSlot";
import { codeInput, composeCode, type CodeJobData } from "@/components/code-looks";
import type { SetItem } from "./compose";
import { fullDesignPayload } from "./fullSave";
import { editPayload, type SplitResultLike } from "./splitEdit";
import { elapsedLabel } from "./makeSteps";
import type { IndustryId } from "./brief";

/**
 * 새 홍보물 결과 (2026-11-19 손님 화면 연결): 서로 다른 기법 4장(무료 체험 2장)을 한꺼번에 그리고 오는 대로 보여 준다.
 * 하나를 누르면 크게 보고 다운로드 · 다시 그리기(쿠폰이 남으면 무료, 아니면 150크레딧).
 * 서버(/api/auto/full)가 글자 검사를 통과한 그림만 준다. 못 통과하면 그 칸은 "다시 그리기" (쓴 쿠폰·크레딧은 서버가 돌려줌).
 */
export type FullJob = {
  /** 바뀌면 처음부터 다시 그린다 */
  id: number;
  ticket: string | null;
  /** 만들 것 (a2·sns) — 내 디자인 저장용 */
  sizeId: string;
  draft: DraftInput;
  aspect: DraftAspect;
  looks: CustomerLook[];
  industry: IndustryId | "";
  /** 영어 업종 · 주인공 설명 (분석 AI) */
  industryEn: string;
  subject: string;
  bigWord: string;
  noMood: boolean;
  /** 상황 id (situations.ts, 2026-11-20). 서버가 주인공·규칙을 상황 표에서 읽는다 */
  situation?: string;
  /** 사장님이 적은 줄 (그림에 한 번만, 서버 되풀이 검사) */
  once?: string[];
  /** 사장님 상품 사진 (data URL) */
  photo: string | null;
  /** 격자 카탈로그 칸 = 이름·가격을 적은 메뉴 (2026-11-22) */
  items?: GridCell[];
  /** 코드 템플릿 칸이 쓰는 주문서 값 (2026-11-22 가격 카드·글 안내판·기장 가격표) */
  code?: CodeJobData;
  /** 무료 체험: 워터마크 + 긴 변 1600px */
  watermark: boolean;
  shopName: string;
  /** 내 디자인에 저장된 디자인 (다시 열었을 때) */
  designId?: string | null;
  /** 장마다 "수정"으로 연 편집 디자인 (한 번 연 장은 다시 나누지 않고 그 디자인을 연다, 2026-11-19) */
  edits?: (string | null)[];
};

type Slot = { look: CustomerLook; status: "loading" | "done" | "error"; image?: string; message?: string };

const ASPECT_CLASS: Record<DraftAspect, string> = { "1:1": "aspect-square", "4:5": "aspect-[4/5]", "3:4": "aspect-[3/4]", "16:9": "aspect-video", "9:16": "aspect-[9/16]" };

export function FullResults({ job, saved, onCredits, onSaved, onProgress }: { job: FullJob; saved?: (string | null)[]; onCredits?: (credits: number | null) => void; onSaved?: (designId: string) => void; onProgress?: (states: Slot["status"][]) => void }) {
  // 다시 열었으면 저장된 그림 그대로 (그리지 않음), 새로 만들면 장수만큼 "제작 중"
  const [slots, setSlotsState] = useState<Slot[]>(() =>
    saved ? job.looks.map((look, i) => (saved[i] ? { look, status: "done", image: saved[i] as string } : { look, status: "error", message: "완성하지 못했어요." })) : job.looks.map((look) => ({ look, status: "loading" })),
  );
  const slotsRef = useRef(slots);
  const setSlots = (f: (s: Slot[]) => Slot[]) =>
    setSlotsState((s) => {
      const next = f(s);
      slotsRef.current = next;
      return next;
    });

  // 내 디자인 자동 저장 (2026-11-19 보안 점검 1번: 메모리에만 있어 새로고침하면 사라지던 것). 그림이 올 때마다 차례로 저장한다
  const designId = useRef<string | null>(job.designId ?? null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  function persist() {
    queue.current = queue.current.then(async () => {
      const cur = slotsRef.current;
      // 이미 저장된 그림은 저장소 주소(아래에서 바꿔 둠)라 다시 올라가지 않는다
      const images = cur.map((x) => (x.status === "done" && x.image ? x.image : null));
      if (!images.some(Boolean)) return;
      const first = images.find(Boolean) as string;
      const thumb = await thumbOf(first).catch(() => undefined);
      const res = await saveDesign(designId.current, fullDesignPayload({ ...job, edits: edits.current }, images, thumb));
      if (!res) return;
      designId.current = res.id;
      const pages = res.pages ?? [];
      // 저장소 주소로 바뀐 그림을 화면에도 쓴다 (다음 저장 때 같은 그림을 다시 올리지 않게)
      const urls = pages.map((p) => ((p.layers[0] as { src?: unknown } | undefined)?.src as string | undefined) ?? null);
      setSlots((s) => s.map((x, i) => (x.status === "done" && urls[i] && x.image === images[i] ? { ...x, image: urls[i] as string } : x)));
      onSaved?.(res.id);
    });
  }
  // 만드는 과정 패널에 장마다 상태를 알린다 (2026-11-19 만드는 과정 보여 주기)
  useEffect(() => {
    onProgress?.(slots.map((x) => x.status));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 상태가 바뀔 때만
  }, [slots]);
  const [picked, setPicked] = useState<number | null>(null);

  // 수정 (2026-11-19 손님 화면 "수정" 버튼, 사용자 선택 100크레딧): 고른 장을 원본 크기로 나눠 편집기로 연다.
  // 한 번 연 장은 저장된 편집 디자인을 바로 연다 (다시 나누지 않음). 나눈 뒤 저장만 실패하면 다시 눌렀을 때 나눈 것을 다시 쓴다 (크레딧 두 번 안 씀)
  const router = useRouter();
  const edits = useRef<(string | null)[]>(job.edits ? [...job.edits] : []);
  /** 코드 템플릿 칸: 그릴 레이어(숨긴 판이 그림 파일로 뽑음) · 다 그린 레이어(편집기로 열 때) */
  const [codeItems, setCodeItems] = useState<Record<number, { item: SetItem; n: number }>>({});
  const codeLayers = useRef<Record<number, SetItem>>({});
  /** 편집기로 바로 열 수 있는 코드 템플릿 칸 (화면 표시용) */
  const [codeReady, setCodeReady] = useState<Record<number, boolean>>({});
  const splitCache = useRef<Record<number, SplitResultLike>>({});
  const [editing, setEditing] = useState<{ i: number; at: number } | null>(null);
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!editing) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [editing]);

  async function openEdit(i: number) {
    const s = slots[i];
    if (!s?.image || editing) return;
    const known = edits.current[i];
    if (known) return router.push(`/banner?d=${known}`);
    const at = clockNow();
    setEditing({ i, at });
    setNow(at);
    setEditMsg(null);
    // 코드 템플릿 칸은 나누지 않고 그린 레이어 그대로 편집기로 (무료, 글자가 진짜 글자라 바로 고침)
    const code = codeLayers.current[i];
    if (code) {
      try {
        const saved = await saveDesign(null, { title: `${job.shopName.trim() || "우리 가게"} · 수정`.slice(0, 60), sizeId: pxSizeId(code.size.width, code.size.height), style: "", mode: "editor", background: code.background, layers: code.layers, meta: {} });
        if (!saved) return setEditMsg("수정 화면을 저장하지 못했어요. 다시 눌러 주세요.");
        edits.current[i] = saved.id;
        persist();
        await queue.current;
        router.push(`/banner?d=${saved.id}`);
      } catch {
        setEditMsg("연결이 끊겼어요.");
      } finally {
        setEditing(null);
      }
      return;
    }
    try {
      let split = splitCache.current[i];
      if (!split) {
        const image = await blobToDataUrl(await (await fetch(s.image)).blob());
        const res = await fetch("/api/auto/split", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image }) });
        const data = (await res.json().catch(() => null)) as (SplitResultLike & { ok?: boolean; message?: string; credits?: number | null }) | null;
        if (data && "credits" in data) onCredits?.(data.credits ?? null);
        if (!res.ok || !data?.ok) return setEditMsg(data?.message ?? "수정 화면을 준비하지 못했어요.");
        split = splitCache.current[i] = { w: data.w, h: data.h, plate: data.plate, layers: data.layers };
      }
      const saved = await saveDesign(null, editPayload(split, job.shopName));
      if (!saved) return setEditMsg("수정 화면을 저장하지 못했어요. 다시 눌러 주세요.");
      edits.current[i] = saved.id;
      persist();
      await queue.current;
      router.push(`/banner?d=${saved.id}`);
    } catch {
      setEditMsg("연결이 끊겼어요.");
    } finally {
      setEditing(null);
    }
  }
  const { save, retry } = useSaveFiles();
  const live = useRef(job.id);
  const drafts = useRef<Record<number, string>>({});
  /** 칸마다 몇 번 그렸는지 — 다시 받으면 다른 팔레트·사진 방향 (서버 업종 규칙 variant) */
  const tries = useRef<Record<number, number>>({});

  function codeDone(i: number, item: SetItem, image: string) {
    if (live.current !== job.id) return;
    codeLayers.current[i] = item;
    setCodeReady((m) => ({ ...m, [i]: true }));
    setCodeItems(({ [i]: _drop, ...rest }) => rest);
    setSlots((s) => s.map((x, j) => (j === i ? { look: x.look, status: "done", image } : x)));
    persist();
  }
  function codeFail(i: number) {
    setCodeItems(({ [i]: _drop, ...rest }) => rest);
    setSlots((s) => s.map((x, j) => (j === i ? { look: x.look, status: "error", message: "이 칸은 만들지 못했어요." } : x)));
  }

  async function draw(i: number, look: CustomerLook, first = false) {
    if (!first) setSlots((s) => s.map((x, j) => (j === i ? { look, status: "loading" } : x)));
    // 코드 템플릿 (2026-11-22): 서버·그림 AI 없이 화면이 그린다 — 크레딧·쿠폰을 쓰지 않고, 다시 받으면 다음 색
    if (isCodeLook(look)) {
      const variant = i + 4 * (tries.current[i] ?? 0);
      tries.current[i] = (tries.current[i] ?? 0) + 1;
      delete codeLayers.current[i];
      setCodeReady((m) => ({ ...m, [i]: false }));
      const item = composeCode(look, codeInput(job.draft, job.items ?? [], job.code, job.industry, variant), job.aspect);
      setCodeItems((m) => ({ ...m, [i]: { item, n: variant } }));
      return;
    }
    try {
      const layout = slotLayout(i);
      const image = drafts.current[i] ?? (drafts.current[i] = await draftImage(job.draft, job.aspect, paletteFor(job.industry, i), layout));
      const variant = i + 4 * (tries.current[i] ?? 0);
      tries.current[i] = (tries.current[i] ?? 0) + 1;
      const body = JSON.stringify({ ticket: job.ticket ?? undefined, image, industryId: job.industry || undefined, variant, texts: look === "artgrid" ? gridTexts(job.draft, job.items ?? []) : draftTexts(job.draft), items: look === "artgrid" ? (job.items ?? []) : [], look, aspect: job.aspect, layout, subject: job.subject, industry: job.industryEn, price: job.draft.price, was: job.draft.was, bigWord: job.bigWord, noMood: job.noMood, situation: job.situation ?? "", once: job.once ?? [], ...(job.photo ? { photo: job.photo } : {}) });
      const send = () => fetch("/api/auto/full", { method: "POST", headers: { "content-type": "application/json" }, body });
      let res = await send();
      let data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string; credits?: number | null } | null;
      // 2026-11-19 실제 사이트: 동시에 보낸 4장 중 1장이 우리 앱에 닿기 전 앞단(App Hosting → Cloud Run)에서 401(HTML)로 막힘.
      // 앱이 처리하지 않은 요청이라(크레딧·쿠폰 안 씀) 한 번 더 보낸다. 앱이 보낸 401 은 JSON 이라 다시 보내지 않음.
      if (!data && (res.status === 401 || res.status === 403 || res.status === 502 || res.status === 503)) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await send();
        data = (await res.json().catch(() => null)) as typeof data;
      }
      if (live.current !== job.id) return;
      if (data && "credits" in data) onCredits?.(data.credits ?? null);
      if (!res.ok || !data?.ok || !data.image) {
        setSlots((s) => s.map((x, j) => (j === i ? { look, status: "error", message: data?.message ?? "이 칸은 만들지 못했어요." } : x)));
        return;
      }
      setSlots((s) => s.map((x, j) => (j === i ? { look, status: "done", image: data.image } : x)));
      persist();
    } catch {
      if (live.current !== job.id) return;
      setSlots((s) => s.map((x, j) => (j === i ? { look, status: "error", message: "연결이 끊겼어요." } : x)));
    }
  }

  // 새 작업마다 부르는 쪽이 key={job.id} 로 새로 만든다 → 처음 한 번 장수만큼 그린다
  const started = useRef(false);
  useEffect(() => {
    // 개발 모드에서 효과가 두 번 돌아도 한 번만 보낸다 (두 번 보내면 쿠폰을 두 번 씀)
    if (started.current) return;
    started.current = true;
    if (saved) return;
    live.current = job.id;
    job.looks.forEach((look, i) => void draw(i, look, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만
  }, []);

  function pick(i: number) {
    setPicked(i);
    pingFunnel("pick");
  }

  async function download(i: number) {
    const s = slots[i];
    if (!s?.image) return;
    const blob = job.watermark ? await watermarked(s.image) : await (await fetch(s.image)).blob();
    const name = `${job.shopName || "promo"}-${LOOK_INFO[s.look].name}.${job.watermark ? "png" : "jpg"}`.replace(/\s+/g, "-");
    await save([{ blob, name }]);
  }

  const sel = picked !== null ? slots[picked] : null;
  return (
    <div className="space-y-6">
      {/* 결과물을 종이처럼 (첫 화면 PrintObject 와 같은 그림자, 2026-11-19 작업 화면 단조롭다는 지적) */}
      <ul className="grid grid-cols-2 gap-4 rounded-panel bg-subtle p-4 sm:gap-6 sm:p-6">
        {slots.map((s, i) => (
          <li key={i}>
            <button
              type="button"
              disabled={s.status !== "done"}
              onClick={() => pick(i)}
              aria-pressed={picked === i}
              className={`relative block w-full overflow-hidden rounded-btn bg-white p-1.5 shadow-object transition-transform duration-200 ${s.status === "done" ? "hover:-translate-y-1" : ""} ${picked === i ? "ring-2 ring-ink ring-offset-2 ring-offset-subtle" : ""}`}
            >
              {s.status === "done" && s.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 그림 (data URL)
                <img src={s.image} alt={`${LOOK_INFO[s.look].name} 디자인`} className={`block w-full ${ASPECT_CLASS[job.aspect]} object-cover`} />
              ) : s.status === "loading" ? (
                <span className={`flex w-full ${ASPECT_CLASS[job.aspect]} animate-pulse items-center justify-center bg-subtle text-sm text-muted`}>{`${LOOK_INFO[s.look].name} 작업 중…`}</span>
              ) : (
                <span className={`flex w-full ${ASPECT_CLASS[job.aspect]} items-center justify-center bg-subtle px-3 text-center text-sm text-muted`}>{s.message}</span>
              )}
            </button>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">{LOOK_INFO[s.look].name}</span>
              {s.status !== "loading" && (
                <button type="button" onClick={() => void draw(i, s.look)} className="press inline-flex h-9 items-center rounded-btn px-2 text-sm text-muted hover:bg-subtle hover:text-ink">
                  {/* 검사를 못 통과한 칸은 서버가 쿠폰을 돌려줘 무료, 다 그린 칸은 한 장 다시 그리기 크레딧 */}
                  {s.status === "error" ? "다시 받기" : isCodeLook(s.look) ? "다른 색으로 받기" : `이 칸 다시 받기 · ${fmtCredits(CREDIT_COST.redraw)}크레딧`}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {sel?.image && picked !== null && (
        <section className="space-y-4 border-t border-line-soft pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold">{LOOK_INFO[sel.look].name}</h3>
            <div className="flex items-center gap-2">
              {retry}
              <button
                type="button"
                onClick={() => void openEdit(picked)}
                disabled={editing !== null}
                className="press inline-flex h-11 items-center gap-2 rounded-btn border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-subtle disabled:text-muted"
              >
                {editing?.i === picked ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-ink" aria-hidden />
                    {`수정 화면 준비 중 · ${elapsedLabel(now - editing.at)}`}
                  </>
                ) : edits.current[picked] || codeReady[picked] ? (
                  "글자·위치 고치기"
                ) : (
                  `글자·위치 고치기 · ${fmtCredits(CREDIT_COST.split)}크레딧`
                )}
              </button>
              <button type="button" onClick={() => void download(picked)} className="press inline-flex h-11 items-center rounded-btn bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800">
                다운로드
              </button>
            </div>
          </div>
          {editMsg && (
            <p className="text-sm text-danger" role="alert">
              {editMsg}
            </p>
          )}
          <div className="relative mx-auto max-w-[520px] overflow-hidden rounded-btn bg-white p-2 shadow-object">
            {/* eslint-disable-next-line @next/next/no-img-element -- 고른 그림 크게 */}
            <img src={sel.image} alt={`${LOOK_INFO[sel.look].name} 디자인 크게 보기`} className="block w-full" />
            {job.watermark && <WatermarkOverlay />}
          </div>
        </section>
      )}
      {/* 코드 템플릿 칸을 그림 파일로 뽑는 숨긴 판 */}
      {Object.entries(codeItems).map(([k, c]) => (
        <CodeSlot key={`${k}-${c.n}`} item={c.item} onDone={(url) => codeDone(Number(k), c.item, url)} onFail={() => codeFail(Number(k))} />
      ))}
    </div>
  );
}

/** 지금 시각 (누를 때만 부름 — 화면을 그리는 중에는 부르지 않는다) */
function clockNow(): number {
  return Date.now();
}

/** 무료 체험 미리보기 위 워터마크 (다운로드 파일에도 같은 글자를 그림) */
function WatermarkOverlay() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="rotate-[-24deg] select-none font-logo text-5xl font-bold text-white/45 [text-shadow:0_1px_6px_rgb(0_0_0/0.25)]">PROMO.</span>
    </span>
  );
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(b);
  });
}

/** 내 디자인 목록용 작은 그림 (긴 변 360px JPEG) */
async function thumbOf(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const s = Math.min(1, 360 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

async function watermarked(dataUrl: string): Promise<Blob> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const s = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  ctx.save();
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((-24 * Math.PI) / 180);
  ctx.font = `700 ${Math.round(c.width * 0.14)}px "Gmarket Sans", "Pretendard Variable", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 8;
  ctx.fillText("PROMO.", 0, 0);
  ctx.restore();
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png"));
}
