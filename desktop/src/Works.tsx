import { useMemo, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Plain } from "./controls";
import { Designs } from "./Designs";
import type { ProjectRow, SiteDesign } from "./studio";
import { Split } from "./Top";
import { WorkCards, type CardActions } from "./WorkCard";

const PARTS = { works: "모든 작업", done: "완성작" } as const;
export type WorksPart = keyof typeof PARTS;
type WorksProps = CardActions & { rows: readonly ProjectRow[]; designs: readonly SiteDesign[]; connected: boolean | null; part: WorksPart; onPart: (p: WorksPart) => void; /** 찾기 칸부터 */ find: boolean; onSite: (d: SiteDesign) => void };

/** 내 작업: 가게별 모든 작업과, 저장한 완성작 */
export function Works({ rows, designs, connected, part, onPart, find, onSite, ...act }: WorksProps) {
  const [word, setWord] = useState("");
  const w = word.trim();
  const shops = useMemo(() => {
    const out = new Map<string, ProjectRow[]>();
    for (const r of rows) if (!w || `${r.name} ${r.shop}`.includes(w)) out.set(r.shop.trim(), [...(out.get(r.shop.trim()) ?? []), r]);
    return [...out];
  }, [rows, w]);
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between px-12 pt-6 pb-4">
        <Split label="내 작업" options={PARTS} now={part} onPick={onPart} />
        {part === "works" && (
          <div className="w-72">
            <Input autoFocus={find} aria-label="가게 · 작업 찾기" placeholder="가게 · 작업 찾기" value={word} onChange={(e) => setWord(e.target.value)} />
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {part === "done" ? (
          <Designs rows={rows} connected={connected} onOpen={act.onOpen} onSite={onSite} />
        ) : (
          <div className="mx-auto max-w-[1716px] space-y-12 px-12 pb-12">
            {shops.map(([shop, list]) => (
              <section key={shop}>
                <div className="mb-3 flex items-center gap-2">
                  <h2 className="text-lg font-bold">{shop || "가게 선택 전"}</h2>
                  {shop && <Plain onClick={() => act.onNew(shop)}>이 가게의 새 홍보</Plain>}
                </div>
                <WorkCards rows={list} designs={designs} label={shop || "가게 선택 전"} {...act} />
              </section>
            ))}
            {!shops.length && <p className="text-base text-muted">{w ? "찾은 작업 없음" : "저장한 작업 없음"}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
