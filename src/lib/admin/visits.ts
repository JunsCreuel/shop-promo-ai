import "server-only";
import { getVisit, listUsersByRole, listVisitsByShop } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { Visit } from "@/lib/types";
import { toVisitView } from "./visitHelpers";
import type { AdminVisitView } from "./types";

/** 방문 기록 읽기 (서버 전용). 가게 권한 확인은 부르는 쪽이 먼저 한다. */

/** 매니저 uid → 이름 */
export async function managerNameMap(): Promise<Map<string, string>> {
  const managers = await listUsersByRole("manager");
  return new Map(managers.map((m) => [m.uid, m.name || m.email]));
}

/** 그 가게의 방문 기록인지 확인하고 돌려준다. 다른 가게의 기록이면 없는 것으로 본다(404). */
export async function getVisitOfShop(visitId: string, shopId: string): Promise<Visit> {
  const visit = await getVisit(visitId);
  if (!visit || visit.shopId !== shopId) {
    throw new HttpError(404, "not_found", "방문 기록을 찾을 수 없어요.");
  }
  return visit;
}

export async function listVisitViews(shopId: string, limit = 50): Promise<AdminVisitView[]> {
  const [visits, names] = await Promise.all([listVisitsByShop(shopId, { limit }), managerNameMap()]);
  return visits.map((v) => toVisitView(v, names));
}
