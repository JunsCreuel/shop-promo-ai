"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { draftImage } from "@/components/admin/draftCanvas";
import type { DraftAspect, DraftInput } from "@/components/admin/fullDraft";
import { pingFunnel } from "@/components/funnel/ping";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { ITEM_LOOKS, LOOK_FAMILY, LOOK_INFO, lookTexts, paletteFor, slotLayout, type Contact, type CustomerLook, type GridCell } from "./fullEngine";
import { saveDesign } from "./designsClient";
import { firstShown, fullDesignPayload } from "./fullSave";
import { CLEAN_SPLIT_ON, editPayload, type SplitResultLike } from "./splitEdit";
import { elapsedLabel } from "./makeSteps";
import type { IndustryId } from "./brief";
import { blobFrom } from "@/lib/blobFrom";

/**
 * 새 홍보물 결과 (2026-11-19 손님 화면 연결): 서로 다른 기법 4장(무료 체험 2장)을 그리고 오는 대로 보여 준다.
 * ③ 2026-11-24 사용자 "디자인 2개 먼저, 2개는 원할 때": 4장짜리는 처음 2칸만 그리고, 나머지 2칸은 "디자인 2개 더 받기"로 같은 쿠폰을 써서 그린다.
 *   쿠폰은 처음 그리는 칸 · 검사에서 떨어진 칸 · "2개 더"에만 쓴다 (다 그린 칸 다시 받기는 크레딧 — "2개 더" 몫을 몰래 쓰지 않게).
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
  /** 사진 먼저로 고른 장면 사진이면 true — 사진 계열 디자인은 배경째 그대로 (2026-11-25) */
  photoScene?: boolean;
  photo: string | null;
  /** 메뉴 이름·가격 (정보 패널·체크·가격 줄이 따로 받음) */
  items?: GridCell[];
  /** 상업 레이아웃 아래 띠의 전화·주소 (2026-11-24) */
  contact?: Contact | null;
  /** 무료 체험 (2026-11-25 부터 서버가 그림에 표시를 박아서 줌 — 긴 변 1600 · PROMO. · QR 배지, lib/auto/freeMark.tsx) */
  watermark: boolean;
  shopName: string;
  /** 내 디자인에 저장된 디자인 (다시 열었을 때) */
  designId?: string | null;
  /** 장마다 "수정"으로 연 편집 디자인 (한 번 연 장은 다시 나누지 않고 그 디자인을 연다, 2026-11-19) */
  edits?: (string | null)[];
  /** ③ 지금까지 보여 준 칸 수 (다시 열었을 때, 없으면 전부) */
  shown?: number;
  /** 쿠폰 기한 (지나면 "2개 더"가 크레딧) */
  ticketUntil?: number;
};

/** wait = 아직 안 그린 칸 ("디자인 2개 더 받기"로 그림, 화면·진행 패널에 안 나옴) */
/** pay = 쿠폰 칸이 없어 다시 만들면 1번 쓰는 칸 (P-008 R3: 서버가 ticketOnly 에 409 를 준 칸) */
type Slot = { look: CustomerLook; status: "loading" | "done" | "error" | "wait"; image?: string; message?: string; pay?: boolean };

const ASPECT_CLASS: Record<DraftAspect, string> = { "1:1": "aspect-square", "4:5": "aspect-[4/5]", "3:4": "aspect-[3/4]", "16:9": "aspect-video", "9:16": "aspect-[9/16]" };

