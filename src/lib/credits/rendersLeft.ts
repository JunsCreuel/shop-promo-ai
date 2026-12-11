/**
 * 새 홍보물 쿠폰의 남은 칸 수 (P-008 R3 2026-11-25): 쿠폰 칸이 0 이면 "다시 만들기" · "같은 내용으로 다시 만들기" · "다른 시안 2개"가
 * 표시 없이 150씩 빠졌다 → 서버가 응답마다 남은 칸 수를 실어 화면이 누르기 전에 "1번 사용"을 붙인다. 내 쿠폰·기한 안·새 홍보물용(full)만 센다.
 */
export type RenderTicket = {
  uid?: string;
  rendersLeft?: number;
  use?: "full" | "blog";
  expiresAt?: number;
};

export function rendersLeftOf(t: RenderTicket | undefined, uid: string, now: number): number {
  if (!t || t.uid !== uid || (t.expiresAt ?? 0) < now || (t.use ?? "full") !== "full") return 0;
  return typeof t.rendersLeft === "number" && t.rendersLeft > 0 ? Math.floor(t.rendersLeft) : 0;
}
