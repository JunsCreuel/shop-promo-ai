import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Editor } from "./Editor";
import { readProject, type Project } from "./project";
import type { SiteWant } from "./studio";
import { forSave, useProject } from "./useProject";
import { WorkInfo } from "./WorkInfo";

type WorkspaceProps = { first: Project; active: boolean; connected: boolean | null; onName: (name: string) => void; onStuck: (stuck: boolean) => void; onSite: (want: SiteWant) => void; onClose: () => void };
type Leaving = "stay" | "list" | "quit";

/** 연 홍보 건 하나. 메뉴를 옮겨도 사라지지 않고, 저장하지 못한 채로는 나가지 않는다 */
export function Workspace({ first, active, connected, onName, onStuck, onSite, onClose }: WorkspaceProps) {
  const [start] = useState(() => readProject(first));
  const work = useProject(start);
  const { project, saved, flush, flushNow } = work;
  const [view, setView] = useState<"info" | "reels">("info");
  const [ask, setAsk] = useState<string | null>(null);
  const [stuck, setStuck] = useState<Leaving | null>(null);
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
    setStuck((now) => now ?? "stay");
  }
  if (saved === "saved" && told) setTold(false);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (letGo.current || flushNow()) return;
      e.preventDefault();
      setStuck("quit");
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [flushNow]);

  const leave = useCallback(
    (to: Leaving) => {
      setStuck(null);
      setCopied(null);
      if (to === "list") onClose();
      if (to === "quit") {
        letGo.current = true;
        window.close();
      }
    },
    [onClose],
  );
  const toList = async () => ((await flush()) ? onClose() : setStuck("list"));
  async function retry() {
    setBusy(true);
    const ok = await flush();
    setBusy(false);
    if (ok && stuck) leave(stuck);
  }
  async function copyAway() {
    setBusy(true);
    const to = await window.studio.saveCopy(forSave(project)).catch(() => "");
    setBusy(false);
    if (to !== null) setCopied(to);
  }

  return (
    <>
      <div hidden={!active} className="h-full">
        {view === "info" ? (
          <WorkInfo
            work={work}
            active={active}
            connected={connected}
            onList={() => void toList()}
            onReels={(id) => {
              setAsk(id ?? null);
              setView("reels");
            }}
            onSite={onSite}
          />
        ) : (
          <Editor work={work} active={active} connected={connected === true} ask={ask} onBack={() => setView("info")} />
        )}
      </div>
      <Modal
        open={stuck !== null}
        onClose={() => setStuck(null)}
        title="마지막 수정을 저장하지 못했어요"
        footer={
          <>
            {copied && stuck !== "stay" ? (
              <Button onClick={() => stuck && leave(stuck)}>{stuck === "quit" ? "프로그램 닫기" : "목록으로 나가기"}</Button>
            ) : (
              <>
                <Button variant="secondary" loading={busy} onClick={() => void copyAway()}>
                  다른 위치에 사본 저장
                </Button>
                <Button loading={busy} onClick={() => void retry()}>
                  다시 저장
                </Button>
              </>
            )}
          </>
        }
      >
        <div className="space-y-3 text-base">
          <p className="font-semibold">{project.name}</p>
          {copied && <p className="text-sm break-all">사본 저장됨: {copied}</p>}
          {copied === "" && (
            <p role="alert" className="text-sm text-danger">
              그 폴더에도 저장하지 못했어요.
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setStuck(null)}>
              편집으로 돌아가기
            </Button>
            {stuck !== "stay" && (
              <Button variant="ghost" size="sm" onClick={() => stuck && leave(stuck)}>
                저장하지 않고 나가기
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
