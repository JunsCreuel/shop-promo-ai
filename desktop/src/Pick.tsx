import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { Go, Plain } from "./controls";
import { MAX_SOURCES, type ChannelId } from "./project";
import type { MediaItem, ProjectRow, SiteDesign } from "./studio";
import { WorkPic } from "./WorkPic";

/** 자료실의 파일 하나: 어느 작업의 어느 파일인지 */
export type Held = { work: string; file: string };
export const heldKey = (h: Held) => `${h.work}/${h.file}`;

/** 다른 작업에 넣어 둔 자료를 이 작업으로 복사한다. 예전 작업의 파일은 그대로 */
export async function takeMedia(to: string, picked: readonly Held[]): Promise<Source[]> {
  const files = await window.studio.take(to, [...picked]);
  const works = new Map(await Promise.all([...new Set(picked.map((h) => h.work))].map(async (id) => [id, await window.studio.open(id)] as const)));
  return picked.flatMap((h, i) => {
    const s = works.get(h.work)?.sources.find((x) => x.id === h.file);
    return s && files[i] ? [{ ...s, id: files[i], off: undefined }] : [];
  });
}

/** 가게마다 모은 사진 · 영상 */
export function MediaShelves({ rows, on, onToggle }: { rows: readonly ProjectRow[]; on: readonly Held[]; onToggle: (h: Held) => void }) {
  const shops = new Map<string, { work: string; item: MediaItem }[]>();
  // 복사한 작업에는 같은 파일이 들어 있어 하나만 보인다
  const seen = new Set<string>();
  for (const r of rows)
    for (const item of r.media) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      shops.set(r.shop.trim(), [...(shops.get(r.shop.trim()) ?? []), { work: r.id, item }]);
    }
  if (!shops.size) return <p className="text-base text-muted">가져온 사진 · 영상 없음</p>;
  return (
    <div className="space-y-8">
      {[...shops].map(([shop, list]) => (
        <section key={shop}>
          <h2 className="mb-3 text-base font-bold">{shop || "가게 선택 전"}</h2>
          <ul className="flex flex-wrap gap-3">
            {list.map(({ work, item }) => {
              const h = { work, file: item.id };
              const picked = on.some((x) => heldKey(x) === heldKey(h));
              return (
                <li key={heldKey(h)}>
                  <button type="button" aria-pressed={picked} aria-label={item.shows || item.name} title={item.shows || item.name} onClick={() => onToggle(h)} className={cn("press relative block h-36 overflow-hidden rounded-print bg-line-soft", picked && "ring-3 ring-brand-500")}>
                    <img src={item.thumb} alt="" className="h-full w-auto min-w-20 object-cover" />
                    {item.kind === "video" && <span aria-hidden className="absolute bottom-2 left-2 h-0 w-0 border-y-[6px] border-l-[10px] border-y-transparent border-l-white drop-shadow" />}
                    {picked && (
                      <span className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand-500">
                        <Icon name="check" className="h-4 w-4" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
export const toggleHeld = (all: readonly Held[], h: Held): Held[] => (all.some((x) => heldKey(x) === heldKey(h)) ? all.filter((x) => heldKey(x) !== heldKey(h)) : all.length < MAX_SOURCES ? [...all, h] : [...all]);

/** 보유 자료에서 골라 지금 작업에 넣는 창 */
export function PickMedia({ open, onClose, onTake }: { open: boolean; onClose: () => void; onTake: (picked: readonly Held[]) => void }) {
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [on, setOn] = useState<readonly Held[]>([]);
  useEffect(() => {
    if (open) void window.studio.list().then(setRows);
  }, [open]);
  const close = () => {
    setOn([]);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title="보유 사진 · 영상"
      className="sm:max-w-3xl"
      footer={
        <>
          <Plain className="h-11!" onClick={close}>
            취소
          </Plain>
          <Go
            disabled={!on.length}
            onClick={() => {
              onTake(on);
              close();
            }}
          >
            {on.length ? `${on.length}개 가져오기` : "가져오기"}
          </Go>
        </>
      }
    >
      <div className="max-h-[56vh] overflow-y-auto p-1">
        <MediaShelves rows={rows} on={on} onToggle={(h) => setOn((all) => toggleHeld(all, h))} />
      </div>
    </Modal>
  );
}

type OldProps = { channel: ChannelId | null; connected: boolean; onClose: () => void; /** 작업을 복사해서 연다 */ onCopy: (id: string) => void; onSite: (d: SiteDesign) => void };
export const OLD: Record<ChannelId, string> = { reels: "이전 릴스", poster: "이전 포스터", cards: "이전 카드뉴스", blog: "이전 블로그 글" };
export const studioMade = (r: ProjectRow, c: ChannelId) => (c === "poster" ? r.poster !== null : c === "reels" && r.reel);
export const ofChannel = (d: SiteDesign, c: ChannelId) => c === (d.mode === "cards" || d.mode === "blog" ? d.mode : "poster");
/** 전에 만든 것 고르기. 스튜디오에서 만든 것은 복사본으로, 사이트에서 만든 것은 그 디자인을 연다 */
export function PickOld({ channel, connected, onClose, onCopy, onSite }: OldProps) {
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [designs, setDesigns] = useState<SiteDesign[]>([]);
  useEffect(() => {
    if (!channel) return;
    void window.studio.list().then(setRows);
    if (connected && channel !== "reels") void window.studio.designs("").then((d) => setDesigns(d ?? []), () => undefined);
  }, [channel, connected]);
  if (!channel) return null;
  const mine = (rows ?? []).filter((r) => studioMade(r, channel));
  const site = designs.filter((d) => ofChannel(d, channel));
  const tile = (key: string, name: string, sub: string, pic: ReactNode, onClick: () => void) => (
    <li key={key} className="w-40">
      <button type="button" onClick={onClick} className="press block w-full text-left">
        <span className="flex h-52 items-end">{pic}</span>
        <span className="mt-2 block truncate text-base font-semibold">{name}</span>
        <span className="block truncate text-sm text-muted">{sub}</span>
      </button>
    </li>
  );
  return (
    <Modal open onClose={onClose} title={OLD[channel]} className="sm:max-w-3xl">
      <div className="max-h-[60vh] space-y-8 overflow-y-auto p-1">
        {mine.length > 0 && (
          <section>
            <h2 className="mb-3 text-base font-bold">스튜디오 제작 · 복사본으로 수정</h2>
            <ul className="flex flex-wrap gap-6">{mine.map((r) => tile(r.id, r.name, r.shop.trim() || "가게 선택 전", <WorkPic row={r} as={channel === "poster" ? "poster" : "reels"} className="max-h-52" />, () => onCopy(r.id)))}</ul>
          </section>
        )}
        {site.length > 0 && (
          <section>
            <h2 className="mb-3 text-base font-bold">사이트 제작 · 원본 수정</h2>
            <ul className="flex flex-wrap gap-6">{site.map((d) => tile(d.id, d.title || OLD[channel], "한 장 그림", d.thumb ? <img src={d.thumb} alt="" className="max-h-52 max-w-full rounded-print object-contain shadow-object" /> : null, () => onSite(d)))}</ul>
          </section>
        )}
        {rows && !mine.length && !site.length && <p className="text-base text-muted">저장한 작업 없음</p>}
        {!connected && channel !== "reels" && (
          <div className="flex items-center gap-4">
            <p className="text-base">로그인하면 사이트에서 만든 것도 볼 수 있어요</p>
            <Plain className="border border-line" onClick={() => void window.studio.login()}>
              로그인
            </Plain>
          </div>
        )}
      </div>
    </Modal>
  );
}
