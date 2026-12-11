import "server-only";
import { z } from "zod";
import { db } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/utils/time";
import { CONSENT_VERSIONS, type ConsentKind } from "./consents";

/**
 * 가입 동의 기록 (서버 전용).
 * userConsents/{uid} = { terms: {agreed, version, at}, privacy: {...}, marketing: {...} }
 *
 * users 문서(AppUser)에 동의 필드가 없어서 따로 둔다. (Foundation 에 COLLECTIONS.userConsents 로 옮겨 달라고 요청함)
 * 브라우저는 이 문서를 읽거나 쓸 수 없다 (firestore.rules 전부 거부).
 */
const CONSENT_COLLECTION = "userConsents";

const consentEntrySchema = z.object({
  agreed: z.boolean(),
  version: z.string(),
  /** 동의(또는 거부)한 시각 ISO */
  at: z.string(),
});

export const userConsentsSchema = z.object({
  terms: consentEntrySchema,
  privacy: consentEntrySchema,
  marketing: consentEntrySchema,
});
export type UserConsents = z.infer<typeof userConsentsSchema>;

export function buildConsents(
  choices: Record<ConsentKind, boolean>,
  at: string = nowIso(),
): UserConsents {
  return {
    terms: { agreed: choices.terms, version: CONSENT_VERSIONS.terms, at },
    privacy: { agreed: choices.privacy, version: CONSENT_VERSIONS.privacy, at },
    marketing: { agreed: choices.marketing, version: CONSENT_VERSIONS.marketing, at },
  };
}

export async function saveConsents(uid: string, consents: UserConsents): Promise<void> {
  await db.collection(CONSENT_COLLECTION).doc(uid).set(userConsentsSchema.parse(consents));
}

export async function getConsents(uid: string): Promise<UserConsents | null> {
  const snap = await db.collection(CONSENT_COLLECTION).doc(uid).get();
  if (!snap.exists) return null;
  const parsed = userConsentsSchema.safeParse(snap.data());
  return parsed.success ? parsed.data : null;
}

/** 필수 동의(이용약관·개인정보)를 모두 했는지 */
export async function hasRequiredConsents(uid: string): Promise<boolean> {
  const consents = await getConsents(uid);
  return Boolean(consents?.terms.agreed && consents.privacy.agreed);
}

export async function deleteConsents(uid: string): Promise<void> {
  await db.collection(CONSENT_COLLECTION).doc(uid).delete();
}
