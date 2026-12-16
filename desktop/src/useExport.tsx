import { useEffect, useRef, useState } from "react";
import type { ReelMedia } from "@/components/reels/drawReel";
import { encodeReel } from "@/components/reels/encodeReel";
import { Modal } from "@/components/ui/Modal";
import type { EditPlan } from "@/lib/reels/edit";
import { Go, Plain } from "./controls";
import { soundsOf, type Project, type Version } from "./project";
import type { Work } from "./useProject";

type Made = { data: Uint8Array; name: string; draft: boolean; version?: Version };
type Job = { ratio: number } | { file: string; draft: boolean } | { error: string; made?: Made };

/** 이 컴퓨터에 MP4 로 저장. 파일이 실제로 저장된 시안만 차수로 남긴다 */
export function useExport(project: Project, media: ReadonlyMap<string, ReelMedia>, stamp: Work["stamp"]) {
  const [job, setJob] = useState<Job | null>(null);
  const stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);

  async function save(made: Made) {
    const { version, draft } = made;
    try {
      const file = await window.studio.exportVideo(made.name, made.data);
      setJob(file ? { file, draft } : null);
      if (file && version) stamp((p) => (p.versions.some((v) => v.n === version.n) ? p : { ...p, versions: [...p.versions, version] }));
    } catch {
      setJob({ error: "영상 파일을 저장하지 못했어요. 저장할 폴더를 다시 골라 주세요.", made });
    }
  }
  async function make(plan: EditPlan, draft: boolean, name: string, version?: Version) {
    stop.current = false;
    setJob({ ratio: 0 });
    try {
      const toneOf = (one: string) => project.sources.find((s) => s.id === one)?.tone ?? "#111111";
      const blob = await encodeReel({ edit: plan, media, accent: project.accent, toneOf, scale: draft ? 0.5 : 1, sounds: soundsOf(project, plan), onProgress: (ratio) => setJob({ ratio }), stopped: () => stop.current });
      if (blob) await save({ data: new Uint8Array(await blob.arrayBuffer()), name, draft, version });
      else setJob(null);
    } catch (e) {
      console.warn("[reels]", e);
      const message = e instanceof Error ? e.message : "";
      setJob({ error: /[가-힣]/.test(message) ? message : "영상을 만들지 못했어요. 다시 눌러 주세요." });
    }
  }

  const ratio = job && "ratio" in job ? job.ratio : null;
  const saved = job && "file" in job ? job : null;
  const failed = job && "error" in job ? job : null;
  const close = () => (ratio === null ? setJob(null) : void (stop.current = true));
  const dialog = (
    <Modal
      open={job !== null}
      onClose={close}
      title={saved ? (saved.draft ? "검토용 MP4 저장됨" : "영상 저장됨") : failed ? "영상 저장 실패" : "영상 저장 중"}
      footer={
        <>
          <Plain className="h-11!" onClick={close}>
            {ratio === null ? "닫기" : "저장 취소"}
          </Plain>
          {saved && <Go onClick={() => void window.studio.showFile(saved.file)}>폴더 열기</Go>}
          {failed?.made && <Go onClick={() => failed.made && void save(failed.made)}>다시 저장</Go>}
        </>
      }
    >
      {ratio !== null && (
        <div className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-line-soft">
            <div className="h-full bg-brand-500" style={{ width: `${ratio * 100}%` }} />
          </div>
          <p className="text-sm text-muted tabular-nums">{Math.round(ratio * 100)}%</p>
        </div>
      )}
      {saved && (
        <p className="text-sm break-all text-body">
          <b className="mr-2 text-ink">저장 위치</b>
          {saved.file}
        </p>
      )}
      {failed && <p className="text-base text-danger">{failed.error}</p>}
    </Modal>
  );
  return { make, dialog, busy: ratio !== null, open: job !== null };
}
