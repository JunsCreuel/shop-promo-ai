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

/** 메뉴·이벤트·사진 배열을 order 순서로 정렬한다 (같으면 원래 순서 유지). */
export function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.order - b.item.order || a.index - b.index)
    .map(({ item }) => item);
}
