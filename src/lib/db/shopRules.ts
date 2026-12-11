import type { ShopEvent } from "@/lib/types";

/**
 * 가게 문서를 저장할 때 서버가 자동으로 지키는 규칙 (순수 함수, 테스트하기 쉬움).
 */

/**
 * 이벤트 조건(conditions)이 바뀐 이벤트는 줄인 조건 줄(conditionsShort)을 지운다.
 * (engine-prompts.md P3-1: "사장님이 그 이벤트의 조건을 고치면 서버가 지운다")
 */
export function clearStaleConditionsShort(before: ShopEvent[], after: ShopEvent[]): ShopEvent[] {
  const oldConditions = new Map(before.map((e) => [e.id, e.conditions]));
  return after.map((event) => {
    const old = oldConditions.get(event.id);
    if (old !== undefined && old !== event.conditions) {
      return { ...event, conditionsShort: {} };
    }
    return event;
  });
}

/**
 * updateShop() 으로는 바꿀 수 없는 필드. 전용 함수로만 바꾼다.
 * - plan: upsertSubscription() (결제를 거쳐야 함)   - slug: setShopSlug()
 * - ownerUid, id, createdAt, updatedAt: 바꾸지 않음 (updatedAt 은 서버가 넣음)
 */
export const SHOP_PROTECTED_KEYS = [
  "id",
  "ownerUid",
  "slug",
  "plan",
  "createdAt",
  "updatedAt",
] as const;

/**
 * 수정 값에서 바꿀 수 없는 필드를 뺀다.
 * 타입(ShopUpdate)에는 이미 없지만, 요청 본문을 느슨하게 넘겨도(예: `body as ShopUpdate`)
 * 원장님이 요금제(plan)나 주인(ownerUid)을 바꾸지 못하게 실행할 때 한 번 더 막는다.
 */
export function stripProtectedShopKeys(patch: object): {
  safePatch: Record<string, unknown>;
  dropped: string[];
} {
  const safePatch: Record<string, unknown> = { ...patch };
  const dropped: string[] = [];
  for (const key of SHOP_PROTECTED_KEYS) {
    if (key in safePatch) {
      dropped.push(key);
      delete safePatch[key];
    }
  }
  return { safePatch, dropped };
}

/** 메뉴·이벤트·사진 배열을 order 순서로 정렬한다 (같으면 원래 순서 유지). */
export function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.order - b.item.order || a.index - b.index)
    .map(({ item }) => item);
}