export function FullResults({ job, saved, unlimited = false, onCredits, onSaved, onProgress }: { job: FullJob; saved?: (string | null)[]; /** 관리자 (세지 않음 → 버튼에 "사용"을 붙이지 않음) */ unlimited?: boolean; onCredits?: (credits: number | null) => void; onSaved?: (designId: string) => void; onProgress?: (states: ("loading" | "done" | "error")[]) => void }) {
  // 다시 열었으면 저장된 그림 그대로 (그리지 않음), 새로 만들면 처음 칸만 "제작 중" (③ 4장짜리는 2칸)
  const [firstCount] = useState(() => (saved ? Math.min(job.shown ?? job.looks.length, job.looks.length) : firstShown(job.looks.length)));
  const [slots, setSlotsState] = useState<Slot[]>(() =>
    job.looks.map((look, i): Slot => (i >= firstCount ? { look, status: "wait" } : saved ? (saved[i] ? { look, status: "done", image: saved[i] as string } : { look, status: "error", message: "완성하지 못했어요." }) : { look, status: "loading" })),
  );
  const slotsRef = useRef(slots);
  // 2026-11-25 버그: 상태 함수 안에서 slotsRef 를 바꾸면 React 가 다음 그리기 때 계산해서, 바로 뒤 저장(persist)이 방금 끝난 칸을
  // "그리는 중"으로 읽고 빈 쪽으로 저장했다 (마지막에 끝난 칸이 내 디자인에서 "완성하지 못했어요"). → 바꾸는 즉시 slotsRef 부터.
  const setSlots = (f: (s: Slot[]) => Slot[]) => {
    const next = f(slotsRef.current);
    slotsRef.current = next;
    setSlotsState(next);
  };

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
      const res = await saveDesign(designId.current, fullDesignPayload({ ...job, edits: edits.current, shown: cur.filter((x) => x.status !== "wait").length }, images, thumb));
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
    onProgress?.(slots.filter((x) => x.status !== "wait").map((x) => x.status as "loading" | "done" | "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 상태가 바뀔 때만
  }, [slots]);
  const [chosen, setPicked] = useState<number | null>(null);

  // 수정 (2026-11-19 손님 화면 "수정" 버튼, 사용자 선택 100크레딧): 고른 장을 원본 크기로 나눠 편집기로 연다.
  // 한 번 연 장은 저장된 편집 디자인을 바로 연다 (다시 나누지 않음). 나눈 뒤 저장만 실패하면 다시 눌렀을 때 나눈 것을 다시 쓴다 (크레딧 두 번 안 씀)
  const router = useRouter();
  const edits = useRef<(string | null)[]>(job.edits ? [...job.edits] : []);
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
    setEditing({ i, at: Date.now() });
    setNow(Date.now());
    setEditMsg(null);
    try {
      let split = splitCache.current[i];
      if (!split) {
        const image = await blobToDataUrl(await blobFrom(s.image));
        // 사진 먼저 + 사진 디자인(고른 사진이 그대로 장면) → 물건 층은 글자 없는 그 사진에서 오린다 (2026-11-25 수정 화면 깨끗한 음식 층)
        const photo = CLEAN_SPLIT_ON && job.photoScene && job.photo && LOOK_FAMILY[s.look] === "photo" ? job.photo : undefined;
        const res = await fetch("/api/auto/split", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image, ...(photo ? { photo } : {}) }) });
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
  /** 새 홍보물 쿠폰의 남은 칸 수 (서버 응답 rendersLeft, 모르면 null — P-008 R3) */
  const [left, setLeft] = useState<number | null>(null);

  /**
   * useTicket = 쿠폰으로 (처음 칸 · 떨어진 칸 · "2개 더"). 다 그린 칸 다시 받기는 쿠폰 없이 크레딧.
   * P-008 R3 (2026-11-25): 쿠폰으로 보내는 그리기는 ticketOnly — 쿠폰 칸이 없으면 서버가 빼지 않고 409 → 그 칸에 "1번 사용"을 붙여
   * 사장님이 다시 누를 때만 쓴다 (예전엔 표시 없이 150 이 빠졌다). pay = 사장님이 "1번 사용"을 보고 누른 것
   */
  async function draw(i: number, look: CustomerLook, first = false, useTicket = true, pay = false) {
    if (!first) setSlots((s) => s.map((x, j) => (j === i ? { look, status: "loading" } : x)));
    try {
      const layout = slotLayout(i);
      const image = drafts.current[i] ?? (drafts.current[i] = await draftImage(job.draft, job.aspect, paletteFor(job.industry, i), layout));
      const variant = i + 4 * (tries.current[i] ?? 0);
      tries.current[i] = (tries.current[i] ?? 0) + 1;
      const ticketOnly = useTicket && !pay && !unlimited;
      const body = JSON.stringify({ ticket: useTicket ? (job.ticket ?? undefined) : undefined, ...(ticketOnly ? { ticketOnly: true } : {}), image, industryId: job.industry || undefined, variant, texts: lookTexts(look, job.draft, job.items ?? [], job.contact), items: ITEM_LOOKS.has(look) ? (job.items ?? []) : [], look, aspect: job.aspect, layout, subject: job.subject, industry: job.industryEn, price: job.draft.price, was: job.draft.was, bigWord: job.bigWord, noMood: job.noMood, situation: job.situation ?? "", once: job.once ?? [], ...(job.photo ? { photo: job.photo, ...(job.photoScene ? { photoScene: true } : {}) } : {}) });
      const send = () => fetch("/api/auto/full", { method: "POST", headers: { "content-type": "application/json" }, body });
      let res = await send();
      let data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string; credits?: number | null; rendersLeft?: number | null } | null;
      // 2026-11-19 실제 사이트: 동시에 보낸 4장 중 1장이 우리 앱에 닿기 전 앞단(App Hosting → Cloud Run)에서 401(HTML)로 막힘.
      // 앱이 처리하지 않은 요청이라(크레딧·쿠폰 안 씀) 한 번 더 보낸다. 앱이 보낸 401 은 JSON 이라 다시 보내지 않음.
      if (!data && (res.status === 401 || res.status === 403 || res.status === 502 || res.status === 503)) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await send();
        data = (await res.json().catch(() => null)) as typeof data;
      }
      if (live.current !== job.id) return;
      if (data && "credits" in data) onCredits?.(data.credits ?? null);
      if (typeof data?.rendersLeft === "number") setLeft(data.rendersLeft);
      // 쿠폰 칸이 없음 (ticketOnly → 409): 빼지 않았다. 이 칸은 "다시 만들기 · 1번 사용"으로
      if (res.status === 409 && ticketOnly) {
        setLeft(0);
        setSlots((s) => s.map((x, j) => (j === i ? { look, status: "error", message: "무료로 다시 만들 수 있는 횟수를 다 썼어요.", pay: true } : x)));
        return;
      }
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
    job.looks.forEach((look, i) => i < firstCount && void draw(i, look, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만
  }, []);

  // "디자인 2개 더 받기": 남은 칸을 같은 쿠폰으로 (쿠폰 기한이 지났으면 칸마다 다시 받기 크레딧)
  const waiting = slots.filter((x) => x.status === "wait").length;
  const ticketLive = Boolean(job.ticket) && (job.ticketUntil ?? Infinity) > now;
  // 쿠폰 칸이 없다고 알고 있으면(기한 지남 · 남은 칸 0) 누르기 전에 "N번 사용"을 보이고, 누르면 그대로 쓴다 (P-008 R3)
  const noFree = !ticketLive || left === 0;
  function more() {
    live.current = job.id;
    slotsRef.current.forEach((x, i) => x.status === "wait" && void draw(i, x.look, false, true, noFree));
  }
  const drawn = slots.filter((x) => x.status !== "wait");
  const allFailed = drawn.length > 0 && drawn.every((x) => x.status === "error");
  const busy = drawn.some((x) => x.status === "loading");
  // 2026-11-25 컨설팅: 완성된 시안이 한 장뿐이면 처음부터 골라진 상태로 (한 번 더 눌러야 다운로드가 나오던 것). 손님이 고른 게 아니라 퍼널 "고름"은 세지 않음
  const done = slots.flatMap((x, i) => (x.status === "done" ? [i] : []));
  // 2026-11-25 P-001 #19: 둘 다 완성돼도 처음 화면엔 다운로드가 없어 "골라서 다운로드"인 줄 몰랐다 → 다 그려지면 첫 완성 칸을 골라 둔다 (다른 칸을 누르면 바뀜)
  const picked = chosen ?? (!busy && done.length > 0 ? done[0] : null);
  // 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, P-003 7장 대안 A): 버튼에 "· N번 사용", 관리자는 붙이지 않음.
  // 무료 체험은 체험 한 건 뒤 남는 몫이 없어 누르기 전에 잠금 (P-003 5장 4)
  const trial = job.watermark && !unlimited;
  const tail = (what: string) => (unlimited ? "" : ` · ${what} 사용`);
  const failedPay = drawn.filter((x) => x.status === "error" && (x.pay || noFree)).length;
  function retryFailed() {
    live.current = job.id;
    slotsRef.current.forEach((x, i) => x.status === "error" && void draw(i, x.look, false, true, Boolean(x.pay) || noFree));
  }

  function pick(i: number) {
    setPicked(i);
    pingFunnel("pick");
  }

  async function download(i: number) {
    const s = slots[i];
    if (!s?.image) return;
    // 무료 체험 그림은 서버가 이미 표시를 박았다 (화면에서 다시 얹지 않음)
    const blob = await blobFrom(s.image);
    const name = `${job.shopName || "promo"}-${LOOK_INFO[s.look].name}${job.watermark ? "-preview" : ""}.jpg`.replace(/\s+/g, "-");
    await save([{ blob, name }]);
  }

  const sel = picked !== null ? slots[picked] : null;
  return (
    <div className="space-y-6">
      {/* 결과물을 종이처럼 (첫 화면 PrintObject 와 같은 그림자, 2026-11-19 작업 화면 단조롭다는 지적) */}
      <ul className="grid grid-cols-2 gap-4 rounded-panel bg-subtle p-4 sm:gap-6 sm:p-6">
        {slots.map((s, i) =>
          s.status === "wait" ? null : (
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
            {/* 이름 한 줄 + 버튼 한 줄 (2026-11-25 P-001 #18: 휴대폰 2칸에서 한 줄에 같이 두어 "풀/사/진"처럼 한 글자씩 끊겼음) */}
            <div className="mt-2">
              <p className="truncate text-sm font-semibold text-ink">{LOOK_INFO[s.look].name}</p>
              {s.status !== "loading" &&
                (trial && (s.status !== "error" || s.pay || noFree) ? (
                  <span className="mt-0.5 block text-sm text-muted">{s.status === "error" ? "다시 만들기" : "이 시안 다시 만들기"} · 유료 전용</span>
                ) : (
                  <button type="button" onClick={() => void draw(i, s.look, false, s.status === "error", s.status === "error" && (Boolean(s.pay) || noFree))} className="press -ml-1 mt-0.5 inline-flex min-h-9 items-center break-keep rounded-btn px-1 text-left text-sm text-muted hover:bg-subtle hover:text-ink">
                    {/* 검사를 못 통과한 칸은 서버가 쿠폰을 돌려줘 무료, 다 그린 칸은 한 장 다시 그리기. 쿠폰 칸이 없으면 "1번 사용" (P-008 R3) */}
                    {/* 2026-11-25 컨설팅 → 사용자: 버튼 이름을 하는 일대로 ("이 시안 다시 만들기" · "다른 시안 2개 만들기" · "글자·위치 수정하기") */}
                    {s.status === "error" ? `다시 만들기${s.pay || noFree ? tail("1번") : ""}` : `이 시안 다시 만들기${tail("1번")}`}
                  </button>
                ))}
            </div>
          </li>
          ),
        )}
      </ul>
      {/* 2026-11-25 닭볶음탕: 그린 칸이 모두 실패했으면 유료 "2개 더" 대신 떨어진 칸을 쿠폰으로 한 번에 다시 */}
      {allFailed ? (
        trial && failedPay > 0 ? (
          <p className="text-center text-sm text-muted">같은 내용으로 다시 만들기 · 유료 전용</p>
        ) : (
          <button type="button" onClick={retryFailed} className="press h-12 w-full rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800">
            {`같은 내용으로 다시 만들기${failedPay ? tail(`${failedPay}번`) : ""}`}
          </button>
        )
      ) : waiting > 0 && !busy && (
        <button type="button" onClick={more} className="press h-12 w-full rounded-btn border border-line bg-white text-base font-semibold text-ink hover:bg-subtle">
          {`다른 시안 ${waiting}개 만들기${noFree ? tail(`다시 만들기 ${waiting}번`) : ""}`}
        </button>
      )}

      {sel?.image && picked !== null && (
        <section className="space-y-4 border-t border-line-soft pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold">{LOOK_INFO[sel.look].name}</h3>
            <div className="flex flex-wrap items-center gap-2">
              {retry}
              <button
                type="button"
                onClick={() => void openEdit(picked)}
                disabled={editing !== null || (trial && !edits.current[picked])}
                className="press inline-flex h-11 items-center gap-2 rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:text-muted"
              >
                {editing?.i === picked ? (
                  <>
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-ink" aria-hidden />
                    {`수정 화면 준비 중 · ${elapsedLabel(now - editing.at)}`}
                  </>
                ) : edits.current[picked] ? (
                  "글자·위치 수정하기"
                ) : trial ? (
                  "글자·위치 수정하기 · 유료 전용"
                ) : (
                  `글자·위치 수정하기${tail("수정 1번")}`
                )}
              </button>
              <button type="button" onClick={() => void download(picked)} className="press inline-flex h-11 items-center rounded-btn bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800">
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
          </div>
        </section>
      )}
    </div>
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
