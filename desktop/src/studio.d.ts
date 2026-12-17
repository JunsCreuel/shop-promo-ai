import type { BridgeCommand, BridgeState } from "@/lib/studio/bridge";
import type { OutId } from "@/lib/poster/poster";
import type { Brief } from "@/lib/reels/brief";
import type { Habit, Shape } from "@/lib/reels/habit";
import type { LookInput, Seen } from "@/lib/reels/look";
import type { Reference } from "@/lib/reels/reference";
import type { ReviewMeta, ReviewNews } from "@/lib/reviews/review";
import type { ChannelId, Project } from "./project";

export type SitePage = "poster" | "cards" | "blog" | "designs";
/** 원본 파일의 한 화면 */
export type Frame = { file: string; at: number };
export type MediaItem = { id: string; name: string; kind: "photo" | "video"; thumb: string; shows: string };
export type ProjectRow = {
  id: string;
  name: string;
  updatedAt: string;
  cover: string;
  shop: string;
  until: string;
  channels: ChannelId[];
  /** 사이트 대화로 만들기를 시작함 */
  chat: boolean;
  /** 가게에 대해 확인한 정보 */
  about: Pick<Brief, "industry" | "address" | "hours" | "contact">;
  /** 아직 처리하지 않은 수정 요청 수와 먼저 볼 셋 */
  asks: number;
  open: { id: string; text: string; at: number | null; frame: Frame | null }[];
  frame: Frame | null;
  media: MediaItem[];
  /** 편집하던 릴스가 있음 */
  reel: boolean;
  /** 릴스 길이 (초) */
  seconds: number;
  poster: { band: string; saves: { n: number; out: OutId; at: string; thumb: string }[] } | null;
  /** 사이트가 그린 마지막 포스터 시안 */
  draft: { n: number; file: string } | null;
  /** 알릴 내용의 앞부분 */
  words: string;
  version: { n: number; ok: boolean } | null;
  /** 사장님 검토 링크를 만든 시안이 있는지 */
  linked: boolean;
  shape: Shape | null;
};
/** 사이트 화면 하나. key 가 같으면 다시 열지 않는다 */
export type SiteWant = { key: string; page: SitePage; work?: string; design?: string; /** 만들기 대화에 건넬 첫말과 사진 */ first?: { text: string; photos: string[] }; again?: boolean };
export type SiteNow = { key: string; work: string; /** 포스터 화면이 알려 온 제작 상태 */ room: BridgeState | null; state: "idle" | "loading" | "ready" | "failed" | /** 제작 화면을 쓸 수 없는 계정 */ "denied"; /** 그 화면에 열린 저장한 디자인 */ design: string; /** 담당자가 그 화면에서 누르거나 적음 */ used: boolean };
export type SiteDesign = { id: string; title: string; mode: string; thumb: string | null; updatedAt: string; /** 만든 홍보 건 */ work?: string | null };
export type Copied = { name: string; file?: string; error?: true };

/** preload.cjs 가 내주는 일 */
export type StudioApi = {
  list(): Promise<ProjectRow[]>;
  open(id: string): Promise<Project>;
  /** rev = 수정 번호 (예전 번호가 늦게 오면 쓰지 않는다) */
  save(p: Project, rev: number): Promise<void>;
  /** 기다리지 않고 바로 저장. 못 썼으면 false */
  saveNow(p: Project, rev: number): boolean;
  /** 고른 폴더에 원본까지 통째로. 취소하면 null */
  saveCopy(p: Project): Promise<string | null>;
  /** 사본 폴더를 새 작업으로. 새 작업 id */
  bring(): Promise<string | null>;
  copy(id: string): Promise<string>;
  trash(id: string): Promise<void>;
  pick(id: string, kind: "media" | "music"): Promise<Copied[]>;
  drop(id: string, files: File[]): Promise<Copied[]>;
  /** 다른 작업의 자료를 이 작업으로 복사. 고른 차례대로 새 파일 이름, 못 옮긴 것은 빈 글 */
  take(id: string, picked: { work: string; file: string }[]): Promise<string[]>;
  /** 작업자가 보낸 파일 고르기 (그림 · PDF · 디자인 파일) */
  pickBack(id: string): Promise<Copied[]>;
  /** 올리다 만 파일 치우기 */
  dropBack(id: string, files: string[]): Promise<void>;
  /** 작업자에게 건넬 폴더 만들기. 만든 폴더, 취소하면 null */
  savePack(id: string, name: string, pack: { text: string; files: { file: string; name: string }[]; /** 요청 번호를 찍은 시안 */ marked?: Uint8Array }): Promise<string | null>;
  saveBack(id: string, file: string, name: string): Promise<string | null>;
  exportVideo(name: string, data: Uint8Array): Promise<string | null>;
  /** 저장할 자리를 고르고 쓴다. 취소하면 null */
  exportPoster(name: string, data: Uint8Array, kind: "pdf" | "jpg"): Promise<string | null>;
  showFile(file: string): Promise<void>;
  connected(): Promise<boolean>;
  login(): Promise<void>;
  logout(): Promise<void>;
  onAccount(fn: (ok: boolean) => void): () => void;
  /** box 가 없으면 보이지 않게 열어 두기만 한다 */
  showSite(want: SiteWant, box: { x: number; y: number; width: number; height: number } | null): Promise<void>;
  /** still 이면 치우기 전 모습을 그림으로 준다 */
  hideSite(still?: boolean): Promise<string>;
  onSite(fn: (now: SiteNow) => void): () => void;
  /** 포스터 대화에 시키는 일. 그 화면이 열려 있지 않으면 false */
  doSite(key: string, cmd: BridgeCommand): Promise<boolean>;
  /** 사이트에 저장된 시안 그림을 작업 폴더로. 새 파일 이름 */
  draft(work: string, src: string): Promise<string>;
  /** 포스터 화면에서는 창을 더 좁힐 수 있다 */
  narrow(on: boolean): Promise<void>;
  /** 그 작업에서 열어 둔, 아직 디자인이 없는 대화들 */
  chats(work: string): Promise<SiteWant[]>;
  /** work 가 빈 글이면 모두. 로그인 전이거나 읽지 못하면 null */
  designs(work: string): Promise<SiteDesign[] | null>;
  look(body: { brief: Brief; sources: LookInput[] }): Promise<{ seen?: Seen[]; won?: number; error?: string }>;
  /** 시안의 검토 링크. login = 로그인하면 만들 수 있음 */
  makeReview(meta: ReviewMeta, video: Uint8Array): Promise<{ link?: string; error?: string; login?: boolean }>;
  /** 홍보 건마다 사장님이 남긴 답. 로그인 전이거나 읽지 못하면 null */
  reviewNews(works: string[]): Promise<ReviewNews[] | null>;
  refs(): Promise<Reference[]>;
  saveRef(r: Reference): Promise<void>;
  trashRef(id: string): Promise<void>;
  pickRef(id: string): Promise<Copied[]>;
  habit(shop: string): Promise<Habit | null>;
  saveHabit(h: Habit): Promise<void>;
};

declare global {
  interface Window {
    studio: StudioApi;
  }
}
