import type { Msg } from "./Talk";

/**
 * 대화로 만든 카드뉴스 · 블로그 글의 저장 모양 (2026-12-05 대표 "카드뉴스 블로그 저장").
 * 만든 것과 사진은 내 디자인에, 주고받은 말은 이 기기에만 7일 둔다 (개인정보처리방침 3조: 대화는 서버에 저장하지 않음).
 * 서버 화면과 브라우저 화면이 같이 쓴다.
 */
export type Kind = "cards" | "blog";
export type Shot = { src: string; sample?: boolean };
/** savedAt = 내 디자인에 마지막으로 저장된 때, made = 만든 것 */
export type Opened<T> = { id: string; savedAt: string; title: string; made: T; photos: Shot[] };
/** story = 처음 한 말 (다른 대화로 이어 갈 때), sent = 내 디자인에 저장된 made */
export type Kept<T> = { owner: string; until: number; id: string; savedAt: string; sent: string; msgs: Msg[]; chips: string[]; story: string; made: T; photos: Shot[] };

export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/** 내 디자인에 저장한 것 (예전 화면에서 만든 것이면 null) */
export function openedOf<T>(d: { id: string; title: string; updatedAt: string; layers: Record<string, unknown>[]; meta?: Record<string, unknown> } | null): Opened<T> | null {
  if (typeof d?.meta?.made !== "string") return null;
  const photos = d.layers.map((l): Shot => ({ src: String(l.src ?? ""), sample: l.sample === true }));
  return { id: d.id, savedAt: d.updatedAt, title: d.title, made: JSON.parse(d.meta.made) as T, photos };
}

/** 화면을 열 때 이어 갈 것. 내 디자인에서 열었으면 그것을 열되, 이 기기에 남은 대화가 같은 디자인이면 대화를 붙인다 */
export function pickUp<T>(owner: string, kept: Kept<T> | null, opened: Opened<T> | null, now = Date.now()): Kept<T> | null {
  if (!opened) return kept;
  const mine = kept?.id === opened.id ? kept : null;
  // 이 기기가 마지막으로 저장했으면 기기 것이 같거나 더 새것
  if (mine && mine.savedAt === opened.savedAt) return mine;
  const { title, ...design } = opened;
  return { owner, until: now + KEEP_MS, msgs: [{ who: "promo", text: "어떤 부분의 수정을 원하시나요?" }], chips: [], story: title, ...mine, ...design, sent: JSON.stringify(opened.made) };
}

// 사진이 커서 localStorage(약 5MB) 대신 Cache Storage 에 둔다
const BOX = "promo-talk";
const place = (kind: Kind) => `/keep/${kind}`;

export async function writeKept(kind: Kind, k: Kept<unknown>): Promise<void> {
  try {
    await (await caches.open(BOX)).put(place(kind), new Response(JSON.stringify(k)));
  } catch {
    // 보관함이 막혀 있으면 내 디자인에만 남는다
  }
}

/** 이 계정이 하던 것 (7일이 지났거나 다른 계정 것이면 지운다) */
export async function readKept<T>(kind: Kind, owner: string, now = Date.now()): Promise<Kept<T> | null> {
  try {
    const k = (await (await (await caches.open(BOX)).match(place(kind)))?.json()) as Kept<T> | undefined;
    if (!k) return null;
    if (k.owner === owner && k.until > now) return k;
    await forgetKept(kind);
  } catch {
    // 보관함이 막혀 있으면 새로 시작
  }
  return null;
}

/** 이 기기에 남은 대화 지우기 (id 를 주면 그 디자인일 때만) */
export async function forgetKept(kind?: Kind, id?: string): Promise<void> {
  try {
    if (!kind) return void (await caches.delete(BOX));
    const box = await caches.open(BOX);
    if (!id || ((await (await box.match(place(kind)))?.json()) as Kept<unknown> | undefined)?.id === id) await box.delete(place(kind));
  } catch {
    // 막혀 있으면 남은 것도 없다
  }
}
