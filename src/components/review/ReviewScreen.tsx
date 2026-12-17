"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { Textarea } from "@/components/ui/Textarea";
import { ASK_MAX, sceneAt, type ReviewAnswer, type ReviewState, type ReviewView } from "@/lib/reviews/review";
import { cn } from "@/lib/utils/cn";
import { Player, clock } from "./Player";
import { Sheet } from "./Sheet";

const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
/** 보내지 못한 글은 이 창을 닫을 때까지 남는다 */
const draftKey = (token: string) => `promo:review:${token}`;
const keep = (token: string, text: string) => {
  try {
    if (text) sessionStorage.setItem(draftKey(token), text);
    else sessionStorage.removeItem(draftKey(token));
  } catch {
    // 보관함이 막힌 브라우저에서는 화면에만 남는다
  }
};
const kept = (token: string) => {
  try {
    return sessionStorage.getItem(draftKey(token)) ?? "";
  } catch {
    return "";
  }
};

type Open = "facts" | "changed" | "asks" | "ask" | "ok" | null;

/** 사장님이 휴대폰에서 시안을 보고 확정하거나 수정을 요청하는 화면 */
export function ReviewScreen({ view }: { view: ReviewView }) {
  const { token, n, shop, title, seconds, facts, changed, poster, cuts, latest } = view;
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<ReviewState>({ okAt: view.okAt, asks: view.asks });
  const [time, setTime] = useState(0);
  const [open, setOpen] = useState<Open>(null);
  const [whole, setWhole] = useState(false);
  const [scenes, setScenes] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onTime = useCallback((t: number) => setTime(t), []);
  const seek = (t: number) => {
    if (video.current) video.current.currentTime = t;
    setTime(t);
  };
  const scene = sceneAt(cuts, time);

  const show = (next: Open) => {
    setError("");
    setOpen(next);
  };
  const write = (next: string) => {
    setText(next);
    keep(token, next);
  };
  const startAsk = () => {
    video.current?.pause();
    if (!text) setText(kept(token));
    setScenes(false);
    show("ask");
  };
  const pickScene = (i: number) => {
    seek(Math.min(seconds, cuts[i].start + 0.1));
    setScenes(false);
  };

  const sending = useRef(false);
  /** 보낼 글이 같으면 번호도 같다 (다시 눌러도 한 번만 남게) */
  const ask = useRef({ key: "", id: "" });
  async function send(body: ReviewAnswer): Promise<boolean> {
    if (sending.current) return false;
    sending.current = true;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/review/${token}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as (ReviewState & { ok: boolean; message?: string }) | null;
    sending.current = false;
    setBusy(false);
    if (res?.ok && data?.ok) {
      setState({ okAt: data.okAt, asks: data.asks });
      setOpen(null);
      return true;
    }
    // 그사이 새 시안이 나왔으면 화면도 그에 맞춘다
    if (res?.status === 409) router.refresh();
    setError(data?.message ?? (body.do === "ask" ? "요청을 보내지 못했어요. 작성한 내용은 남아 있어요." : "확정하지 못했어요. 다시 눌러 주세요."));
    return false;
  }
  async function sendAsk() {
    const at = whole ? null : Math.round(time * 10) / 10;
    const key = JSON.stringify([at, text.trim()]);
    if (ask.current.key !== key) ask.current = { key, id: crypto.randomUUID() };
    if (await send({ do: "ask", id: ask.current.id, at, text: text.trim() })) write("");
  }

  const fact = (label: string) => facts.find((f) => f.label === label)?.value;
  const short = [fact("가격"), facts.find((f) => /마감|기간/.test(f.label))?.value].filter(Boolean).join(" · ") || facts[0]?.value;
  const alert = error && (
    <p role="alert" className="py-2 text-sm text-danger">
      {error}
    </p>
  );
  const toLatest = latest && (
    // 새 시안은 영상과 상태를 모두 새로 받는다
    <a href={`/review/${latest.token}`} onClick={() => text && keep(latest.token, text)} className={buttonClasses({ size: "lg", block: true })}>
      최신 시안 보기 ({latest.n}차)
    </a>
  );
  const factList = (
    <dl className="divide-y divide-line-soft">
      {facts.map((f) => (
        <div key={f.label} className="flex gap-4 py-3 text-base">
          <dt className="w-20 shrink-0 text-muted">{f.label}</dt>
          <dd className="min-w-0 flex-1 break-words">{f.value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-120 flex-col bg-canvas">
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-line-soft px-4">
        <Logo className="text-base" />
        <span className="truncate text-sm text-body">{shop}</span>
      </header>
      <div className="flex flex-1 flex-col px-4">
        <div className="flex items-start justify-between gap-3 py-3">
          <h1 className="min-w-0 line-clamp-2 break-keep font-display text-lg font-bold leading-snug tracking-tight">{title}</h1>
          <span className="shrink-0 rounded-btn bg-subtle px-2 py-1 text-sm font-semibold text-body">{n}차 시안</span>
        </div>
        {latest && (
          <p role="status" className="mb-3 rounded-btn bg-subtle px-4 py-3 text-base">
            지난 시안 · {latest.n}차 시안 나옴
          </p>
        )}
        {changed.length > 0 && (
          <Row label={`달라진 점 ${changed.length}곳`} onClick={() => show("changed")}>
            {changed[0]}
          </Row>
        )}
        <Player video={video} src={`/api/review/${token}/video`} poster={poster} seconds={seconds} time={time} onTime={onTime} onSeek={seek} />
        {facts.length > 0 && (
          <Row icon="calendar" label="" onClick={() => show("facts")}>
            {short}
          </Row>
        )}
        <div role="status">
          {state.asks.length > 0 && <Row label={`보낸 수정 요청 ${state.asks.length}건`} onClick={() => show("asks")} />}
          {state.okAt && (
            <p className="flex min-h-12 items-center gap-2 text-base font-semibold">
              <Icon name="check" className="h-5 w-5 text-brand-700" />
              {n}차 시안 확정 · {when(state.okAt)}
            </p>
          )}
        </div>
      </div>
      <div className="sticky bottom-0 flex gap-2 border-t border-line-soft bg-canvas px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        {toLatest ?? (
          <>
            <Button variant="secondary" size="lg" className="flex-1" onClick={startAsk}>
              <Icon name="message" className="h-5 w-5" />
              수정 요청
            </Button>
            {!state.okAt && (
              <Button size="lg" className="flex-1" onClick={() => show("ok")}>
                <Icon name="check" className="h-5 w-5" />이 시안 확정
              </Button>
            )}
          </>
        )}
      </div>

      <Sheet open={open === "facts"} title="확인할 조건" onClose={() => setOpen(null)}>
        {factList}
      </Sheet>
      <Sheet open={open === "changed"} title={`달라진 점 ${changed.length}곳`} onClose={() => setOpen(null)}>
        <ul className="divide-y divide-line-soft">
          {changed.map((c, i) => (
            <li key={i} className="py-3 text-base break-keep">
              {c}
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet open={open === "asks"} title={`${n}차 시안에 보낸 요청`} onClose={() => setOpen(null)}>
        <ul className="divide-y divide-line-soft">
          {state.asks.map((a) => (
            <li key={a.id} className="flex gap-3 py-3">
              <Thumb src={cuts.find((c) => c.id === a.cut)?.thumb ?? cuts[0].thumb} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted tabular-nums">
                  {a.at === null ? "영상 전체" : clock(a.at)} · {when(a.sentAt)}
                </p>
                <p className="text-base break-words whitespace-pre-wrap">{a.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet open={open === "ok"} title={`${n}차 시안을 확정할까요?`} onClose={() => setOpen(null)}>
        {factList}
        {alert}
        <div className="mt-2 flex gap-2">
          {toLatest ?? (
            <>
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => setOpen(null)}>
                취소
              </Button>
              <Button size="lg" className="flex-1" loading={busy} onClick={() => void send({ do: "ok" })}>
                {n}차 시안 확정
              </Button>
            </>
          )}
        </div>
      </Sheet>
      <Sheet open={open === "ask"} title="수정 요청" onClose={() => setOpen(null)}>
        <div role="tablist" aria-label="요청 자리" className="flex border-b border-line-soft">
          {[false, true].map((w) => (
            <button key={String(w)} type="button" role="tab" aria-selected={whole === w} onClick={() => setWhole(w)} className={cn("press -mb-px h-11 border-b-2 px-4 text-base", whole === w ? "border-brand-500 font-semibold" : "border-transparent text-muted")}>
              {w ? "영상 전체" : "이 장면"}
            </button>
          ))}
        </div>
        {!whole && (
          <div className="flex items-center gap-3 pt-3">
            <Thumb src={cuts[scene].thumb} />
            <p className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-brand-700 tabular-nums">{clock(time)}</span>
              <span className="block truncate text-base font-semibold">{cuts[scene].name}</span>
            </p>
            {cuts.length > 1 && (
              <button type="button" aria-expanded={scenes} onClick={() => setScenes(!scenes)} className="press flex h-11 shrink-0 items-center gap-1 text-sm font-semibold">
                장면 변경
                <Icon name="chevronRight" className={cn("h-4 w-4", scenes && "rotate-90")} />
              </button>
            )}
          </div>
        )}
        {!whole && scenes && (
          <ul aria-label="장면" className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-3 pb-1">
            {cuts.map((c, i) => (
              <li key={c.id} className="shrink-0">
                <button type="button" aria-pressed={i === scene} onClick={() => pickScene(i)} className="press w-16 text-center">
                  <Thumb src={c.thumb} className={cn("h-24 w-16", i === scene && "ring-2 ring-brand-500")} />
                  <span className="mt-1 block text-xs tabular-nums">{clock(c.start)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Textarea aria-label="수정할 내용" placeholder="수정할 내용" rows={3} maxLength={ASK_MAX} value={text} onChange={(e) => write(e.target.value)} className="mt-3 resize-none" />
        {state.okAt && !latest && <p className="pt-2 text-sm text-body">보내면 {n}차 시안 확정 취소</p>}
        {alert}
        <div className="mt-3">
          {toLatest ?? (
            <Button size="lg" block loading={busy} disabled={!text.trim()} onClick={() => void sendAsk()}>
              {error ? "다시 보내기" : "담당자에게 보내기"}
            </Button>
          )}
        </div>
      </Sheet>
    </main>
  );
}

function Row({ icon, label, onClick, children }: { icon?: IconName; label: string; onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-12 w-full shrink-0 items-center gap-2 border-b border-line-soft py-2 text-left text-base">
      {icon && <Icon name={icon} className="h-5 w-5 shrink-0" />}
      {label && <b className="shrink-0 font-semibold">{label}</b>}
      <span className="min-w-0 flex-1 truncate text-body">{children}</span>
      <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-muted" />
    </button>
  );
}

/** 장면의 작은 그림 */
function Thumb({ src, className = "h-16 w-16" }: { src: string; className?: string }) {
  return (
    <span className={cn("block shrink-0 overflow-hidden rounded-print bg-ink", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" className="h-full w-full object-cover" />}
    </span>
  );
}
