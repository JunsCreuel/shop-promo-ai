import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import { Go, More, Plain } from "./controls";
import { ago, clock } from "./fields";
import { CHANNELS, type ChannelId } from "./project";
import type { ProjectRow, SiteDesign } from "./studio";
import { WidePic, kindOf, stateOf } from "./WorkPic";
import type { Door } from "./door";

export type CardActions = { onOpen: (id: string, door?: Door) => void; onNew: (shop?: string, make?: ChannelId) => void; onCopy: (id: string) => void; onTrash: (id: string) => void };
type CardsProps = CardActions & { rows: readonly ProjectRow[]; designs: readonly SiteDesign[]; label: string };

/** 작업마다 하나씩: 저장한 모습 · 작업 이름 · 가게 · 형식 · 고친 때. 누르면 마지막으로 보던 자리로 */
export function WorkCards({ rows, designs, label, onOpen, onNew, onCopy, onTrash }: CardsProps) {
  const [gone, setGone] = useState<ProjectRow | null>(null);
  return (
    <>
      <ul aria-label={label} className="grid grid-cols-3 gap-x-4 gap-y-7">
        {rows.map((r) => {
          const design = designs.find((d) => d.work === r.id);
          const [ask] = r.open;
          return (
            <li key={r.id} className="relative min-w-0">
              <button type="button" onClick={() => onOpen(r.id)} className="press block w-full text-left">
                <span className="relative block aspect-[8/3] overflow-hidden rounded-btn bg-line-soft">
                  <WidePic row={r} design={design} />
                  {kindOf(r, design) === "reels" && r.seconds > 0 && <Badge>{short(r.seconds)}</Badge>}
                </span>
                <span className="mt-2.5 block truncate pr-12 text-lg leading-tight font-bold">{r.name || "이름 없음"}</span>
                <span className="mt-1 block truncate pr-12 text-sm text-muted">{[r.shop.trim() || "가게 선택 전", madeOf(r, design), ago(r.updatedAt)].join(" · ")}</span>
              </button>
              {(r.asks > 0 || r.version) && (
                <button type="button" title={ask?.text} onClick={() => onOpen(r.id, ask ? { ask: ask.id } : {})} className="press mt-0.5 block max-w-full truncate text-left text-sm">
                  <b className={r.asks ? "text-brand-700" : ""}>{stateOf(r, design)}</b>
                  {ask && <span className="ml-2">{`${ask.at === null ? "전체" : clock(ask.at)} ${ask.text}`}</span>}
                </button>
              )}
              {/* 그림 바로 아래 오른쪽 끝 (그림 높이 = 칸 너비의 3/8) */}
              <div className="pointer-events-none absolute inset-x-0 top-0">
                <div className="aspect-[8/3]" />
                <div className="pointer-events-auto absolute top-full right-0 mt-1.5">
                  <More
                    label={`${r.name} 더보기`}
                    items={[
                      { label: "작업 복사", onClick: () => onCopy(r.id) },
                      ...(r.shop.trim() ? [{ label: "이 가게의 새 홍보", onClick: () => onNew(r.shop.trim()) }] : []),
                      { label: "휴지통으로 보내기", onClick: () => setGone(r) },
                    ]}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Modal
        open={gone !== null}
        onClose={() => setGone(null)}
        title="이 작업을 지울까요?"
        footer={
          <>
            <Plain className="h-11!" onClick={() => setGone(null)}>
              취소
            </Plain>
            <Go
              onClick={() => {
                if (gone) onTrash(gone.id);
                setGone(null);
              }}
            >
              휴지통으로 보내기
            </Go>
          </>
        }
      >
        <p className="text-base">{[gone?.shop.trim(), gone?.name].filter(Boolean).join(" · ")}</p>
      </Modal>
    </>
  );
}
const short = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const Badge = ({ children }: { children: ReactNode }) => <span className="absolute right-2 bottom-2 rounded-print bg-ink/80 px-1.5 text-sm text-white tabular-nums">{children}</span>;

/** 이 작업에서 만든 형식 */
function madeOf(r: ProjectRow, design?: SiteDesign): string {
  const made: (string | false | null | undefined)[] = [r.reel && CHANNELS.reels, r.poster && CHANNELS.poster, (design || r.draft) && CHANNELS[design?.mode === "cards" || design?.mode === "blog" ? design.mode : "poster"]];
  return [...new Set(made.filter(Boolean))].join(", ") || (r.media.length ? `자료 ${r.media.length}개` : r.chat && !r.words ? "제작 대화" : "글");
}
