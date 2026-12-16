import { useCallback, useEffect, useRef, useState } from "react";
import { openMedia } from "@/components/reels/clips";
import { readShots } from "@/components/reels/survey";
import type { ReelMedia } from "@/components/reels/drawReel";
import { shapeOf } from "@/lib/reels/habit";
import { isVideo, mediaUrl, untouched, type Project } from "./project";

type Past = { before: Project[]; now: Project; after: Project[]; key: string; at: number };
const KEEP = 100;
/** 저장할 때마다 커지는 수정 번호. 본체는 더 새 번호를 쓴 뒤에 온 예전 것을 버린다 */
let rev = Date.now();
export const nextRev = () => ++rev;
export type Saved = "saved" | "saving" | "failed";

/** 목록 그림과 견줄 모양(첫 컷 · 차례 · 마무리)을 같이 적는다 */
export const forSave = (p: Project): Project => ({ ...p, cover: coverOf(p), shape: p.edit && shapeOf(p.name, p.edit, (id) => p.sources.find((s) => s.id === id)?.role) });
const coverOf = (p: Project) => p.sources.find((s) => s.id === (p.edit?.cuts[0]?.source ?? p.sources[0]?.id))?.thumb ?? "";

/** 작업 하나: 고치기 · 실행 취소 · 저절로 저장. 실제로 쓴 뒤에만 "저장됨"이 된다 */
export function useProject(first: Project) {
  const [past, setPast] = useState<Past>({ before: [], now: first, after: [], key: "", at: 0 });
  const [saved, setSaved] = useState<Saved>("saved");
  const [wrote, setWrote] = useState(first);
  const project = past.now;

  /** key 가 같은 고침이 잇달아 오면(글자 치기 · 끌기) 실행 취소 한 번으로 묶는다 */
  const change = useCallback((next: Partial<Project> | ((p: Project) => Project), key = "") => {
    const at = performance.now();
    setPast((h) => {
      const now = typeof next === "function" ? next(h.now) : { ...h.now, ...next };
      if (now === h.now) return h;
      const same = key !== "" && key === h.key && at - h.at < 1500;
      return { before: same ? h.before : [...h.before.slice(-KEEP), h.now], now, after: [], key, at };
    });
  }, []);
  /** 실행 취소로 되돌아가지 않는 기록 (시안 차수 · 수정 요청) */
  const stamp = useCallback((fn: (p: Project) => Project) => setPast((h) => ({ ...h, before: h.before.map(fn), now: fn(h.now), after: h.after.map(fn) })), []);
  const undo = useCallback(() => setPast((h) => (h.before.length ? { before: h.before.slice(0, -1), now: h.before[h.before.length - 1], after: [h.now, ...h.after], key: "", at: 0 } : h)), []);
  const redo = useCallback(() => setPast((h) => (h.after.length ? { before: [...h.before, h.now], now: h.after[0], after: h.after.slice(1), key: "", at: 0 } : h)), []);

  const written = useRef(first);
  const latest = useRef(first);
  const writing = useRef<Promise<boolean>>(Promise.resolve(true));
  /** 파일이 이미 있는지. 없는 작업은 무엇을 넣은 뒤에 처음 쓴다 */
  const kept = useRef("updatedAt" in first);
  const skip = (p: Project) => !kept.current && untouched(p);
  /** 안 쓴 것을 모두 쓰고 나서 답한다 (못 쓰면 false, 고친 내용은 그대로 남는다) */
  const flush = useCallback(async (): Promise<boolean> => {
    for (;;) {
      await writing.current;
      const p = latest.current;
      if (written.current === p || skip(p)) {
        setSaved("saved");
        return true;
      }
      setSaved("saving");
      writing.current = window.studio.save(forSave(p), nextRev()).then(
        () => {
          written.current = p;
          kept.current = true;
          setWrote(p);
          return true;
        },
        () => false,
      );
      if (!(await writing.current)) {
        setSaved("failed");
        return false;
      }
    }
  }, []);
  useEffect(() => {
    latest.current = project;
    if (written.current === project) return;
    const timer = setTimeout(() => void flush(), 500);
    return () => clearTimeout(timer);
  }, [project, flush]);
  /** 창을 닫을 때: 기다릴 수 없어 바로 쓴다 */
  const flushNow = useCallback((): boolean => {
    const p = latest.current;
    if (written.current === p || skip(p)) return true;
    if (!window.studio.saveNow(forSave(p), nextRev())) {
      setSaved("failed");
      return false;
    }
    written.current = p;
    kept.current = true;
    setWrote(p);
    setSaved("saved");
    return true;
  }, []);

  // 저장 전인데 "저장됨"으로 보이지 않게
  const shown: Saved = saved === "saved" && wrote !== project && !untouched(project) ? "saving" : saved;
  return { project, change, stamp, undo, redo, canUndo: past.before.length > 0, canRedo: past.after.length > 0, saved: shown, wrote, flush, flushNow };
}
export type Work = ReturnType<typeof useProject>;

/** 전에 가져온 영상도 장면 나뉨을 한 번 잰다. 담당자가 고친 값과 실행 취소 기록은 그대로 */
export function useShots(project: Pick<Project, "id" | "sources">, stamp: Work["stamp"]) {
  const asked = useRef(new Set<string>());
  const line = useRef(Promise.resolve());
  useEffect(() => {
    for (const s of project.sources) {
      if (s.kind !== "video" || s.cuts || asked.current.has(s.id)) continue;
      asked.current.add(s.id);
      line.current = line.current.then(async () => {
        const [m] = await openMedia(mediaUrl(project.id, s.id), true);
        if (m.kind !== "video") return;
        const found = await readShots(m.el, s);
        stamp((p) => ({ ...p, sources: p.sources.map((x) => (x.id === s.id ? { ...x, ...found } : x)) }));
      }).catch(() => undefined);
    }
  }, [project.id, project.sources, stamp]);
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
