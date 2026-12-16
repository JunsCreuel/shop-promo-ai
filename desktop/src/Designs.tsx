import { useEffect, useState } from "react";
import { Go, Plain } from "./controls";
import { day } from "./fields";
import { OUTS } from "@/lib/poster/poster";
import { CHANNELS } from "./project";
import { keepSpot } from "./spot";
import type { ProjectRow, SiteDesign } from "./studio";
import { Still } from "./WorkPic";
import type { Door } from "./Workspace";

type DesignsProps = { rows: readonly ProjectRow[]; connected: boolean | null; onOpen: (id: string, door: Door) => void; onSite: (d: SiteDesign) => void };
const nameOf = (d: SiteDesign) => (d.mode === "cards" || d.mode === "blog" ? CHANNELS[d.mode] : CHANNELS.poster);

/** 만든 것을 가게와 작업별로. 확정한 릴스 시안과 사이트에 저장한 디자인 */
export function Designs({ rows, connected, onOpen, onSite }: DesignsProps) {
  const [designs, setDesigns] = useState<SiteDesign[] | null | "failed">(null);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!connected) return;
    let alive = true;
    void window.studio.designs("").then((d) => alive && setDesigns(d ?? "failed"), () => alive && setDesigns("failed"));
    return () => void (alive = false);
  }, [connected, again]);
  const list = Array.isArray(designs) ? designs : [];
  const jobs = rows.map((r) => ({ row: r, mine: list.filter((d) => d.work === r.id) })).filter((j) => j.mine.length || j.row.version || j.row.poster?.saves.length);
  const loose = list.filter((d) => !rows.some((r) => r.id === d.work));
  const tile = (d: SiteDesign, open: () => void) => (
    <li key={d.id}>
      <button type="button" onClick={open} className="press block w-40 text-left">
        <span className="grid h-48 w-40 place-items-center rounded-btn bg-line-soft p-2">{d.thumb && <img src={d.thumb} alt="" className="max-h-full max-w-full object-contain shadow-object" />}</span>
        <span className="mt-2 block truncate text-base font-semibold">{d.title || nameOf(d)}</span>
        <span className="block text-sm text-muted">
          {nameOf(d)} · {day(d.updatedAt)}
        </span>
      </button>
    </li>
  );
  return (
    <div className="h-full space-y-10 overflow-y-auto px-12 pt-2 pb-10">
      {connected === false && (
        <div className="flex items-center gap-4">
          <p className="text-base">로그인하면 사이트에서 만든 것도 볼 수 있어요</p>
          <Go onClick={() => void window.studio.login()}>로그인</Go>
        </div>
      )}
      {designs === "failed" && connected && (
        <p role="alert" className="flex items-center gap-2 text-base text-danger">
          저장한 디자인을 불러오지 못했어요
          <Plain onClick={() => setAgain((n) => n + 1)}>다시 불러오기</Plain>
        </p>
      )}
      {jobs.map(({ row, mine }) => (
        <section key={row.id}>
          <h2 className="mb-3 text-lg font-bold">
            {row.shop.trim() && <span className="mr-2 font-normal text-body">{row.shop.trim()}</span>}
            {row.name}
          </h2>
          <ul className="flex flex-wrap gap-6">
            {row.version && (
              <li>
                <button type="button" onClick={() => (keepSpot(row.id, { stage: "reel" }), onOpen(row.id, {}))} className="press block w-40 text-left">
                  <Still project={row.id} frame={row.frame} cover={row.cover} className="block h-48 w-40 overflow-hidden rounded-btn bg-ink" />
                  <span className="mt-2 block text-base font-semibold">릴스 {row.version.n}차</span>
                  <span className="block text-sm text-muted">{row.version.ok ? "확정" : "확인 전"}</span>
                </button>
              </li>
            )}
            {row.poster?.saves.toReversed().map((s) => (
              <li key={`${s.out}-${s.n}`}>
                <button
                  type="button"
                  onClick={() => {
                    keepSpot(row.id, { stage: "poster", out: s.out });
                    onOpen(row.id, {});
                  }}
                  className="press block w-40 text-left"
                >
                  <span className="grid h-48 w-40 place-items-center rounded-btn bg-line-soft p-2">
                    <img src={s.thumb} alt="" className="max-h-full max-w-full object-contain shadow-object" />
                  </span>
                  <span className="mt-2 block truncate text-base font-semibold">
                    포스터 {s.n}차 · {OUTS[s.out]}
                  </span>
                  <span className="block text-sm text-muted">{day(s.at)}</span>
                </button>
              </li>
            ))}
            {mine.map((d) => tile(d, () => onOpen(row.id, { design: d })))}
          </ul>
        </section>
      ))}
      {loose.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">작업에 묶이지 않은 디자인</h2>
          <ul className="flex flex-wrap gap-6">{loose.map((d) => tile(d, () => onSite(d)))}</ul>
        </section>
      )}
      {!jobs.length && !loose.length && connected !== null && (connected === false || Array.isArray(designs)) && <p className="text-base text-muted">저장한 시안 없음</p>}
    </div>
  );
}
