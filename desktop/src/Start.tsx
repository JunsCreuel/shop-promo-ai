import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils/cn";
import { Plain } from "./controls";
import { Art, PhotoArt, WordsArt } from "./Art";
import { Failed } from "./Originals";
import { ofChannel, OLD, PickMedia, PickOld, studioMade, type Held } from "./Pick";
import { CHANNELS, type ChannelId } from "./project";
import type { ProjectRow, SiteDesign } from "./studio";
import type { Import } from "./useImport";
import { WorkPic } from "./WorkPic";

const FROM = "h-11! border border-line bg-surface px-4! text-base! hover:bg-subtle!";

type StartProps = {
  channel: ChannelId;
  connected: boolean;
  get: Import;
  onMedia: () => void;
  onTake: (picked: readonly Held[]) => void;
  onWords: () => void;
  onCopy: (id: string) => void;
  onSite: (d: SiteDesign) => void;
  onBack: () => void;
};

/** 항목 이름. 포스터는 나오는 결과물로, 나머지는 넣는 자료로 부른다 */
const NAMES: Record<ChannelId, { photo: string; words: string }> = {
  poster: { photo: "사진 포스터", words: "글자 포스터" },
  reels: { photo: "사진·영상 자료", words: "" },
  cards: { photo: "사진 자료", words: "글 자료" },
  blog: { photo: "사진 자료", words: "글 자료" },
};

/** 최근 것이 맨 앞에 오게 겹친다 */
const Pile = ({ list }: { list: readonly ReactNode[] }) => (
  <span className={cn("grid h-(--art) place-items-center", list.length > 1 && "px-8")}>
    {list
      .map((pic, i) => (
        <span key={i} className={cn("col-start-1 row-start-1 flex items-center", list.length === 1 ? "h-(--art)" : "h-[calc(var(--art)*0.88)]", i === 0 && list.length > 1 && "-translate-x-4 -rotate-2", i === 1 && "translate-x-5 rotate-3", i === 2 && "translate-x-11 rotate-6")}>
          {pic}
        </span>
      ))
      .reverse()}
  </span>
);

/** 만들 것을 고른 뒤 시작하는 방법. 사진이 없어도 시작할 수 있다 (릴스만 화면이 있어야 한다) */
export function Start({ channel, connected, get, onMedia, onTake, onWords, onCopy, onSite, onBack }: StartProps) {
  const [taking, setTaking] = useState(false);
  const [old, setOld] = useState(false);
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [designs, setDesigns] = useState<SiteDesign[]>([]);
  useEffect(() => void window.studio.list().then(setRows, () => undefined), []);
  useEffect(() => {
    if (connected && channel !== "reels") void window.studio.designs("").then((d) => setDesigns(d ?? []), () => undefined);
  }, [connected, channel]);
  const name = NAMES[channel];
  const things = channel === "reels" ? "사진·영상" : "사진";
  // 최근에 만든 것 셋까지 겹쳐 실제 모습으로. 만든 것이 없으면 항목도 없다
  const mine = rows.filter((r) => studioMade(r, channel));
  const site = designs.filter((d) => ofChannel(d, channel));
  const as = channel === "poster" ? "poster" : "reels";
  const pile = [
    ...mine.map((r) => <WorkPic key={r.id} row={r} as={as} className="h-full max-w-none" />),
    ...site.flatMap((d) => (d.thumb ? [<img key={d.id} src={d.thumb} alt="" className="max-h-full max-w-(--art) rounded-print object-contain shadow-object" />] : [])),
  ].slice(0, 3);
  const way = (label: string, art: ReactNode, onClick: () => void, count = 0) => (
    <li>
      <button type="button" onClick={onClick} className="press group flex flex-col items-center rounded-card px-4 pt-4 pb-3">
        <span aria-hidden className="flex h-(--art) items-end transition-transform duration-200 group-hover:-translate-y-1.5 motion-reduce:transform-none">
          {art}
        </span>
        <span className="mt-6 text-lg font-bold">{label}</span>
        {count > 0 && <span className="mt-1 text-base text-muted">{count}개</span>}
      </button>
    </li>
  );
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-y-auto bg-line-soft px-6 py-8 [--art:clamp(200px,40vh,360px)]">
      <div className="relative mb-8 flex w-full max-w-5xl justify-center">
        <Plain className="absolute top-0 left-0 h-11 text-base!" onClick={onBack}>
          <Icon name="chevronLeft" className="h-4 w-4" />
          {channel === "poster" ? "제작 대화" : "다른 형식 고르기"}
        </Plain>
        <h1 className="text-2xl font-bold">{CHANNELS[channel]} {channel === "poster" ? "직접 배치" : "만들기"}</h1>
      </div>
      <ul className="flex flex-wrap items-start justify-center gap-x-10 gap-y-6">
        <li className="flex flex-col items-center px-4 pt-4 pb-3">
          <span aria-hidden className="block cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 motion-reduce:transform-none" onClick={onMedia}>
            {channel === "poster" ? <Art channel="poster" /> : <PhotoArt />}
          </span>
          <h2 className="mt-6 text-lg font-bold">{name.photo}</h2>
          <div className="mt-3 flex gap-2">
            <Plain autoFocus className={FROM} onClick={onMedia}>
              PC {things}
            </Plain>
            {rows.some((r) => r.media.length > 0) && (
              <Plain className={FROM} onClick={() => setTaking(true)}>
                보유 {things}
              </Plain>
            )}
          </div>
        </li>
        {name.words && way(name.words, <WordsArt channel={channel} />, onWords)}
        {mine.length + site.length > 0 && way(OLD[channel], <Pile list={pile} />, () => setOld(true), mine.length + site.length)}
      </ul>
      <Failed list={get.incoming} onPick={onMedia} onClose={get.dismiss} className="mt-4" />
      <PickMedia open={taking} onClose={() => setTaking(false)} onTake={onTake} />
      <PickOld channel={old ? channel : null} connected={connected} onClose={() => setOld(false)} onCopy={onCopy} onSite={onSite} />
    </div>
  );
}
