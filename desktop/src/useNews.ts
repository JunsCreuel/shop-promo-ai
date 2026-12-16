import { useEffect, useEffectEvent, useState } from "react";
import type { ReviewNews } from "@/lib/reviews/review";
import { withNews, type Project } from "./project";
import type { Work } from "./useProject";

const EVERY = 60_000;
/** 검토 링크에 온 답을 받아 온다: 릴스를 열 때 · 창으로 돌아올 때 · 켜 둔 동안 1분마다 */
export function useNews(project: Project, stamp: Work["stamp"], on: boolean, onNew: (text: string) => void) {
  const [checked, setChecked] = useState<{ at: string; ok: boolean } | null>(null);
  const { id } = project;
  const linked = project.versions.some((v) => v.link);
  const take = useEffectEvent((news: readonly ReviewNews[] | null) => {
    setChecked({ at: new Date().toISOString(), ok: news !== null });
    const next = news ? withNews(project, news) : project;
    if (!news || next === project) return;
    stamp((p) => withNews(p, news));
    const asks = next.asks.length - project.asks.length;
    const ok = next.versions.find((v, i) => v.okBy === "shop" && v.ok !== project.versions[i].ok);
    if (asks) onNew(`사장님 수정 요청 ${asks}건`);
    else if (ok) onNew(`사장님 ${ok.n}차 시안 확정`);
  });
  useEffect(() => {
    if (!on || !linked) return;
    let alive = true;
    const go = () =>
      void window.studio
        .reviewNews([id])
        .catch(() => null)
        .then((news) => alive && take(news));
    const first = setTimeout(go, 0);
    const timer = setInterval(go, EVERY);
    window.addEventListener("focus", go);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", go);
    };
  }, [on, linked, id]);
  return { checked, linked };
}
export type News = ReturnType<typeof useNews>;
