import "server-only";
import type { z } from "zod";
import { assertCanAccessShop } from "@/lib/auth";
import { makeCheckContext } from "@/lib/checks/copy";
import { getMonthly, getUser, getVisit, listGenerations, listPosts, listVisitsByShop } from "@/lib/db";
import type { SessionUser, Shop, VisitNotes } from "@/lib/types";
import { ownerTitle } from "@/lib/utils/name";
import { kstDate, kstMonthRange, kstYearMonth, nextYearMonth } from "@/lib/utils/time";
import { calendarWeeks } from "../calendar";
import { runMonthlyPlan, runMonthlyReport } from "../pipeline/monthly";
import type { monthlyPlanRequestStrict, monthlyReportRequestStrict } from "../requests";
import { sourceHashOf, toShopData } from "../shopData";
import type { P7Params, P8DoneSummary, P8Params } from "../types";
import { invalid, missingFor, notFound, runFeature, type EngineOptions } from "./engine";

/**
 * POST /api/ai/monthly-plan (P7), /api/ai/monthly-report (P8).
 * 결과는 생성 기록으로만 저장하고, 월간 문서(monthly)에 계획·리포트를 넣는 것은 매니저 화면 모듈(G)이 한다.
 */

/** 문서의 quota 시작값(제안) */
export const MONTHLY_PLAN_QUOTA: Record<P7Params["mode"], P7Params["quota"]> = {
  plan: { instagramPosts: 8, banners: 2, placeNews: 4 },
  suggest: { instagramPosts: 4, banners: 0, placeNews: 0 },
};

function hasAnyNote(notes: VisitNotes): boolean {
  return Boolean(
    notes.atmosphere || notes.signature || notes.ownerConcerns || notes.monthSchedule || notes.placeCheck || notes.instagramCheck || notes.other || notes.photosTaken.length,
  );
}

export async function generateMonthlyPlan(user: SessionUser, body: z.infer<typeof monthlyPlanRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  return runFeature({
    user,
    shop,
    feature: "P7",
    mode: body.mode,
    options,
    countedPromptIds: ["P7"],
    prepare: async () => {
      const thisMonth = kstYearMonth();
      if (body.yearMonth !== thisMonth && body.yearMonth !== nextYearMonth(thisMonth)) {
        return invalid("이번 달이나 다음 달 계획만 만들 수 있어요.");
      }
      const weeks = calendarWeeks(body.yearMonth);
      const monthStart = weeks[0].startDate;
      const monthEnd = weeks[weeks.length - 1].endDate;
      let visitNotes: VisitNotes | null = null;
      if (body.mode === "plan") {
        const visit = body.visitId ? await getVisit(body.visitId) : ((await listVisitsByShop(shop.id, { limit: 1 }))[0] ?? null);
        // 다른 가게의 방문 기록은 쓰지 않는다
        if (body.visitId && (!visit || visit.shopId !== shop.id)) return notFound("방문 기록을 찾을 수 없어요.");
        if (!visit || !hasAnyNote(visit.visitNotes)) return missingFor("방문 메모를 먼저 입력해 주세요.", ["이번 방문의 가게 분위기·원장님 고민·이번 달 일정을 입력해 주세요."]);
        visitNotes = visit.visitNotes;
      }
      // 이번 달과 기간이 겹치지 않는 이벤트는 뺀다 (active 값만 보고 판단하지 않음)
      const events = shop.events.filter((e) => (!e.startDate || e.startDate <= monthEnd) && (!e.endDate || e.endDate >= monthStart));
      const shopData = toShopData(shop, { events });
      const [year, month] = body.yearMonth.split("-").map(Number);
      const params: P7Params = { mode: body.mode, year, month, calendarWeeks: weeks, quota: MONTHLY_PLAN_QUOTA[body.mode] };
      const monthly = await getMonthly(shop.id, body.yearMonth);
      return { ok: true, value: { params, visitNotes, shopData, lastMonthNotes: monthly?.lastMonthNotes ?? "" } };
    },
    execute: (run, p) =>
      runMonthlyPlan(run, {
        shopData: p.shopData,
        checkCtx: makeCheckContext(p.shopData),
        params: p.params,
        visitNotes: p.visitNotes,
        lastMonthNotes: p.lastMonthNotes,
      }),
    generations: (result, p) => [
      {
        promptId: "P7",
        params: result.params,
        output: result.data,
        sourceHash: sourceHashOf(p.shopData),
        warnings: [...result.notes, ...result.warnings.map((w) => `${w.path}: ${w.reason}`)],
      },
    ],
    respond: (result) => result.data,
  });
}

