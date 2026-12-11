import type { ResultKind, ResultPlan } from "./resultPlan";

/**
 * 추가 구매 제안 (대화 에이전트 3단계, 2026-12-03 대표 "추가 구매 제안도 진행해"): 시안을 받거나 고친 뒤 PROMO 가 먼저 하나만 권한다.
 * 권하는 것도 손님 말에서 나온 할 일과 같은 ResultPlan 이라 카드 · 버튼 이름 · 비용 · 그리기를 그대로 쓴다 (누르기 전엔 그리지도 빼지도 않음).
 * 순서 = 그 홍보물에 맞는 것부터: 인쇄물은 인쇄용 고화질 → 다른 크기 → 다른 시안.
 */
const PRINT_SIZE_IDS: readonly string[] = ["a2"];

const offer = (kind: ResultKind, reply: string, size = ""): ResultPlan => ({
  kind,
  reply,
  changes: [],
  add: [],
  instruction: "",
  size,
});

export function nextOffer(q: {
  sizeId: string;
  aspect: string;
  /** 아직 안 만든 다른 크기 */
  sizes: readonly string[];
  /** 다른 시안을 더 만들 수 있나 */
  canMore: boolean;
  /** 이미 권했거나 답한 것 */
  off: readonly ResultKind[];
}): ResultPlan | null {
  const feed = q.aspect === "1:1" || q.aspect === "4:5";
  const size = feed ? "9:16" : "4:5";
  const all: (ResultPlan | false)[] = [
    PRINT_SIZE_IDS.includes(q.sizeId) && offer("print", "인쇄용 고화질 제작을 원하시나요?"),
    q.sizes.includes(size) &&
      offer(
        "size",
        feed ? "스토리 크기 제작을 원하시나요?" : "인스타 크기 제작을 원하시나요?",
        size,
      ),
    q.canMore && offer("more", "다른 시안 제작을 원하시나요?"),
  ];
  return all.find((p): p is ResultPlan => p !== false && !q.off.includes(p.kind)) ?? null;
}
