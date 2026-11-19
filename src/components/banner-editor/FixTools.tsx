"use client";

/**
 * 편집기 "고치기" (2026-11-19, 원본 크기로 나눈 디자인 = 맨 아래 배경 판 id "plate" 에서만):
 *   이것도 떼기 = 배경에서 누른 물건을 오려 새 레이어로, 그 자리는 메운다 (/api/auto/detach, 50크레딧)
 * 지우개(칠한 곳 지우고 메우기)는 2026-11-20 사용자 지시 "지우개는 없애고 오브제를 이동하는 정도로만"으로 뺐다
 * (지운 자리에 유리처럼 볼록한 흔적이 남았음, docs/compare/42-plate-ab.jpg).
 */
export type FixTool = "pick" | null;

/** 그림 위에 덮는 판: 떼기를 켜면 누른 자리를 원래 그림 좌표로 알려 준다 */
export function FixOverlay({ tool, w, h, scale, onPick }: { tool: FixTool; w: number; h: number; scale: number; onPick: (x: number, y: number) => void }) {
  if (!tool) return null;
  return (
    <div
      className="absolute inset-0 cursor-pointer touch-none"
      style={{ width: w * scale, height: h * scale }}
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onPick(((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h);
      }}
    />
  );
}
