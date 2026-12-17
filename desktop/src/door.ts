import { lanesOf, leftOrder } from "./roomDrafts";
import { hasStory, type ChannelId, type Project } from "./project";
import type { Spot } from "./spot";
import type { SiteDesign, SiteWant } from "./studio";

/** 처음 열 자리: 수정 요청이나 디자인 하나 */
export type Door = { ask?: string; design?: SiteDesign; /** 만들려고 고른 것 */ make?: ChannelId; /** 자료부터: 끌어 놓은 파일, 비었으면 파일 고르기 창 */ get?: File[]; /** 열어 둔 채 나갔던 대화 */ chats?: SiteWant[] };

export const channelOf = (d: SiteDesign): Exclude<ChannelId, "reels"> => (d.mode === "cards" || d.mode === "blog" ? d.mode : "poster");
export const wantOf = (work: string, d: SiteDesign): SiteWant => ({ key: `design-${d.id}`, page: channelOf(d), work, design: d.id });
/** 자료 없이 여는 새 포스터 대화. 아무 말도 먼저 보내지 않는다 */
export const blankChat = (work: string): SiteWant => ({ key: `poster-${crypto.randomUUID()}`, page: "poster", work });
/** 처음 보일 사이트 화면들과 자리 */
export function openAt(id: string, start: Project, door: Door, spot: Spot): { wants: SiteWant[]; at: string } {
  const chats = door.chats ?? [];
  const on = (w: SiteWant) => ({ wants: [...chats.filter((c) => c.key !== w.key), w], at: w.key });
  if (door.design) return on(wantOf(id, door.design));
  if (door.make === "poster" && !hasStory(start)) return on(blankChat(id));
  const free = !door.ask && !door.make;
  if (free && spot.stage === "site") {
    // 사이트 결과물을 보다가 나갔으면 그 디자인으로, 대화하던 중이면 그 대화로
    if (spot.design && spot.page) return on({ key: `design-${spot.design}`, page: spot.page, work: id, design: spot.design });
    const chat = chats.findLast((c) => c.page === spot.page);
    if (chat) return on(chat);
    const lane = spot.page === "poster" && lanesOf(start).at(-1);
    if (lane) return on({ key: lane.key, page: "poster", work: id });
    if (spot.page === "poster" && ((!hasStory(start) && !start.poster && !start.edit) || leftOrder(start))) return on(blankChat(id));
  }
  const at = start.poster && !door.ask && (spot.stage === "poster" || (!start.edit && spot.stage !== "originals")) ? "poster" : start.edit && (door.ask || spot.stage !== "originals") ? "reel" : "originals";
  return { wants: chats, at };
}
