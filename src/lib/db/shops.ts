import "server-only";
import { shopSchema, type NewShopInput, type Shop, type ShopUpdate } from "@/lib/types";
import { db } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/utils/time";
import { shopDoc, shopsCol, slugsCol } from "./collections";
import { omitKeys, parseWith, withoutUndefined } from "./parse";
import { clearStaleConditionsShort, stripProtectedShopKeys } from "./shopRules";
import { validateSlug } from "./slugs";

/** shops/{shopId} 저장소 */

function toShop(id: string, data: unknown): Shop {
  return parseWith(shopSchema, { ...(data as object), id }, `shops/${id}`);
}

export async function getShop(shopId: string): Promise<Shop | null> {
  const snap = await shopDoc(shopId).get();
  return snap.exists ? toShop(snap.id, snap.data()) : null;
}

/** 원장님의 가게 (첫 버전은 원장님 한 명에 가게 하나). */
export async function getShopByOwnerUid(ownerUid: string): Promise<Shop | null> {
  const snap = await shopsCol().where("ownerUid", "==", ownerUid).limit(1).get();
  const doc = snap.docs[0];
  return doc ? toShop(doc.id, doc.data()) : null;
}

/** 가게 주소(slug)로 찾기. 손님용 페이지 /s/[slug] 에서 쓴다. */
export async function getShopBySlug(slug: string): Promise<Shop | null> {
  const slugSnap = await slugsCol().doc(slug).get();
  const shopId = slugSnap.exists ? (slugSnap.data()?.shopId as string | undefined) : undefined;
  return shopId ? getShop(shopId) : null;
}

/** 전체 가게 목록 (매니저 화면). 최근에 만든 순. */
export async function listShops(options: { limit?: number } = {}): Promise<Shop[]> {
  const snap = await shopsCol()
    .orderBy("createdAt", "desc")
    .limit(options.limit ?? 200)
    .get();
  return snap.docs.map((d) => toShop(d.id, d.data()));
}

/** 새 가게를 만든다. id 를 정하지 않으면 자동 id. */
export async function createShop(input: NewShopInput, options: { id?: string } = {}): Promise<Shop> {
  const ref = options.id ? shopDoc(options.id) : shopsCol().doc();
  const now = nowIso();
  const shop = toShop(ref.id, { ...input, slug: null, status: "draft", createdAt: now, updatedAt: now });
  await ref.create(omitKeys(shop, ["id"]));
  return shop;
}

/**
 * 가게 정보 수정. 지금 문서와 바꿀 값을 합친 뒤 전체를 검사해서 저장한다(트랜잭션).
 * - 이벤트 조건이 바뀌면 그 이벤트의 conditionsShort 를 자동으로 지운다.
 * - plan, ownerUid, slug, id, createdAt, updatedAt 은 넘겨도 무시한다 (stripProtectedShopKeys).
 */
export async function updateShop(shopId: string, patch: ShopUpdate): Promise<Shop> {
  const { safePatch, dropped } = stripProtectedShopKeys(patch);
  if (dropped.length > 0) {
    console.warn(`[db] updateShop 은 ${dropped.join(", ")} 을(를) 바꾸지 않아요. (plan 은 upsertSubscription, slug 는 setShopSlug)`);
  }
  const ref = shopDoc(shopId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error(`[db] 가게를 찾을 수 없어요: ${shopId}`);
    const current = toShop(snap.id, snap.data());
    const merged = toShop(shopId, { ...current, ...withoutUndefined(safePatch), id: shopId, updatedAt: nowIso() });
    merged.events = clearStaleConditionsShort(current.events, merged.events);
    tx.set(ref, omitKeys(merged, ["id"]));
    return merged;
  });
}

export class SlugTakenError extends Error {
  constructor(slug: string) {
    super(`이미 다른 가게가 쓰고 있는 주소예요: ${slug}`);
    this.name = "SlugTakenError";
  }
}

/**
 * 가게 주소를 정하거나 바꾼다. slugs/{slug} 문서로 중복을 막는다(트랜잭션).
 * - 규칙에 안 맞으면 Error, 이미 쓰는 주소면 SlugTakenError.
 * - 예전 주소는 풀어 준다.
 */
export async function setShopSlug(shopId: string, slug: string): Promise<void> {
  const check = validateSlug(slug);
  if (!check.ok) throw new Error(check.message);

  await db.runTransaction(async (tx) => {
    const shopRef = shopDoc(shopId);
    const newSlugRef = slugsCol().doc(slug);
    const [shopSnap, slugSnap] = await Promise.all([tx.get(shopRef), tx.get(newSlugRef)]);
    if (!shopSnap.exists) throw new Error(`[db] 가게를 찾을 수 없어요: ${shopId}`);

    const owner = slugSnap.exists ? (slugSnap.data()?.shopId as string) : null;
    if (owner && owner !== shopId) throw new SlugTakenError(slug);

    const oldSlug = (shopSnap.data()?.slug as string | null) ?? null;
    if (oldSlug && oldSlug !== slug) tx.delete(slugsCol().doc(oldSlug));

    const now = nowIso();
    tx.set(newSlugRef, { shopId, createdAt: now });
    tx.update(shopRef, { slug, updatedAt: now });
  });
}

/** 그 주소를 쓸 수 있는지 (규칙 + 중복). 내 가게가 이미 쓰는 주소면 true. */
export async function isSlugAvailable(slug: string, myShopId?: string): Promise<boolean> {
  if (!validateSlug(slug).ok) return false;
  const snap = await slugsCol().doc(slug).get();
  if (!snap.exists) return true;
  return snap.data()?.shopId === myShopId;
}
