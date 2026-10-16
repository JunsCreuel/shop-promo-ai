import "server-only";
import type { z } from "zod";
import { assertCanAccessShop } from "@/lib/auth";
import { bannerSlotsFor } from "@/lib/banner/spec";
import { CheckConfigError, makeCheckContext } from "@/lib/checks/copy";
import { getBannerEntry, getLandingContent } from "@/lib/db";
import { buildLandingSlots, getLandingTemplate, LANDING_TEMPLATES, toCopySlotConfig } from "@/lib/templates/slots";
import { copySlotConfigSchema, type SessionUser } from "@/lib/types";
import { kstDate } from "@/lib/utils/time";
import { seasonOfDate } from "../calendar";
import { runLanding, runSlot } from "../pipeline/landing";
import type { landingRequestStrict, slotRequestStrict } from "../requests";
import { sourceHashOf, toShopData } from "../shopData";
import type { CopySlotConfig, LockedCopy, P2Params } from "../types";
import { invalid, missingFor, notFound, runFeature, type EngineOptions } from "./engine";

/**
 * POST /api/ai/landing (P1), POST /api/ai/slot (P2) 의 서버 쪽 일.
 * 원장님은 자기 가게만, 매니저는 어느 가게든 (요금제가 허락할 때) — assertCanAccessShop + canUseFeature.
 */

/** 칸 설정에 값이 빠졌으면 짐작하지 않고 설정 오류로 본다 (문서: 배너 칸 설정) */
function assertSlotConfigs(slots: CopySlotConfig[]): void {
  for (const slot of slots) {
    if (!copySlotConfigSchema.safeParse(slot).success) {
      throw new CheckConfigError(`[ai] 칸 설정이 올바르지 않아요: ${slot.slotId}`);
    }
  }
}

export async function generateLanding(user: SessionUser, body: z.infer<typeof landingRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  return runFeature({
    user,
    shop,
    feature: "P1",
    options,
    countedPromptIds: ["P1", "P2"],
    prepare: async () => {
      if (body.templateId && !LANDING_TEMPLATES.some((t) => t.id === body.templateId)) return invalid("없는 템플릿이에요.");
      const template = getLandingTemplate(body.templateId ?? shop.templateId);
      const all = buildLandingSlots(template, shop, kstDate()).map(toCopySlotConfig);
      assertSlotConfigs(all);
      // 원장님이 직접 고친 칸(editedFields)은 만들지 않고 <locked_copy> 로 참고만
      const landing = await getLandingContent(shop.id);
      const ownerLocked: LockedCopy[] = Object.entries(landing?.slots ?? {})
        .filter(([slotId, v]) => v.source === "owner" && v.text.trim() && all.some((s) => s.slotId === slotId))
        .map(([slotId, v]) => ({ slotId, text: v.text }));
      const lockedIds = new Set(ownerLocked.map((l) => l.slotId));
      const slots = all.filter((s) => !lockedIds.has(s.slotId));
      if (slots.length === 0) return invalid("원장님이 모든 칸을 직접 고치셔서 새로 만들 칸이 없어요.");
      const shopData = toShopData(shop);
      return { ok: true, value: { template, slots, ownerLocked, shopData, checkCtx: makeCheckContext(shopData) } };
    },
    execute: (run, p) =>
      runLanding(run, { shopData: p.shopData, checkCtx: p.checkCtx, templateId: p.template.id, slots: p.slots, ownerLocked: p.ownerLocked }),
    generations: (result, p) => [
      {
        promptId: "P1",
        params: result.params,
        output: result.data,
        sourceHash: sourceHashOf(p.shopData),
        warnings: [...result.notes, ...result.warnings.map((w) => `${w.path}: ${w.reason}`)],
      },
    ],
    respond: (result) => result.data,
  });
}

export async function generateSlot(user: SessionUser, body: z.infer<typeof slotRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  return runFeature({
    user,
    shop,
    feature: "P2",
    options,
    countedPromptIds: ["P2"],
    prepare: async () => {
      const shopData = toShopData(shop);
      const today = kstDate();
      let params: P2Params;
      let nearby: LockedCopy[] = [];
      let targetEvent: unknown = null;
      let noticeInput: unknown = null;
      if (body.surface === "landing") {
        const all = buildLandingSlots(getLandingTemplate(shop.templateId), shop, today).map(toCopySlotConfig);
        const slot = all.find((s) => s.slotId === body.slotId);
        if (!slot) return invalid("이 가게 페이지에 없는 칸이에요.");
        assertSlotConfigs([slot]);
        const landing = await getLandingContent(shop.id);
        nearby = Object.entries(landing?.slots ?? {})
          .filter(([slotId, v]) => slotId !== slot.slotId && v.text.trim())
          .slice(0, 40)
          .map(([slotId, v]) => ({ slotId, text: v.text }));
        params = { surface: "landing", bannerType: "", size: "", season: "", slot, count: 3 };
      } else {
        if (!body.bannerType || !body.size) return invalid("배너 종류와 크기를 골라 주세요.");
        const slot = bannerSlotsFor(body.bannerType, body.size, { includeOptional: true }).find((s) => s.slotId === body.slotId);
        if (!slot) return invalid("이 배너에 없는 칸이에요.");
        assertSlotConfigs([slot]);
        if (body.bannerType === "event") {
          const event = shopData.events.find((e) => e.id === body.targetId);
          if (!event) return notFound("이벤트를 찾을 수 없어요.");
          targetEvent = event;
        }
        const entry = await getBannerEntry(shop.id, body.bannerType, body.bannerType === "menuBoard" ? undefined : body.targetId);
        if (body.bannerType === "notice") {
          const notice = body.notice ?? entry?.notice ?? null;
          if (!notice) return missingFor("공지 내용을 먼저 확정해 주세요.", ["공지 종류와 내용을 입력해 주세요."]);
          noticeInput = { kind: notice.kind, text: notice.text };
        }
        nearby = Object.entries(entry?.sizes[body.size] ?? {})
          .filter(([slotId, v]) => slotId !== slot.slotId && v.text.trim())
          .map(([slotId, v]) => ({ slotId, text: v.text }));
        params = { surface: "banner", bannerType: body.bannerType, size: body.size, season: seasonOfDate(today), slot, count: 3 };
      }
      return {
        ok: true,
        value: { shopData, checkCtx: makeCheckContext(shopData), params, nearby, targetEvent, noticeInput },
      };
    },
    execute: (run, p) =>
      runSlot(run, {
        shopData: p.shopData,
        checkCtx: p.checkCtx,
        params: p.params,
        currentText: body.currentText,
        nearby: p.nearby,
        targetEvent: p.targetEvent,
        noticeInput: p.noticeInput,
        ownerRequest: body.ownerRequest ?? "",
      }),
    generations: (result, p) => [
      {
        promptId: "P2",
        params: result.params,
        output: result.data,
        sourceHash: sourceHashOf(p.shopData),
        warnings: [...result.notes, ...result.warnings.map((w) => `${w.path}: ${w.reason}`)],
      },
    ],
    respond: (result) => result.data,
  });
}
