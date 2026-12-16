import { type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import type { Brief } from "@/lib/reels/brief";
import { cn } from "@/lib/utils/cn";
import { Plain, Pop, SaveMark } from "./controls";
import { JobPop, ShopPop } from "./Facts";
import { Formats, Shape } from "./Formats";
import { CHANNELS, changeBrief, type ChannelId } from "./project";
import type { Work } from "./useProject";

/** 이 홍보에서 이미 만든 것 하나. 누르면 그 결과물로 바로 옮긴다 */
export type Result = { key: string; name: string; channel: ChannelId | "originals"; pic: string; /** 만든 뒤 거래 조건이 바뀜 */ old?: boolean };

type BarProps = {
  work: Work;
  results: readonly Result[];
  now: string;
  /** 새 형식에 넣어 보일 첫 자료 */
  pic: string;
  photos: boolean;
  onHome: () => void;
  onFix: () => void;
  onOpen: (key: string) => void;
  onMake: (c: ChannelId) => void;
  children?: ReactNode;
};

/** 작업 위 한 줄: 가게 · 작업 이름 · 만든 것 · 지금 결과물의 동작 */
export function Bar({ work, results, now, pic, photos, onHome, onFix, onOpen, onMake, children }: BarProps) {
  const { project, change, saved } = work;
  const onBrief = (part: Partial<Brief>, key: string) => change((p) => changeBrief(p, part), key);
  const made = [...new Set(results.flatMap((r) => (r.channel === "originals" ? [] : [r.channel])))];
  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center gap-1 bg-surface px-4">
      <button type="button" aria-label="처음 화면" onClick={onHome} className="press mr-2 rounded-btn py-2 text-base">
        <Logo />
      </button>
      <ShopPop brief={project.brief} onBrief={onBrief} />
      <JobPop name={project.name} brief={project.brief} onName={(name) => change({ name }, "name")} onBrief={onBrief} />
      {results.length > 1 && (
        <nav aria-label="만든 결과물" className="ml-3 flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-1">
          {results.map((r) => (
            <button key={r.key} type="button" aria-current={r.key === now ? "page" : undefined} title={r.old ? `${r.name} · 거래 조건 바뀜` : r.name} onClick={() => r.key !== now && onOpen(r.key)} className={cn("press relative flex shrink-0 items-center gap-2 rounded-btn p-1 text-sm whitespace-nowrap", r.key === now ? "bg-line-soft pr-3 font-bold" : "text-body hover:bg-ink/5 @min-[1280px]:pr-3")}>
              <span className={cn("relative grid h-10 w-10 place-items-center overflow-hidden rounded-print bg-line-soft", r.key === now && "ring-2 ring-brand-500")}>{r.pic ? <img src={r.pic} alt="" className="h-full w-full object-cover" /> : <span className="[zoom:0.55]">{r.channel !== "originals" && <Shape channel={r.channel} pic="" />}</span>}</span>
              <span className={r.key === now ? "" : "sr-only @min-[1280px]:not-sr-only"}>{r.name}</span>
              {r.old && <span className="absolute top-0 left-0 h-3 w-3 rounded-full border-2 border-surface bg-danger" />}
            </button>
          ))}
        </nav>
      )}
      {made.length > 0 && (
        <Pop label="다른 형식으로 만들기" className="flex h-10 items-center gap-1 px-2 text-sm font-semibold whitespace-nowrap" panel="w-max" trigger={<><Icon name="plus" className="h-4 w-4" /><span className="sr-only @min-[1280px]:not-sr-only">다른 형식으로 만들기</span></>}>
          {(close) => {
            const make = (c: ChannelId) => {
              close();
              onMake(c);
            };
            const more = made.filter((c) => c !== "reels");
            return (
              <div className="space-y-2">
                <Formats pic={pic} text={project.brief.notice} made={made} photos={photos} onMake={make} />
                {more.map((c) => (
                  <Plain key={c} className="w-full justify-start!" onClick={() => make(c)}>
                    {c === "poster" && project.poster ? "대화로 새 포스터 만들기" : `${CHANNELS[c]} 하나 더`}
                  </Plain>
                ))}
              </div>
            );
          }}
        </Pop>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
        <SaveMark saved={saved} onFix={onFix} />
        {children}
      </div>
    </header>
  );
}
