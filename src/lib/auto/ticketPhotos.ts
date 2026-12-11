import "server-only";
import { bucket, db } from "@/lib/firebase/admin";
import { ticketPhotoPath, usableTicket, type PhotoTicket } from "./ticketPhotoNames";

/**
 * P-008 R2 이어서 하기 (2026-11-25 팀장 결정: 차감 시점은 그대로, 대신 이어서 하기): 사진 먼저로 그린 사진 2장을 쿠폰(7일)에 저장해 두고,
 * 새로고침·나갔다 온 뒤 같은 쿠폰으로 사진을 다시 부르면 그것을 돌려준다 — 다시 그리지 않고(원가 0) 쿠폰 사진 한 벌도 또 쓰지 않는다.
 * 저장 자리 = Storage tickets/{uid}/{ticket}/photo-N.jpg, 쿠폰 문서 photos 에 자리 이름. 쿠폰이 끝나면 쓰지 않고, 파일은 7일 뒤 지운다 (security/retention.ts).
 */
const TICKETS = "creditTickets";

export async function saveTicketPhotos(
  uid: string,
  ticketId: string,
  photos: (string | null)[],
): Promise<void> {
  const names = await Promise.all(
    photos.slice(0, 4).map(async (p, i) => {
      const m = p ? /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(p) : null;
      if (!m) return null;
      const path = ticketPhotoPath(uid, ticketId, i);
      await bucket
        .file(path)
        .save(Buffer.from(m[1], "base64"), {
          contentType: "image/jpeg",
          resumable: false,
          metadata: { cacheControl: "private, max-age=604800" },
        });
      return path;
    }),
  );
  await db.collection(TICKETS).doc(ticketId).update({ photos: names });
}

/** 저장해 둔 사진 (data URL, 못 쓴 칸은 null). 쿠폰이 내 것·기한 안이 아니거나 저장한 게 없으면 null */
export async function loadTicketPhotos(
  uid: string,
  ticketId: string | undefined,
): Promise<(string | null)[] | null> {
  if (!ticketId) return null;
  const t = (await db.collection(TICKETS).doc(ticketId).get()).data() as PhotoTicket | undefined;
  if (!usableTicket(t, uid, Date.now()) || !t?.photos?.some(Boolean)) return null;
  const out = await Promise.all(
    t.photos.map(async (path, i) => {
      if (!path || path !== ticketPhotoPath(uid, ticketId, i)) return null;
      const [buf] = await bucket
        .file(path)
        .download()
        .catch(() => [null] as const);
      return buf ? `data:image/jpeg;base64,${buf.toString("base64")}` : null;
    }),
  );
  return out.some(Boolean) ? out : null;
}
