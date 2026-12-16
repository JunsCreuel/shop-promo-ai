import type { Brief } from "@/lib/reels/brief";
import type { Habit, Shape } from "@/lib/reels/habit";
import type { LookInput, Seen } from "@/lib/reels/look";
import type { Reference } from "@/lib/reels/reference";
import type { Project } from "./project";

export type SitePage = "poster" | "cards" | "blog" | "designs";
export type ProjectRow = { id: string; name: string; updatedAt: string; cover: string; shop: string; shape: Shape | null };
export type Copied = { name: string; file?: string; error?: true };

/** preload.cjs 가 내주는 일 */
export type StudioApi = {
  list(): Promise<ProjectRow[]>;
  open(id: string): Promise<Project>;
  save(p: Project): Promise<void>;
  saveNow(p: Project): void;
  trash(id: string): Promise<void>;
  pick(id: string, kind: "media" | "music"): Promise<Copied[]>;
  drop(id: string, files: File[]): Promise<Copied[]>;
  exportVideo(name: string, data: Uint8Array): Promise<string | null>;
  showFile(file: string): Promise<void>;
  connected(): Promise<boolean>;
  login(): Promise<void>;
  logout(): Promise<void>;
  onAccount(fn: (ok: boolean) => void): () => void;
  showSite(page: SitePage, box: { x: number; y: number; width: number; height: number }): Promise<void>;
  hideSite(): Promise<void>;
  look(body: { brief: Brief; sources: LookInput[] }): Promise<{ seen?: Seen[]; won?: number; error?: string }>;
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
