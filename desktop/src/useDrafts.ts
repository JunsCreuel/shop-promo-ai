import { useCallback, useEffect, useRef, useState } from "react";
import { designOfSrc, freshOf, withDraft, withOrder, type Fresh } from "./roomDrafts";
import { mediaUrl, type Project } from "./project";
import type { Work } from "./useProject";

export const sizeOf = (url: string) =>
  new Promise<{ w: number; h: number }>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = fail;
    img.src = url;
  });

/** 사이트가 저장한 시안과 확인한 의뢰를 이 작업에 남긴다. 다른 화면을 보는 동안에도 받는다 */
export function useDrafts({ project, stamp }: Pick<Work, "project" | "stamp">) {
  const { id } = project;
  const now = useRef<Project>(project);
  useEffect(() => {
    now.current = project;
  });
  const asked = useRef(new Set<string>());
  const line = useRef(Promise.resolve());
  const [lost, setLost] = useState<readonly Fresh[]>([]);
  const bring = useCallback(
    (f: Fresh) => {
      if (asked.current.has(f.src)) return;
      asked.current.add(f.src);
      line.current = line.current.then(async () => {
        try {
          const file = await window.studio.draft(id, f.src);
          const size = await sizeOf(mediaUrl(id, file));
          stamp((p) => withDraft(p, f, { file, ...size }, new Date().toISOString()));
        } catch {
          asked.current.delete(f.src);
          setLost((all) => (all.some((x) => x.src === f.src) ? all : [...all, f]));
        }
      });
    },
    [id, stamp],
  );
  useEffect(
    () =>
      window.studio.onSite((next) => {
        const { room } = next;
        if (next.work !== id || next.state !== "ready" || !room) return;
        freshOf(now.current, room.slots).forEach(bring);
        const design = room.slots.map((s) => designOfSrc(s.src)).find(Boolean) || next.design;
        const part = { ...(room.rows ? { rows: room.rows } : {}), ...(room.said?.length ? { said: room.said } : {}) };
        if (Object.keys(part).length || design) stamp((p) => (room.said?.length || room.slots.length ? withOrder(p, next.key, design, part) : p));
      }),
    [id, stamp, bring],
  );
  const again = () => {
    setLost([]);
    lost.forEach(bring);
  };
  return { lost: lost.length, again };
}
