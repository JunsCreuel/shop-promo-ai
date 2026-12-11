"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Layer } from "../banner-editor/templates";
import { isPassed } from "../auto-banner/agent/arrows";
import { saveDesign } from "../auto-banner/designsClient";
import { openPhoto, type Msg, type Photo } from "./Talk";
import {
  KEEP_MS,
  forgetKept,
  pickUp,
  readKept,
  sig,
  toTalk,
  writeKept,
  type Kind,
  type Opened,
} from "./made";

type Work<T> = { msgs: Msg[]; chips: string[]; made: T; photos: Photo[] };

/**
 * 하던 카드뉴스 · 블로그 글을 저절로 저장하고, 화면을 다시 열면 이어 준다 (저장 모양은 made.ts). 돌려주는 것 = 새로 만들기.
 * asked = 첫말을 들고 온 화면이라 남은 것을 열지 않음. cover = 내 디자인 목록의 제목과 그림 (만든 것이 아직 없으면 null).
 * open 의 unsent = 답을 받기 전에 화면이 닫힌 말
 */
export function useKeep<T>(p: {
  kind: Kind;
  owner: string;
  opened: Opened<T> | null;
  asked: boolean;
  now: Work<T>;
  story: RefObject<string>;
  cover: () => Promise<{ title: string; thumb?: string } | null>;
  open: (w: Work<T>, unsent: Msg | null) => void;
}): () => Promise<void> {
  const latest = useRef(p);
  useEffect(() => {
    latest.current = p;
  });
  const [fresh] = useState(() => p.asked || isPassed(p.kind));
  const at = useRef({ on: false, id: "", savedAt: "", until: 0, sent: "", srcs: [] as string[] });
  // 저장은 한 줄로 (첫 저장이 끝나기 전에 또 저장하면 디자인이 둘이 된다)
  const line = useRef(Promise.resolve());

  async function saveNow() {
    const { kind, owner, now, story, cover } = latest.current;
    const s = at.current;
    if (!s.on || (now.msgs.length < 2 && !s.id)) return;
    const shots = () => now.photos.map((x, i) => ({ src: s.srcs[i] ?? x.src, sample: x.sample }));
    const keep = () =>
      writeKept(kind, {
        owner,
        until: s.until,
        id: s.id,
        savedAt: s.savedAt,
        sent: s.sent,
        msgs: now.msgs,
        chips: now.chips,
        story: story.current,
        made: now.made,
        photos: shots(),
      });
    await keep();
    const text = sig(now.made, now.msgs);
    const face = text === s.sent ? null : await cover();
    if (!face) return;
    // 대화(talk)는 서버가 손님 TALK_FROM 전이면 버린다
    const out = await saveDesign(s.id || null, {
      ...face,
      sizeId: kind,
      style: "",
      mode: kind,
      background: "#ffffff",
      layers: shots() as unknown as Layer[],
      meta: { made: JSON.stringify(now.made) },
      talk: toTalk(now.msgs),
    });
    if (!out) return;
    Object.assign(s, {
      id: out.id,
      savedAt: out.updatedAt,
      sent: text,
      srcs: out.layers.map((l, i) => (l as { src?: string }).src ?? now.photos[i].src),
    });
    await keep();
  }
  const save = () =>
    (line.current = line.current.then(saveNow).catch((e) => console.error("[keep]", e)));

  useEffect(() => {
    let live = true;
    void (async () => {
      const { kind, owner, opened, open, story } = latest.current;
      const w = pickUp(owner, fresh ? null : await readKept<T>(kind, owner), opened);
      const photos =
        w && (await Promise.all(w.photos.map((x) => openPhoto(x.src, x.sample))).catch(() => null));
      if (!live) return;
      const s = at.current;
      if (w && photos) {
        Object.assign(s, {
          id: w.id,
          savedAt: w.savedAt,
          until: w.until,
          sent: w.sent,
          srcs: w.photos.map((x) => x.src),
        });
        story.current = w.story;
        // 내 디자인에서 온 말은 사진 번호만 있어 말풍선 그림을 다시 붙인다
        const msgs = w.msgs.map((m) =>
          m.photos?.length || !m.pics?.length
            ? m
            : { ...m, photos: m.pics.flatMap((n) => (photos[n - 1] ? [photos[n - 1].thumb] : [])) },
        );
        const last = msgs[msgs.length - 1];
        const unsent = last.who === "me" ? last : null;
        open(
          { msgs: unsent ? msgs.slice(0, -1) : msgs, chips: w.chips, made: w.made, photos },
          unsent,
        );
      }
      // 들고 온 첫말(?q=)은 주소에서 뺀다 (새로 고치면 다시 처음부터가 되지 않게)
      if (fresh && window.location.search)
        window.history.replaceState(null, "", window.location.pathname);
      s.until ||= Date.now() + KEEP_MS;
      s.on = true;
    })();
    return () => {
      live = false;
      void save();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 열고 닫을 때 한 번
  }, []);

  const { msgs, made, photos } = p.now;
  useEffect(() => {
    const t = window.setTimeout(() => void save(), 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 내용이 바뀔 때만
  }, [msgs, made, photos]);

  return async () => {
    await save();
    at.current.on = false;
    await forgetKept(p.kind);
    window.location.assign(`/create/${p.kind}`);
  };
}
