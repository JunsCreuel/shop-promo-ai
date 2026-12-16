import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Editor } from "./Editor";
import { lastChange, readProject, type Project } from "./project";
import type { SiteWant } from "./studio";
import { forSave, useProject } from "./useProject";
import { WorkInfo } from "./WorkInfo";

/** 저장한 뒤에 go 를 한다. 저장하지 못하면 멈추고 저장 창을 연다 */
export type Guard = (go: () => void) => void;
type WorkspaceProps = {
  first: Project;
  active: boolean;
  connected: boolean | null;
  onName: (name: string) => void;
  onStuck: (stuck: boolean) => void;
  onGuard: (g: Guard | null) => void;
  onSite: (want: SiteWant) => void;
  onRefs: () => void;
  onClose: () => void;
};
/** 저장이 막혀 멈춘 이동. go 가 없으면 편집하던 중이다 */
type Stuck = { go?: () => void; quit?: boolean };

/** 연 홍보 건 하나. 메뉴를 옮겨도 사라지지 않고, 저장하지 못한 채로는 나가지 않는다 */
export function Workspace({ first, active, connected, onName, onStuck, onGuard, onSite, onRefs, onClose }: WorkspaceProps) {
  const [start] = useState(() => readProject(first));
  const work = useProject(start);
  const { project, saved, wrote, flush, flushNow } = work;
  const [view, setView] = useState<"info" | "reels">("info");
  const [ask, setAsk] = useState<string | null>(null);
  const [stuck, setStuck] = useState<Stuck | null>(null);
  /** 사본을 저장한 폴더. 빈 글 = 그것도 못 함 */
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const letGo = useRef(false);

  useEffect(() => onName(project.name), [project.name, onName]);
  useEffect(() => onStuck(stuck !== null), [stuck, onStuck]);
  useEffect(() => () => onStuck(false), [onStuck]);
  // 저장이 처음 막혔을 때 한 번 알린다
  const [told, setTold] = useState(false);
  if (saved === "failed" && !told) {
    setTold(true);
    setStuck((now) => now ?? {});
  }
  if (saved === "saved" && told) setTold(false);

  const guard = useCallback<Guard>((go) => void flush().then((ok) => (ok ? go() : setStuck({ go }))), [flush]);
  useEffect(() => {
    onGuard(guard);
    return () => onGuard(null);
  }, [guard, onGuard]);
  const close = useCallback(() => {
    letGo.current = true;
    window.close();
  }, []);
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (letGo.current || flushNow()) return;
      e.preventDefault();
      setStuck({ go: close, quit: true });
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [flushNow, close]);

  const dismiss = () => {
    setStuck(null);
    setCopied(null);
  };
  const goOn = () => {
    dismiss();
    stuck?.go?.();
  };
  async function retry() {
    setBusy(true);
    const ok = await flush();
    setBusy(false);
    if (ok) goOn();
  }
  async function copyAway() {
    setBusy(true);
    const to = await window.studio.saveCopy(forSave(project)).catch(() => "");
    setBusy(false);
    if (to !== null) setCopied(to);
  }
  const last = stuck && lastChange(wrote, project);

  return (
    <>
      <div hidden={!active} className="h-full">
        {view === "info" ? (
          <WorkInfo
            work={work}
            active={active}
            connected={connected}
            onFix={() => setStuck({})}
            onList={() => guard(onClose)}
            onReels={(id) => {
              setAsk(id ?? null);
              setView("reels");
            }}
            onSite={onSite}
          />
        ) : (
          <Editor work={work} active={active} connected={connected === true} ask={ask} onFix={() => setStuck({})} onRefs={onRefs} onBack={() => setView("info")} />
        )}
      </div>
      <Modal open={stuck !== null} onClose={dismiss} title="마지막 수정을 저장하지 못했어요">
        <div className="space-y-5 pb-1">
          <p className="text-base leading-relaxed text-body">저장 공간과 폴더를 확인한 뒤 다시 시도해 주세요. 지금 편집한 내용은 이 창에 남아 있어요.</p>
          {last && (
            <div className="flex items-center gap-4">
              <span className="h-20 w-20 shrink-0 overflow-hidden rounded-card bg-subtle">{last.thumb && <img src={last.thumb} alt="" className="h-full w-full object-cover" />}</span>
              <p className="min-w-0 space-y-1">
                <span className="block text-base font-bold break-keep">{last.where}</span>
                <span className="block text-sm text-muted">{last.what}</span>
              </p>
            </div>
          )}
          {copied && (
            <p role="status" className="text-sm break-all">
              <span className="font-semibold">사본 저장됨</span> {copied}
            </p>
          )}
          {copied === "" && (
            <p role="alert" className="text-sm text-danger">
              고른 폴더에도 저장하지 못했어요. 다른 폴더를 골라 주세요.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" size="lg" loading={busy} onClick={() => void copyAway()}>
              다른 위치에 사본 저장
            </Button>
            <Button size="lg" loading={busy} onClick={() => void retry()}>
              다시 저장
            </Button>
          </div>
          <div className="flex justify-center gap-2">
            <Button variant="ghost" onClick={dismiss}>
              편집으로 돌아가기
            </Button>
            {/* 사본을 남겼거나 사본조차 남기지 못했을 때만 저장하지 않고 옮길 수 있다 */}
            {stuck?.go && copied !== null && (
              <Button variant="ghost" onClick={goOn}>
                {copied ? (stuck.quit ? "프로그램 닫기" : "사본 남기고 이동") : "저장하지 않고 나가기"}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
