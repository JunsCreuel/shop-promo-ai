import "server-only";
import { db } from "@/lib/firebase/admin";
import { EMPTY_PROFILE, type ShopProfile } from "./types";

/** 가게 프로필 (서버 전용). shopProfiles/{uid} = { name, phone, address, at } */
const COL = "shopProfiles";

export async function getProfile(uid: string): Promise<ShopProfile> {
  const snap = await db.collection(COL).doc(uid).get();
  if (!snap.exists) return EMPTY_PROFILE;
  const d = snap.data() as Partial<ShopProfile>;
  return { name: d.name ?? "", phone: d.phone ?? "", address: d.address ?? "" };
}

export async function saveProfile(uid: string, p: ShopProfile): Promise<void> {
  await db.collection(COL).doc(uid).set({ ...p, at: new Date().toISOString() });
}
