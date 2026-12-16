import { useEffect, useMemo, useState } from "react";
import { framesOf, hitsOf } from "@/components/reels/survey";
import { briefPost, factsOf } from "@/lib/reels/brief";
import type { EditPlan } from "@/lib/reels/edit";
import type { Habit, Shape, Wish } from "@/lib/reels/habit";
import { applySeen } from "@/lib/reels/look";
import { changesOf, planEdits, recommend, snapToBeats } from "@/lib/reels/planEdits";
import { isPicture, type Reference } from "@/lib/reels/reference";
import { chosen, mediaUrl, plainEdit } from "./project";
import type { Work } from "./useProject";

/** 초안 만들기 · 원본 분석 · 가게 의견 · 음악. 지금 편집은 담당자가 고를 때만 바꾼다 */
export function usePlanner({ project, change }: Work, active: boolean, connected: boolean, lost: readonly string[]) {
  const { id, brief, sources, focus } = project;
  const shop = brief.shop.trim();
  const [refs, setRefs] = useState<Reference[]>([]);
  const [habit, setHabit] = useState<Habit | null>(null);
  const [recent, setRecent] = useState<Shape[]>([]);
  const [looking, setLooking] = useState(false);
  const [look, setLook] = useState<{ bad: boolean; text: string } | null>(null);
  const [fresh, setFresh] = useState(false);
  const [changed, setChanged] = useState<Record<string, string[]> | null>(null);
  const [memoed, setMemoed] = useState(false);
  const [note, setNote] = useState("");
  // 참고 영상을 고치고 돌아오면 다시 읽는다
  useEffect(() => {
    if (active) void window.studio.refs().then((all) => setRefs(all.filter((r) => !isPicture(r))));
  }, [active]);
  useEffect(() => {
    let alive = true;
    void window.studio.habit(shop).then((h) => alive && setHabit(h));
    void window.studio.list().then((rows) => {
      const same = rows.filter((r) => r.id !== id && shop && r.shop.trim() === shop).flatMap((r) => (r.shape ? [r.shape] : []));
      if (alive) setRecent(same.slice(0, 3));
    });
    return () => void (alive = false);
  }, [shop, id]);

  const using = useMemo(() => sources.filter((s) => !s.off), [sources]);
  // 적힌 조건이 없으면 자막에 쓸 사실이 없다: 자료 차례대로 놓은 초안만
  const told = Boolean(factsOf(brief).product || factsOf(brief).price);
  const plan = (h: Habit | null) => {
    const p = planEdits({ brief, sources: using, refs, habit: h ?? undefined, focus });
    const beats = project.music?.beats;
    return { ...p, plans: !told ? [] : beats ? p.plans.map((e) => snapToBeats(e, beats)) : p.plans };
  };
  const planned = useMemo(() => {
    const p = planEdits({ brief, sources: using, refs, habit: habit ?? undefined, focus });
    return told ? p : { ...p, plans: [] };
  }, [brief, using, refs, habit, focus, told]);

  function makePlans(h: Habit | null = habit) {
    const next = plan(h).plans;
    const nameOf = (one: string) => {
      const s = sources.find((x) => x.id === one);
      return s ? s.shows || s.name : "";
    };
    const before = new Map(project.plans.map((p) => [p.id, p]));
    setChanged(before.size ? Object.fromEntries(next.map((e) => [e.id, changesOf(before.get(e.id) ?? e, e, nameOf)])) : null);
    setFresh(false);
    change((p) => ({ ...p, plans: next }));
  }
  /** 처음 여는 릴스 초안 하나 */
  function first() {
    const made = plan(habit);
    const best = recommend(made);
    const edit: EditPlan = made.plans.find((p) => p.id === best) ?? made.plans[0] ?? plainEdit(chosen(project));
    change((p) => ({ ...p, plans: made.plans, edit, post: p.post || briefPost(p.brief) }));
  }
  async function keepHabit(wishes: Wish[], text: string): Promise<Habit> {
    const next: Habit = { shop, log: [...(habit?.log ?? []), { at: new Date().toISOString(), plan: "", wishes, note: text.trim() }] };
    setHabit(next);
    await window.studio.saveHabit(next);
    return next;
  }
  async function analyse() {
    if (!connected) return setLook({ bad: true, text: "로그인이 필요해요. 처음 화면에서 로그인해 주세요." });
    setLook(null);
    setLooking(true);
    try {
      const input = [];
      for (const s of using) input.push({ id: s.id, kind: s.kind, length: s.length, frames: await framesOf(mediaUrl(id, s.id), s) });
      const r = await window.studio.look({ brief, sources: input });
      const { seen } = r;
      if (!seen) return setLook({ bad: true, text: r.error ?? "자료를 분석하지 못했어요. 다시 눌러 주세요." });
      change((p) => ({
        ...p,
        sources: p.sources.map((s) => {
          const o = seen.find((x) => x.id === s.id);
          return o ? applySeen(s, o) : s;
        }),
      }));
      setFresh(project.edit !== null && told);
      const kept = using.filter((s) => s.hand?.length).length;
      setLook({ bad: false, text: [r.won !== undefined ? `분석 원가 ${r.won}원` : "분석 끝", kept ? `직접 고친 자료 ${kept}개는 그 값 유지` : ""].filter(Boolean).join(" · ") });
    } catch {
      setLook({ bad: true, text: "자료를 분석하지 못했어요. 다시 눌러 주세요." });
    } finally {
      setLooking(false);
    }
  }
  async function addMusic(): Promise<boolean> {
    const [m] = await window.studio.pick(id, "music");
    if (!m) return false;
    const beats = m.file ? await hitsOf(mediaUrl(id, m.file)) : null;
    if (!m.file || !beats) {
      setNote(`소리를 읽지 못했어요: ${m.name}`);
      return false;
    }
    setNote("");
    change({ music: { file: m.file, name: m.name, volume: 0.6, beats, under: true } });
    return true;
  }
  return {
    planned,
    recent,
    looking,
    look,
    fresh,
    changed,
    memoed,
    note,
    lost,
    makePlans: () => makePlans(),
    first,
    analyse,
    addMusic,
    keep: () => setFresh(false),
    again: async (wishes: Wish[]) => makePlans(wishes.length ? await keepHabit(wishes, "") : habit),
    memo: async (text: string) => {
      await keepHabit([], text);
      setMemoed(true);
    },
  };
}
export type Planner = ReturnType<typeof usePlanner>;