/**
 * 이번 달 한 일 (P8 <done_summary>). 매니저가 월간 문서에 넣어 둔 것이 있으면 그것을 쓰고,
 * 없으면 기록에서 센다: 게시한 인스타그램·플레이스 소식(posts 의 postedAt), 배너 생성(P3), 페이지 문구 생성(P1·P2).
 */
async function doneSummaryOf(shop: Shop, yearMonth: string): Promise<P8DoneSummary> {
  const { start, end } = kstMonthRange(yearMonth);
  const inMonth = (iso: string | null) => Boolean(iso && iso >= start && iso < end);
  const [posts, generations] = await Promise.all([listPosts(shop.id, { limit: 200 }), listGenerations(shop.id, { limit: 200 })]);
  const posted = posts.filter((p) => p.status === "posted" && inMonth(p.postedAt));
  const counts = {
    instagramPosts: posted.filter((p) => p.kind === "instagram").length,
    banners: generations.filter((g) => g.promptId === "P3" && inMonth(g.createdAt)).length,
    placeNews: posted.filter((p) => p.kind === "placeNews").length,
    landingUpdates: generations.filter((g) => (g.promptId === "P1" || g.promptId === "P2") && inMonth(g.createdAt)).length,
  };
  const items = posted.slice(0, 20).map((p) => ({ date: kstDate(new Date(p.postedAt!)), kind: p.kind, title: p.title.slice(0, 60) }));
  return { counts, items };
}

export async function generateMonthlyReport(user: SessionUser, body: z.infer<typeof monthlyReportRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const shopData = toShopData(shop);
  return runFeature({
    user,
    shop,
    feature: "P8",
    options,
    countedPromptIds: ["P8"],
    prepare: async () => {
      const [monthly, nextMonthly, owner] = await Promise.all([
        getMonthly(shop.id, body.yearMonth),
        getMonthly(shop.id, nextYearMonth(body.yearMonth)),
        getUser(shop.ownerUid),
      ]);
      const doneSummary = monthly?.doneSummary ?? (await doneSummaryOf(shop, body.yearMonth));
      const params: P8Params = { yearMonth: body.yearMonth, managerName: user.name, ownerTitle: ownerTitle(owner?.name) };
      const nextPlan = nextMonthly?.plan
        ? { monthGoal: nextMonthly.plan.monthGoal, weeks: nextMonthly.plan.weeks.map((w) => ({ weekIndex: w.weekIndex, theme: w.theme })) }
        : null;
      return {
        ok: true,
        value: {
          params,
          doneSummary,
          managerNotes: body.managerNotes ?? monthly?.managerNotes ?? "",
          ownerNumbers: body.ownerNumbers ?? monthly?.ownerNumbers ?? "",
          nextPlan,
        },
      };
    },
    execute: (run, p) =>
      runMonthlyReport(run, {
        shopData,
        checkCtx: makeCheckContext(shopData),
        params: p.params,
        doneSummary: p.doneSummary,
        managerNotes: p.managerNotes,
        ownerNumbers: p.ownerNumbers,
        nextMonthPlan: p.nextPlan,
      }),
    generations: (result) => [
      {
        promptId: "P8",
        params: result.params,
        output: result.data,
        sourceHash: sourceHashOf(shopData),
        warnings: [...result.notes, ...result.warnings.map((w) => `${w.path}: ${w.reason}`)],
      },
    ],
    respond: (result) => result.data,
  });
}
