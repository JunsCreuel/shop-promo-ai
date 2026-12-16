import { useState } from "react";
import { INDUSTRY_LABEL } from "./Facts";
import { Go, Plain } from "./controls";
import { MediaShelves, toggleHeld, type Held } from "./Pick";
import { knownShops } from "./project";
import type { ProjectRow } from "./studio";

/** 모든 작업의 사진 · 영상. 고른 것으로 새 작업을 시작한다 */
export function Media({ rows, onOpen, onStart }: { rows: readonly ProjectRow[]; onOpen: (id: string) => void; onStart: (picked: readonly Held[]) => Promise<void> }) {
  const [on, setOn] = useState<readonly Held[]>([]);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
        <MediaShelves rows={rows} on={on} onToggle={(h) => setOn((all) => toggleHeld(all, h))} />
      </div>
      {on.length > 0 && (
        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line-soft bg-surface px-8 py-3">
          <p className="mr-auto text-base font-semibold">{on.length}개 선택</p>
          {on.length === 1 && <Plain onClick={() => onOpen(on[0].work)}>이 자료를 쓴 작업 열기</Plain>}
          <Plain onClick={() => setOn([])}>선택 해제</Plain>
          <Go busy={busy} onClick={() => (setBusy(true), void onStart(on).finally(() => setBusy(false)))}>
            고른 자료로 새 작업
          </Go>
        </footer>
      )}
    </div>
  );
}

/** 가게마다 확인한 정보 · 포스터에 쓴 색 · 모아 둔 사진 */
export function Shops({ rows, onNew, onOpen }: { rows: readonly ProjectRow[]; onNew: (shop: string) => void; onOpen: (id: string) => void }) {
  const shops = knownShops(rows);
  if (!shops.length) return <p className="px-8 py-6 text-base text-muted">저장한 가게 없음</p>;
  return (
    <ul className="h-full overflow-y-auto px-8">
      {shops.map((s) => {
        const mine = rows.filter((r) => r.shop.trim() === s.name);
        const facts = [["업종", INDUSTRY_LABEL(s.about.industry)], ["연락처", s.about.contact], ["위치", s.about.address], ["영업시간", s.about.hours]].filter(([, v]) => v.trim());
        const bands = [...new Set(mine.flatMap((r) => (r.poster ? [r.poster.band] : [])))];
        const media = [...new Map(mine.flatMap((r) => r.media.map((m) => [m.id, { ...m, work: r.id }]))).values()];
        return (
          <li key={s.name} className="grid grid-cols-[320px_1fr] gap-10 border-b border-line-soft py-8">
            <div>
              <h2 className="text-xl font-bold">{s.name}</h2>
              <dl className="mt-3 space-y-1 text-base">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex gap-3">
                    <dt className="w-16 shrink-0 text-muted">{k}</dt>
                    <dd className="min-w-0 break-keep">{v}</dd>
                  </div>
                ))}
                {bands.length > 0 && (
                  <div className="flex items-center gap-3">
                    <dt className="w-16 shrink-0 text-muted">쓴 색</dt>
                    <dd className="flex gap-1.5">
                      {bands.map((b) => (
                        <span key={b} title={b} className="h-6 w-6 rounded-full border border-line" style={{ background: b }} />
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
              <Plain className="mt-4 border border-line" onClick={() => onNew(s.name)}>
                이 가게의 새 홍보
              </Plain>
            </div>
            <ul className="flex flex-wrap content-start gap-2">
              {media.slice(0, 12).map((m) => (
                <li key={`${m.work}/${m.id}`}>
                  <button type="button" aria-label={m.shows || m.name} title={m.shows || m.name} onClick={() => onOpen(m.work)} className="press block h-28 overflow-hidden rounded-print bg-line-soft">
                    <img src={m.thumb} alt="" className="h-full w-auto min-w-16 object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
