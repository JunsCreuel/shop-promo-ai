import type { Msg } from "./Talk";

/**
 * 대화로 만든 카드뉴스 · 블로그 글의 저장 모양 (2026-12-05 대표 "카드뉴스 블로그 저장").
 * 만든 것과 사진은 내 디자인에. 주고받은 말은 이 기기에 7일 + 만든 것이 있으면 내 디자인에 같이
 * (2026-12-07 대표 "대화기록이 계속 남아있게" → "추천대로": 디자인과 같이 두고 같이 지움, 손님은 TALK_FROM 부터).
 * 서버 화면과 브라우저 화면이 같이 쓴다.
 */
export type Kind = "cards" | "blog";
export type Shot = { src: string; sample?: boolean };
/** 내 디자인에 두는 말 한 마디. pics = 같이 올린 사진 번호 (1부터) */
export type Said = { who: "me" | "promo"; text: string; pics?: number[] };
/** savedAt = 내 디자인에 마지막으로 저장된 때, made = 만든 것 */
export type Opened<T> = {
  id: string;
  savedAt: string;
  title: string;
  made: T;
  photos: Shot[];
  talk: Said[];
};
/** story = 처음 한 말 (다른 대화로 이어 갈 때), sent = 내 디자인에 저장된 것 (sig) */
export type Kept<T> = {
  owner: string;
  until: number;
  id: string;
  savedAt: string;
  sent: string;
  msgs: Msg[];
  chips: string[];
  story: string;
  made: T;
  photos: Shot[];
};

export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
export const TALK_MAX = 200;
export const SAID_MAX = 1500;

/** 대화 기록을 내 디자인에 두기 시작하는 날 (개인정보처리방침 제16조: 시행 7일 전 공고 — 2026-12-07 공고). 관리자는 바로 */
export const TALK_FROM = "2026-12-14";
export const talkKept = (role: string | undefined, now: Date) =>
  role === "manager" || now.getTime() >= Date.parse(`${TALK_FROM}T00:00:00+09:00`);

/** 내 디자인에 둘 말 (사진 그림은 빼고 번호만, 최근 TALK_MAX 마디) */
export const toTalk = (msgs: readonly Msg[]): Said[] =>
  msgs
    .slice(-TALK_MAX)
    .map(({ who, text, pics }) => ({
      who,
      text: text.slice(0, SAID_MAX),
      ...(pics?.length ? { pics } : {}),
    }));
/** 내 디자인에 저장할 것이 바뀌었는지 볼 표시 */
export const sig = (made: unknown, msgs: readonly Msg[]) => JSON.stringify([made, toTalk(msgs)]);

/** 내 디자인에 저장한 것 (예전 화면에서 만든 것이면 null) */
export function openedOf<T>(
  d: {
    id: string;
    title: string;
    updatedAt: string;
    layers: Record<string, unknown>[];
    meta?: Record<string, unknown>;
    talk?: unknown;
  } | null,
): Opened<T> | null {
  if (typeof d?.meta?.made !== "string") return null;
  const photos = d.layers.map((l): Shot => ({
    src: String(l.src ?? ""),
    sample: l.sample === true,
  }));
  const talk = (Array.isArray(d.talk) ? d.talk : []).flatMap((m: Partial<Said>): Said[] =>
    (m.who === "me" || m.who === "promo") && typeof m.text === "string"
      ? [
          {
            who: m.who,
            text: m.text,
            ...(Array.isArray(m.pics) ? { pics: m.pics.filter(Number.isInteger) } : {}),
          },
        ]
      : [],
  );
  return {
    id: d.id,
    savedAt: d.updatedAt,
    title: d.title,
    made: JSON.parse(d.meta.made) as T,
    photos,
    talk,
  };
}

/** 화면을 열 때 이어 갈 것. 내 디자인에서 열었으면 그것을 열되, 이 기기에 남은 대화가 같은 디자인이면 대화를 붙인다 */
export function pickUp<T>(
  owner: string,
  kept: Kept<T> | null,
  opened: Opened<T> | null,
  now = Date.now(),
): Kept<T> | null {
  if (!opened) return kept;
  const mine = kept?.id === opened.id ? kept : null;
  // 이 기기가 마지막으로 저장했으면 기기 것이 같거나 더 새것
  if (mine && mine.savedAt === opened.savedAt) return mine;
  const { title, talk, ...design } = opened;
  // 내 디자인의 대화가 더 새것 (다른 기기에서 이어 말했거나 이 기기 보관함이 지워짐). 없으면(손님 TALK_FROM 전) 이 기기 대화
  const msgs = talk.length
    ? talk
    : (mine?.msgs ?? [{ who: "promo", text: "어떤 부분의 수정을 원하시나요?" }]);
  const story =
    mine?.story ||
    talk
      .filter((m) => m.who === "me")
      .slice(0, 3)
      .map((m) => m.text)
      .join("\n") ||
    title;
  return {
    owner,
    until: now + KEEP_MS,
    chips: [],
    ...mine,
    ...design,
    msgs,
    story,
    sent: sig(opened.made, msgs),
  };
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
export async function readKept<T>(
  kind: Kind,
  owner: string,
  now = Date.now(),
): Promise<Kept<T> | null> {
  try {
    const k = (await (await (await caches.open(BOX)).match(place(kind)))?.json()) as
      Kept<T> | undefined;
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
    if (
      !id ||
      ((await (await box.match(place(kind)))?.json()) as Kept<unknown> | undefined)?.id === id
    )
      await box.delete(place(kind));
  } catch {
    // 막혀 있으면 남은 것도 없다
  }
}
