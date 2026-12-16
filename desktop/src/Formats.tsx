import { cn } from "@/lib/utils/cn";
import { CHANNELS, type ChannelId } from "./project";

const ALL = Object.keys(CHANNELS) as ChannelId[];

/** 만들 결과물의 모양. 고른 자료를 실제 비율에 넣어 보인다 */
export function Shape({ channel, pic, text }: { channel: ChannelId; pic: string; text?: string }) {
  const fill = pic ? <img src={pic} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full overflow-hidden p-1 text-left text-[6px] leading-tight text-muted">{text}</span>;
  if (channel === "reels")
    return (
      <span className="relative block h-16 w-9 overflow-hidden rounded-print bg-surface">
        {fill}
        <span className="absolute inset-0 m-auto h-0 w-0 border-y-[6px] border-l-[10px] border-y-transparent border-l-white drop-shadow" />
      </span>
    );
  if (channel === "poster") return <span className="block h-16 w-12 overflow-hidden rounded-print border-[3px] border-white bg-surface shadow-object">{fill}</span>;
  if (channel === "cards")
    return (
      <span className="relative block h-16 w-16">
        <span className="absolute top-1 right-0 h-12 w-10 rounded-print bg-line" />
        <span className="absolute top-1.5 right-1.5 h-12 w-10 rounded-print bg-faint" />
        <span className="absolute bottom-1.5 left-0 h-13 w-11 overflow-hidden rounded-print bg-surface">{fill}</span>
      </span>
    );
  return (
    <span className="flex h-16 w-12 flex-col gap-1 rounded-print bg-surface p-1.5">
      <span className="h-1 w-full bg-ink" />
      <span className="h-1 w-3/4 bg-line" />
      <span className="h-6 w-full overflow-hidden">{pic ? fill : <span className="block h-full bg-line-soft" />}</span>
      <span className="h-1 w-full bg-line" />
      <span className="h-1 w-2/3 bg-line" />
    </span>
  );
}

type FormatsProps = { pic: string; text?: string; made: readonly ChannelId[]; photos: boolean; onMake: (c: ChannelId) => void; className?: string };
/** 아직 만들지 않은 결과물 고르기 */
export function Formats({ pic, text, made, photos, onMake, className }: FormatsProps) {
  return (
    <ul className={cn("flex gap-1", className)}>
      {ALL.filter((c) => !made.includes(c)).map((c) => {
        const off = c === "reels" && !photos;
        return (
          <li key={c}>
            <button type="button" disabled={off} title={off ? "사진 · 영상 필요" : undefined} onClick={() => onMake(c)} className="press flex w-24 flex-col items-center justify-end gap-2 rounded-btn px-2 pt-3 pb-2 text-sm font-semibold whitespace-nowrap hover:bg-ink/5 disabled:opacity-40">
              <Shape channel={c} pic={pic} text={text} />
              {CHANNELS[c]}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
