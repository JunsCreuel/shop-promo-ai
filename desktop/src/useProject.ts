import { useCallback, useEffect, useRef, useState } from "react";
import { openMedia } from "@/components/reels/clips";
import type { ReelMedia } from "@/components/reels/drawReel";
import { shapeOf } from "@/lib/reels/habit";
import { isVideo, mediaUrl, type Project } from "./project";

type Past = { before: Project[]; now: Project; after: Project[]; key: string; at: number };
const KEEP = 100;

/** 목록 그림과 견줄 모양(첫 컷 · 차례 · 마무리)을 같이 적는다 */
const forSave = (p: Project): Project => ({ ...p, cover: coverOf(p), shape: p.edit && shapeOf(p.name, p.edit, (id) => p.sources.find((s) => s.id === id)?.role) });
const coverOf = (p: Project) => p.sources.find((s) => s.id === (p.edit?.cuts[0]?.source ?? p.sources[0]?.id))?.thumb ?? "";

/** 작업 하나: 고치기 · 되돌리기 · 저절로 저장 */
export function useProject(first: Project) {
  const [past, setPast] = useState<Past>({ before: [], now: first, after: [], key: "", at: 0 });
  const [saved, setSaved] = useState<"saved" | "saving" | "failed">("saved");
  const project = past.now;

  /** key 가 같은 고침이 잇달아 오면(글자 치기 · 끌기) 되돌리기 한 번으로 묶는다 */
  const change = useCallback((next: Partial<Project> | ((p: Project) => Project), key = "") => {
    const at = performance.now();
    setPast((h) => {
      const now = typeof next === "function" ? next(h.now) : { ...h.now, ...next };
      if (now === h.now) return h;
      const same = key !== "" && key === h.key && at - h.at < 1500;
      return { before: same ? h.before : [...h.before.slice(-KEEP), h.now], now, after: [], key, at };
    });
  }, []);
  const undo = useCallback(() => setPast((h) => (h.before.length ? { before: h.before.slice(0, -1), now: h.before[h.before.length - 1], after: [h.now, ...h.after], key: "", at: 0 } : h)), []);
  const redo = useCallback(() => setPast((h) => (h.after.length ? { before: [...h.before, h.now], now: h.after[0], after: h.after.slice(1), key: "", at: 0 } : h)), []);

  const written = useRef(first);
  const latest = useRef(first);
  useEffect(() => {
    latest.current = project;
    if (written.current === project) return;
    const timer = setTimeout(() => {
      setSaved("saving");
      window.studio.save(forSave(project)).then(
        () => {
          written.current = project;
          if (latest.current === project) setSaved("saved");
        },
        () => setSaved("failed"),
      );
    }, 500);
    return () => clearTimeout(timer);
  }, [project]);
  // 창을 닫거나 목록으로 나갈 때 아직 안 쓴 것을 바로 쓴다
  useEffect(() => {
    const flush = () => {
      const p = latest.current;
      if (written.current === p) return;
      written.current = p;
      window.studio.saveNow(forSave(p));
    };
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      flush();
    };
  }, []);

  return { project, change, undo, redo, canUndo: past.before.length > 0, canRedo: past.after.length > 0, saved };
}

/** 원본을 열어 둔다 (파일마다 한 번). 나란히 보는 화면은 저마다 따로 연다 — 영상 하나를 둘이 같이 옮기지 않게 */
export function useOpened(project: Pick<Project, "id" | "sources">) {
  const [opened, setOpened] = useState<ReadonlyMap<string, ReelMedia>>(new Map());
  const [lost, setLost] = useState<readonly string[]>([]);
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const s of project.sources) {
      if (asked.current.has(s.id)) continue;
      asked.current.add(s.id);
      openMedia(mediaUrl(project.id, s.id), isVideo(s.id)).then(
        ([media]) => setOpened((all) => new Map(all).set(s.id, media)),
        () => setLost((all) => [...all, s.name]),
      );
    }
  }, [project.id, project.sources]);
  return { opened, lost };
}
