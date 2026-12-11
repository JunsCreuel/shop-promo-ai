import "server-only";
import type { CustomerLook } from "@/components/auto-banner/fullEngine";
import { cookies } from "next/headers";
import { db } from "@/lib/firebase/admin";
import { CLIENT_COOKIE, CLIENT_ID } from "@/lib/clients/clients";
import { isTasteLook } from "./tasteLooks";
import {
  EMPTY_TASTE,
  addTastes,
  readTaste,
  tasteOpen,
  type ShopTaste,
  type TasteId,
} from "./tastes";

/**
 * 가게 취향 (서버 전용). shopTastes/{uid} = { picks, look, at }. 탈퇴하면 accountDeletion 이 지운다.
 * 관리자가 관리 가게를 골라 두었으면(쿠키) 그 가게 것 shopTastes/client_{id} — 관리자 계정 취향이 관리 가게끼리 섞이지 않게. 가게를 지우면 deleteClient 가 지운다
 */
const COL = "shopTastes";
type Owner = { uid: string; role?: string };

/** 취향 문서 이름: 관리자 + 고른 가게 = client_{id}, 그 밖에는 계정 uid */
export async function tasteDoc(user: Owner): Promise<string> {
  if (user.role !== "manager") return user.uid;
  const id = await cookies()
    .then((c) => c.get(CLIENT_COOKIE)?.value ?? "")
    .catch(() => "");
  return CLIENT_ID.test(id) ? `client_${id}` : user.uid;
}

export async function getTaste(user: Owner): Promise<ShopTaste> {
  if (!tasteOpen(user.role, new Date())) return EMPTY_TASTE;
  return readTaste(
    (
      await db
        .collection(COL)
        .doc(await tasteDoc(user))
        .get()
    ).data(),
    isTasteLook,
  );
}

async function change(user: Owner, next: (cur: ShopTaste) => ShopTaste): Promise<ShopTaste> {
  if (!tasteOpen(user.role, new Date())) return EMPTY_TASTE;
  const ref = db.collection(COL).doc(await tasteDoc(user));
  return db.runTransaction(async (tx) => {
    const taste = next(readTaste((await tx.get(ref)).data(), isTasteLook));
    if (taste.picks.length || taste.look) tx.set(ref, { ...taste, at: new Date().toISOString() });
    else tx.delete(ref);
    return taste;
  });
}

/** 수정 대화에서 알게 된 취향 */
export const keepPicks = (user: Owner, add: readonly TasteId[]) =>
  change(user, (t) => ({ ...t, picks: addTastes(t.picks, add) }));
/** 받은 시안의 디자인 */
export const keepLook = (user: Owner, look: CustomerLook) => change(user, (t) => ({ ...t, look }));
/** 사장님이 지움 */
export const dropTaste = (user: Owner, id: TasteId | "look") =>
  change(user, (t) =>
    id === "look" ? { ...t, look: null } : { ...t, picks: t.picks.filter((x) => x !== id) },
  );
