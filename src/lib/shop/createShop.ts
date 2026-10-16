import "server-only";
import { createHash } from "node:crypto";
import { createShop, getShopByOwnerUid, isSlugAvailable, setShopSlug, SlugTakenError } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { SessionUser, Shop } from "@/lib/types";
import type { z } from "zod";
import type { createShopSchema } from "./schemas";

/**
 * 원장님의 첫 가게 만들기 (서버 전용).
 *
 * - 원장님 한 명에 가게 하나 (mvp-spec "가게 페이지 1개").
 * - 가게 id 는 원장님 uid 로 정해지는 값(해시)이라서, 버튼을 두 번 누르거나 창 두 개에서 동시에 만들어도
 *   Firestore 가 두 번째 만들기를 거절한다 → 가게가 둘 생기지 않는다.
 *   (해시라서 공개 사진 주소에 들어가는 가게 id 로 uid 를 알아낼 수 없다)
 */

export type CreateShopData = z.output<typeof createShopSchema>;

export class ShopAlreadyExistsError extends HttpError {
  constructor() {
    super(409, "conflict", "이미 만든 가게가 있어요. 새로고침해 주세요.");
  }
}

/** 고른 가게 주소를 이미 다른 가게가 쓰고 있음 */
export class SlugUnavailableError extends HttpError {
  constructor() {
    super(409, "conflict", "이미 다른 가게가 쓰고 있는 주소예요. 다른 주소를 골라 주세요.");
  }
}

/** 원장님 uid → 가게 id (같은 uid 는 언제나 같은 id) */
export function shopIdForOwner(ownerUid: string): string {
  return `s_${createHash("sha256").update(`shop-owner:${ownerUid}`).digest("hex").slice(0, 24)}`;
}

function isAlreadyExists(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = (err as { code?: unknown }).code;
  return code === 6 || code === "already-exists" || String((err as { message?: unknown }).message ?? "").includes("ALREADY_EXISTS");
}

export async function createOwnerShop(
  user: SessionUser,
  input: CreateShopData,
): Promise<{ shop: Shop; slugSaved: boolean }> {
  if (user.role !== "owner") throw new HttpError(403, "forbidden", "가게는 원장님 계정으로만 만들 수 있어요.");
  if (await getShopByOwnerUid(user.uid)) throw new ShopAlreadyExistsError();
  if (!(await isSlugAvailable(input.slug))) throw new SlugUnavailableError();

  let shop: Shop;
  try {
    shop = await createShop(
      {
        ownerUid: user.uid,
        name: input.name,
        category: input.category,
        region: { city: input.region.city, district: input.region.district, neighborhood: input.region.neighborhood },
      },
      { id: shopIdForOwner(user.uid) },
    );
  } catch (err) {
    if (isAlreadyExists(err)) throw new ShopAlreadyExistsError();
    throw err;
  }

  // 주소는 가게를 만든 뒤 따로 정한다. 그 사이에 누가 같은 주소를 가져갔으면 가게는 두고, 주소만 다시 고르게 한다.
  try {
    await setShopSlug(shop.id, input.slug);
    return { shop: { ...shop, slug: input.slug }, slugSaved: true };
  } catch (err) {
    if (err instanceof SlugTakenError) return { shop, slugSaved: false };
    throw err;
  }
}
