import "server-only";
import { db } from "@/lib/firebase/admin";
import { EMPTY_PROFILE, mergedProfile, type ShopProfile } from "./types";

/** 가게 프로필 (서버 전용). shopProfiles/{uid} = { name, phone, address, at } */
const COL = "shopProfiles";

export async function getProfile(uid: string): Promise<ShopProfile> {
  const snap = await db.collection(COL).doc(uid).get();
  if (!snap.exists) return EMPTY_PROFILE;
  const d = snap.data() as Partial<ShopProfile>;
  return { name: d.name ?? "", phone: d.phone ?? "", address: d.address ?? "" };
}

export async function saveProfile(uid: string, p: ShopProfile): Promise<void> {
  await db
    .collection(COL)
    .doc(uid)
    .set({ ...p, at: new Date().toISOString() });
}

/**
 * 만들기에서 적은 가게 이름·전화·주소를 가게 정보에 남긴다 (P-018 B11 2026-11-28 팀장 점검: 마이페이지 가게 정보가 비어 있고 만들기와 이어지지 않았다).
 * 적은 칸만 덮어쓰고 빈 칸은 있던 값을 지우지 않는다. 다음 만들기는 /create 가 이 값을 미리 채운다
 */
export async function mergeProfile(uid: string, typed: Partial<ShopProfile>): Promise<void> {
  const cur = await getProfile(uid);
  const next = mergedProfile(cur, typed);
  if (next.name === cur.name && next.phone === cur.phone && next.address === cur.address) return;
  await saveProfile(uid, next);
}
