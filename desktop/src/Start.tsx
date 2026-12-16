import { useState, type ReactNode } from "react";
import { Plain } from "./controls";
import { Art, PhotoArt, WordsArt } from "./Art";
import { Failed } from "./Originals";
import { PickMedia, PickOld, type Held } from "./Pick";
import { CHANNELS, type ChannelId } from "./project";
import type { SiteDesign } from "./studio";
import type { Import } from "./useImport";

type StartProps = {
  channel: ChannelId;
  connected: boolean;
  get: Import;
  onMedia: () => void;
  onTake: (picked: readonly Held[]) => void;
  onWords: () => void;
  onCopy: (id: string) => void;
  onSite: (d: SiteDesign) => void;
};

/** 만들 것을 고른 뒤 시작하는 방법. 사진이 없어도 시작할 수 있다 (릴스만 화면이 있어야 한다) */
export function Start({ channel, connected, get, onMedia, onTake, onWords, onCopy, onSite }: StartProps) {
  const [taking, setTaking] = useState(false);
  const [old, setOld] = useState(false);
  const way = (label: string, art: ReactNode, onClick: () => void, focus = false) => (
    <li>
      <button type="button" autoFocus={focus} onClick={onClick} className="press group flex flex-col items-center rounded-card px-4 pt-4 pb-3">
        <span aria-hidden className="flex h-(--art) items-end transition-transform duration-200 group-hover:-translate-y-1.5 motion-reduce:transform-none">
          {art}
        </span>
        <span className="mt-6 text-lg font-bold">{label}</span>
      </button>
    </li>
  );
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-y-auto bg-line-soft px-6 py-8 [--art:clamp(200px,40vh,360px)]">
      <h1 className="mb-8 text-2xl font-bold">{CHANNELS[channel]} 만들기</h1>
      <ul className="flex flex-wrap items-end justify-center gap-x-10 gap-y-6">
        {way(channel === "reels" ? "사진·영상으로 시작하기" : "사진으로 시작하기", <PhotoArt />, onMedia, true)}
        {channel !== "reels" && way("글로 시작하기", <WordsArt channel={channel} />, onWords)}
        {way("기존 디자인 불러오기", <Art channel={channel} />, () => setOld(true))}
      </ul>
      <Plain className="mt-5 h-11 text-base!" onClick={() => setTaking(true)}>
        보유 자료에서 고르기
      </Plain>
      <Failed list={get.incoming} onPick={onMedia} onClose={get.dismiss} className="mt-4" />
      <PickMedia open={taking} onClose={() => setTaking(false)} onTake={onTake} />
      <PickOld channel={old ? channel : null} connected={connected} onClose={() => setOld(false)} onCopy={onCopy} onSite={onSite} />
    </div>
  );
}
