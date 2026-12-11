/**
 * P-008 R2 이어서 하기 (2026-11-25): 사진 먼저 사진을 새 홍보물 쿠폰에 저장해 두는 자리와, 다시 줄 수 있는 쿠폰인지 (순수 함수, ticketPhotos.ts 가 씀).
 */
const TICKET_ID = /^[A-Za-z0-9_-]{10,40}$/;
const UID = /^[A-Za-z0-9_-]{1,128}$/;

export function ticketPhotoPath(uid: string, ticketId: string, i: number): string {
  if (!UID.test(uid) || !TICKET_ID.test(ticketId) || !Number.isInteger(i) || i < 0 || i > 3)
    throw new Error("ticket-photo-path");
  return `tickets/${uid}/${ticketId}/photo-${i}.jpg`;
}

export type PhotoTicket = {
  uid?: string;
  expiresAt?: number;
  use?: "full" | "blog";
  photos?: (string | null)[];
};

/** 내 쿠폰이고 기한 안이고 새 홍보물(full) 쿠폰이면 저장한 사진을 다시 줄 수 있다 */
export function usableTicket(t: PhotoTicket | undefined, uid: string, now: number): boolean {
  return Boolean(t && t.uid === uid && (t.expiresAt ?? 0) >= now && (t.use ?? "full") === "full");
}
