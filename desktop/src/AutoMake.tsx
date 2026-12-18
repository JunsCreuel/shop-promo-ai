import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { canCaption } from "@/lib/reels/autoMake";
import { LENGTHS } from "@/lib/reels/length";
import { GOALS, type Brief } from "@/lib/reels/brief";
import { cn } from "@/lib/utils/cn";
import { Go, Plain } from "./controls";
import { Fact, type OnBrief } from "./Facts";
import type { Planner } from "./usePlanner";

type Props = {
  open: boolean;
  brief: Brief;
  /** 이번 홍보에 쓰는 자료 수 */
  using: number;
  /** 먼저 보일 장면 (강조할 부분) */
  focus: string;
  /** 목표 길이 (초). 없으면 추천 */
  seconds: number | undefined;
  onFocus: (focus: string) => void;
  onSeconds: (seconds: number | undefined) => void;
  connected: boolean;
  planner: Planner;
  onBrief: OnBrief;
  /** 자동으로 만든 뒤 편집 화면으로 */
  onDone: () => void;
  /** 자동 없이 자료 차례대로 편집 */
  onManual: () => void;
  onClose: () => void;
};

/** 릴스 자동 제작: 홍보 정보 확인 → 분석하지 않은 자료만 분석 → 편집안 두 개 중 추천안을 편집에 놓는다 */
export function AutoMake({ open, brief, using, focus, seconds, connected, planner, onBrief, onFocus, onSeconds, onDone, onManual, onClose }: Props) {
  const [error, setError] = useState("");
  const { running, unseen } = planner;
  const look = connected && unseen > 0;
  const goal = GOALS[brief.goal];
  const fields: (keyof Brief)[] = ["shop", "product", "price", "until", ...(goal.word ? (["contact"] as const) : []), ...(brief.goal === "visit" ? (["address"] as const) : [])];
  const ready = using > 0 && canCaption(brief);
  const run = async () => {
    setError("");
    const r = await planner.autoMake(look);
    if (r.ok) onDone();
    else setError(r.error);
  };
  const steps = [
    { id: "look", label: unseen ? `자료 분석 · ${unseen}개` : "자료 분석", state: !look ? "건너뜀" : running?.step === "look" ? "진행 중" : running ? "완료" : "" },
    { id: "plan", label: "장면 · 자막 구성", state: running?.step === "plan" ? "진행 중" : "" },
  ];
  return (
    <Modal
      open={open}
      onClose={() => !running && onClose()}
      title="릴스 자동 제작"
      className="sm:max-w-2xl"
      footer={
        <>
          <Plain className="h-11!" disabled={Boolean(running)} onClick={onManual}>
            직접 편집
          </Plain>
          <Go busy={Boolean(running)} disabled={!ready} title={ready ? undefined : using ? "상품명 또는 가격 필요" : "자료 필요"} onClick={() => void run()}>
            자동으로 만들기
          </Go>
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span>
            자료 <b className="tabular-nums">{using}개</b>
          </span>
          <span className="text-muted">·</span>
          <span>{unseen ? <>분석할 자료 <b className="tabular-nums">{unseen}개</b></> : "분석 완료"}</span>
          {!connected && unseen > 0 && (
            <>
              <span className="text-muted">· 로그인 전: 분석 없이 구성</span>
              <Plain className="h-8! px-2" onClick={() => void window.studio.login()}>
                로그인
              </Plain>
            </>
          )}
        </div>
        {running ? (
          <ol aria-label="진행 단계" className="space-y-3">
            {steps.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-btn bg-subtle px-4 py-3 text-base">
                <span className="font-semibold">{s.label}</span>
                <span className={cn("text-sm", s.state === "진행 중" ? "font-semibold text-ink" : "text-muted")}>{s.state}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Fact name="industry" brief={brief} onBrief={onBrief} />
            <Fact name="goal" brief={brief} onBrief={onBrief} />
            {fields.map((name) => (
              <div key={name} className={name === "price" ? "col-span-2" : undefined}>
                <Fact name={name} brief={brief} onBrief={onBrief} />
              </div>
            ))}
            <Fact name="show" brief={brief} onBrief={onBrief} />
            <div className="col-span-2">
              <span id="auto-length" className="mb-2 block text-sm font-semibold">
                영상 길이
              </span>
              <div role="group" aria-labelledby="auto-length" className="flex flex-wrap gap-2">
                {[undefined, ...LENGTHS].map((n) => (
                  <button key={n ?? 0} type="button" aria-pressed={seconds === n} onClick={() => onSeconds(n)} className={cn("h-10 rounded-btn border px-3 text-sm font-semibold", seconds === n ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white text-body hover:bg-subtle")}>
                    {n ? `${n}초` : "추천"}
                  </button>
                ))}
              </div>
            </div>
            <div className="col-span-2">
              <label htmlFor="auto-focus" className="mb-2 block text-sm font-semibold">
                먼저 보일 장면 (선택)
              </label>
              <Input id="auto-focus" value={focus} maxLength={80} placeholder="예) 반으로 가르는 순간" onChange={(e) => onFocus(e.target.value)} />
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
