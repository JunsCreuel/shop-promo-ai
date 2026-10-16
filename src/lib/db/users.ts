import "server-only";
import { appUserSchema, type AppUser, type UserRole } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { usersCol } from "./collections";
import { omitKeys, parseWith } from "./parse";

/** users/{uid} 저장소 */

export async function getUser(uid: string): Promise<AppUser | null> {
  const snap = await usersCol().doc(uid).get();
  if (!snap.exists) return null;
  return parseWith(appUserSchema, { ...snap.data(), uid: snap.id }, `users/${uid}`);
}

export interface NewUserInput {
  uid: string;
  role: UserRole;
  name?: string;
  email?: string;
  phone?: string;
}

/**
 * users 문서를 만든다. 이미 있으면 그대로 두고 기존 문서를 돌려준다.
 * (같은 사람이 로그인을 두 번 눌러도 안전)
 */
export async function createUserIfMissing(input: NewUserInput): Promise<AppUser> {
  const ref = usersCol().doc(input.uid);
  const user = parseWith(appUserSchema, { ...input, createdAt: nowIso() }, `users/${input.uid}`);
  try {
    await ref.create(omitKeys(user, ["uid"]));
    return user;
  } catch (err) {
    // 이미 있으면(ALREADY_EXISTS = 6) 기존 문서를 읽어 돌려준다.
    if ((err as { code?: number }).code === 6) {
      const existing = await getUser(input.uid);
      if (existing) return existing;
    }
    throw err;
  }
}

/** users 문서를 통째로 저장한다 (seed 용). */
export async function setUser(user: AppUser): Promise<void> {
  const parsed = parseWith(appUserSchema, user, `users/${user.uid}`);
  await usersCol().doc(user.uid).set(omitKeys(parsed, ["uid"]));
}

export async function updateUser(
  uid: string,
  patch: Partial<Pick<AppUser, "name" | "phone" | "role">>,
): Promise<void> {
  await usersCol().doc(uid).update(patch);
}

export async function listUsersByRole(role: UserRole): Promise<AppUser[]> {
  const snap = await usersCol().where("role", "==", role).get();
  return snap.docs.map((d) => parseWith(appUserSchema, { ...d.data(), uid: d.id }, `users/${d.id}`));
}
