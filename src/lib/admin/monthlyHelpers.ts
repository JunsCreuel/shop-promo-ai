import type { P7Output, P8Output } from "@/lib/ai/types";
import type { Generation, Monthly, Shop } from "@/lib/types";
import { p7OutputSchema, p8OutputSchema } from "./schemas";
import type { AdminMonthlyView, ShopRefNames } from "./types";

/**
 * 월간 계획·리포트 도우미 (순수 함수).
 */

type GenerationLike = Pick<Generation, "promptId" | "params" | "output">;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * 생성 기록이 이 달의 매니저 월간 계획(P7 plan 모드)인지 확인하고 출력을 돌려준다.
 * 아니면 이유 문장.
 */
export function planFromGeneration(gen: GenerationLike, yearMonth: string): { ok: true; plan: P7Output } | { ok: false; message: string } {
  if (gen.promptId !== "P7") return { ok: false, message: "월간 계획 생성 기록이 아니에요." };
  const params = isObject(gen.params) ? gen.params : {};
  if (params.mode !== "plan") return { ok: false, message: "매니저 월간 계획(방문 메모로 만든 계획)이 아니에요." };
  const genYearMonth = `${params.year}-${String(params.month).padStart(2, "0")}`;
  if (genYearMonth !== yearMonth) return { ok: false, message: "다른 달의 계획이에요." };
  const parsed = p7OutputSchema.safeParse(gen.output);
  if (!parsed.success) return { ok: false, message: "계획 모양이 맞지 않아 저장하지 않았어요. 다시 만들어 주세요." };
  return { ok: true, plan: parsed.data };
}

/** 생성 기록이 이 달의 월간 리포트(P8)인지 확인하고 출력을 돌려준다. */
export function reportFromGeneration(gen: GenerationLike, yearMonth: string): { ok: true; report: P8Output } | { ok: false; message: string } {
  if (gen.promptId !== "P8") return { ok: false, message: "월간 리포트 생성 기록이 아니에요." };
  const params = isObject(gen.params) ? gen.params : {};
  if (params.yearMonth !== yearMonth) return { ok: false, message: "다른 달의 리포트예요." };
  const parsed = p8OutputSchema.safeParse(gen.output);
  if (!parsed.success) return { ok: false, message: "리포트 모양이 맞지 않아 저장하지 않았어요. 다시 만들어 주세요." };
  return { ok: true, report: parsed.data };
}

/** 월간 문서 → 화면용 (없으면 빈 값) */
export function toMonthlyView(
  yearMonth: string,
  monthly: Monthly | null,
  warnings: { plan: string[]; report: string[] } = { plan: [], report: [] },
): AdminMonthlyView {
  const plan = monthly?.plan ? p7OutputSchema.safeParse(monthly.plan) : null;
  const report = monthly?.report ? p8OutputSchema.safeParse(monthly.report) : null;
  return {
    yearMonth,
    visitId: monthly?.visitId ?? null,
    lastMonthNotes: monthly?.lastMonthNotes ?? "",
    managerNotes: monthly?.managerNotes ?? "",
    ownerNumbers: monthly?.ownerNumbers ?? "",
    plan: plan?.success ? plan.data : null,
    planGenerationId: monthly?.planGenerationId ?? null,
    planStatus: monthly?.planStatus ?? "none",
    report: report?.success ? report.data : null,
    reportGenerationId: monthly?.reportGenerationId ?? null,
    reportStatus: monthly?.reportStatus ?? "none",
    planWarnings: warnings.plan,
    reportWarnings: warnings.report,
    updatedAt: monthly?.updatedAt ?? null,
  };
}

/** 계획에 나오는 메뉴·이벤트·사진 id → 이름 (화면 표시용, 가게 문서에서 이름만 고른다) */
export function shopRefNames(shop: Pick<Shop, "menus" | "events" | "photos">): ShopRefNames {
  return {
    menus: Object.fromEntries(shop.menus.map((m) => [m.id, m.name])),
    events: Object.fromEntries(shop.events.map((e) => [e.id, e.title])),
    photos: Object.fromEntries(shop.photos.map((p) => [p.id, p.note || "설명 없는 사진"])),
  };
}
