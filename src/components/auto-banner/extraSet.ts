import { lookChoices, type CustomerLook } from "./fullEngine";
import type { IndustryId } from "./brief";
import { situationById } from "./situations";
import { eventSafe, isWebGoods, webChoices } from "./agent/webFlow";

/** 다른 시안 세트 = 2개 묶음 (대표 2026-12-02 "여기서 세트는 2개를 묶어서 얘기하는거야") */
export const SET_SIZE = 2;

/**
 * 유료 세트 추가제작에 그릴 디자인 (대표 2026-12-02 "유료 세트 추가도 만들어"):
 * 이 주문에서 고를 수 있는 디자인 중 아직 안 쓴 것부터, 다 썼으면 쓴 것을 다시 (칸 번호가 달라 다른 팔레트·사진 방향으로 그려짐).
 */
export function extraSetLooks(job: { industry: IndustryId | ""; situation?: string; sizeId: string; place?: string; photo?: string | null }, used: readonly CustomerLook[], count = SET_SIZE): CustomerLook[] {
  const pool = isWebGoods(job.sizeId)
    ? webChoices(job.place, Boolean(job.photo))
    : eventSafe(lookChoices(job.industry, situationById(job.situation), job.sizeId), { personal: !job.industry, situation: job.situation ?? "" });
  const fresh = pool.filter((l) => !used.includes(l));
  const again = pool.filter((l) => used.includes(l));
  return [...fresh, ...again].slice(0, count);
}
