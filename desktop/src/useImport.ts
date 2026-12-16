import { useCallback, useEffect, useRef, useState } from "react";
import { surveySource } from "@/components/reels/survey";
import type { Source } from "@/lib/reels/source";
import { MAX_SOURCES, isVideo, mediaUrl } from "./project";
import type { Copied } from "./studio";
import type { Work } from "./useProject";

/** 가져오는 중이거나 가져오지 못한 파일 하나. why 가 있으면 그 파일만 실패한 것 */
export type Incoming = { key: string; name: string; file?: string; why?: string };
const KNOWN = /\.(jpe?g|png|webp|gif|mp4|mov|m4v|webm)$/i;

/** 사진 · 영상 가져오기. 고르기와 끌어 놓기가 같은 길을 지난다 */
export function useImport({ project, change }: Work, onFirst: (id: string) => void) {
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const count = useRef(project.sources.length);
  useEffect(() => void (count.current = project.sources.length), [project.sources.length]);
  const { id } = project;

  const add = useCallback(
    async (get: () => Promise<Copied[]>): Promise<Source[]> => {
      const added: Source[] = [];
      const copied = await get().catch((): Copied[] => [{ name: "파일", error: true }]);
      const all = copied.map((c): Incoming => ({ key: crypto.randomUUID(), name: c.name, file: c.file, ...(c.file ? {} : { why: KNOWN.test(c.name) ? "파일을 열지 못했어요" : "쓸 수 없는 파일 형식" }) }));
      setIncoming((now) => [...now, ...all]);
      let first = count.current === 0;
      const failed = (key: string, why: string) => setIncoming((now) => now.map((o) => (o.key === key ? { ...o, why } : o)));
      // 영상은 화면을 옮겨 가며 재므로 하나씩
      for (const one of all) {
        if (!one.file) continue;
        if (count.current >= MAX_SOURCES) {
          failed(one.key, `자료 최대 ${MAX_SOURCES}개`);
          continue;
        }
        const s = await surveySource(mediaUrl(id, one.file), one.file, one.name, isVideo(one.file)).catch(() => null);
        if (!s) {
          failed(one.key, "파일을 열지 못했어요");
          continue;
        }
        added.push(s);
        count.current += 1;
        change((p) => ({ ...p, sources: [...p.sources, s] }));
        if (first) onFirst(s.id);
        first = false;
        setIncoming((now) => now.filter((o) => o.key !== one.key));
      }
      return added;
    },
    [id, change, onFirst],
  );
  return {
    incoming,
    /** 다 넣은 뒤 이번에 넣은 자료를 준다 */
    pick: useCallback(() => add(() => window.studio.pick(id, "media")), [add, id]),
    drop: useCallback((files: File[]) => (files.length ? add(() => window.studio.drop(id, files)) : Promise.resolve([])), [add, id]),
    dismiss: useCallback((key: string) => setIncoming((now) => now.filter((o) => o.key !== key)), []),
  };
}
export type Import = ReturnType<typeof useImport>;
