import type { Shop, Visit, VisitTodo } from "@/lib/types";
import { shortId } from "@/lib/utils/id";
import type { AdminVisitView } from "./types";

/** 방문 기록 도우미 (순수 함수) */

/** 새 할 일에 id 를 붙인다. id 가 없거나 겹치면 새로 만든다. */
export function assignTodoIds(todo: Array<{ id?: string; text: string; done: boolean }>): VisitTodo[] {
  const seen = new Set<string>();
  return todo.map((item) => {
    let id = item.id;
    if (!id || seen.has(id)) id = shortId("t");
    seen.add(id);
    return { id, text: item.text, done: item.done };
  });
}

/** 다음 방문일이 방문일보다 앞이면 안내 문장, 괜찮으면 null */
export function visitDateProblem(date: string, nextVisitAt: string | null): string | null {
  if (nextVisitAt !== null && nextVisitAt < date) return "다음 방문일은 방문한 날 뒤로 정해 주세요.";
  return null;
}

/** 방문 메모의 "찍은 사진" 가운데 가게에 없는 사진 id */
export function unknownPhotoIds(photosTaken: Array<{ id: string }>, shop: Pick<Shop, "photos">): string[] {
  const known = new Set(shop.photos.map((p) => p.id));
  return photosTaken.map((p) => p.id).filter((id) => !known.has(id));
}

/** 같은 사진을 두 번 고른 경우 하나만 남긴다 */
export function uniquePhotos<T extends { id: string }>(photos: T[]): T[] {
  const seen = new Set<string>();
  return photos.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

/** 방문 기록 → 화면용 (shopId·managerUid 는 화면에 필요 없어서 뺀다) */
export function toVisitView(visit: Visit, managerNames: ReadonlyMap<string, string>): AdminVisitView {
  return {
    id: visit.id,
    date: visit.date,
    notes: visit.notes,
    visitNotes: visit.visitNotes,
    todo: visit.todo,
    nextVisitAt: visit.nextVisitAt,
    managerName: managerNames.get(visit.managerUid) ?? "",
    updatedAt: visit.updatedAt,
  };
}
