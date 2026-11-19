/**
 * 만드는 과정 보여 주기 (2026-11-19 사용자 "사진을 생성하는 과정이 직관적으로 보였으면, 소비자를 남게 하는 요소가 될 수 있다").
 * 정해진 시간에 넘어가는 가짜 체크가 아니라, 화면이 실제로 받은 상태(분석 끝, 장마다 그림 도착·글자 검사 통과)로만 단계를 그린다.
 */
export type StepState = "done" | "doing" | "wait" | "fail";
export type Step = { id: string; label: string; state: StepState; sub?: Step[] };
export type SlotState = "loading" | "done" | "error";
export type MakeInput = {
  /** 사장님이 넣은 사진 장수 */
  photos: number;
  research: "loading" | "done" | "locked" | "error" | null;
  analyzing: boolean;
  analyzed: boolean;
  /** 분석이 실패함 (새 엔진은 분석이 있어야 그린다) */
  planFailed?: boolean;
  /** 장마다 기법 이름과 상태 (그리기 전이면 null) */
  slots: { name: string; state: SlotState }[] | null;
};

export function makeSteps(p: MakeInput): Step[] {
  const steps: Step[] = [{ id: "input", label: p.photos ? `적은 내용과 사진 ${p.photos}장을 받았어요` : "적은 내용을 받았어요", state: "done" }];
  if (p.research === "loading") steps.push({ id: "research", label: "주변 시세를 찾는 중", state: "doing" });
  else if (p.research === "done") steps.push({ id: "research", label: "주변 시세를 찾았어요", state: "done" });
  else if (p.research === "error") steps.push({ id: "research", label: "주변 시세를 찾지 못했어요", state: "fail" });
  steps.push(p.analyzed ? { id: "plan", label: "문구와 배치를 정했어요", state: "done" } : p.planFailed ? { id: "plan", label: "문구와 배치를 정하지 못했어요", state: "fail" } : p.analyzing ? { id: "plan", label: "문구와 배치를 정하는 중", state: "doing" } : { id: "plan", label: "문구와 배치 정하기", state: "wait" });
  if (!p.slots) {
    steps.push({ id: "draw", label: "디자인 그리기", state: "wait" });
    return steps;
  }
  const n = p.slots.length;
  const ok = p.slots.filter((s) => s.state === "done").length;
  const busy = p.slots.some((s) => s.state === "loading");
  const sub: Step[] = p.slots.map((s, i) => ({
    id: `slot${i}`,
    label: s.state === "done" ? `${s.name} · 완성 (글자 확인 끝)` : s.state === "loading" ? `${s.name} · 그리는 중` : `${s.name} · 다시 그려 주세요`,
    state: s.state === "done" ? "done" : s.state === "loading" ? "doing" : "fail",
  }));
  const label = busy ? `디자인 ${n}가지를 그리는 중 (${ok}/${n})` : ok === 0 ? "디자인을 그리지 못했어요" : ok < n ? `디자인 ${n}가지 중 ${ok}가지를 그렸어요` : `디자인 ${n}가지를 그렸어요`;
  steps.push({ id: "draw", label, state: busy ? "doing" : ok === 0 ? "fail" : "done", sub });
  return steps;
}

/** 걸린 시간 "0:12" · "1:05" */
export function elapsedLabel(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
