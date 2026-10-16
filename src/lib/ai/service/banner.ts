import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { assertCanAccessShop } from "@/lib/auth";
import { bannerSlotsFor, CONDITION_LINE_MAX_CHARS } from "@/lib/banner/spec";
import { CheckConfigError, makeCheckContext } from "@/lib/checks/copy";
import { graphemeLength } from "@/lib/checks/text";
import { BANNER_SIZES, copySlotConfigSchema, type BannerSize, type SessionUser } from "@/lib/types";
import type { BannerAiData } from "@/lib/types/api";
import { kstDate } from "@/lib/utils/time";
import { seasonOfDate } from "../calendar";
import { runBanner, runConditions } from "../pipeline/banner";
import type { PipelineOk } from "../pipeline/common";
import type { bannerAiRequestStrict } from "../requests";
import { sourceHashOf, toShopData } from "../shopData";
import type { AiResult, P3Output, P3Params, P3_1Output, P3_1Params } from "../types";
import { invalid, missingFor, notFound, runFeature, type EngineOptions, type GenerationDraft } from "./engine";

/**
 * POST /api/ai/banner — P3 배너 문구 (+ 조건 원문이 길면 P3-1 을 같이), 또는 P3-1 만 (mode: shortenConditions).
 * P3-1 은 횟수에 넣지 않고 하루 한도에도 넣지 않는다. 결과는 문구가 아니라 데이터 제안이며,
 * 원장님이 확인하면 다른 모듈이 events[].conditionsShort 에 저장한다 (조건을 고치면 db 가 지움).
 */

type Body = z.infer<typeof bannerAiRequestStrict>;

/** 요청한 크기를 정해진 순서로, 중복 없이 */
function orderedSizes(sizes: BannerSize[]): BannerSize[] {
  return BANNER_SIZES.filter((s) => sizes.includes(s));
}

/** 조건 원문이 그 크기의 조건 줄보다 긴 크기 (skipConfirmed: 이미 확인한 짧은 조건이 있는 크기는 뺌) */
function sizesNeedingShortConditions(
  event: { conditions: string; conditionsShort: Partial<Record<BannerSize, string>> },
  sizes: BannerSize[],
  skipConfirmed: boolean,
): P3_1Params["sizes"] {
  return sizes
    .filter((size) => graphemeLength(event.conditions) > CONDITION_LINE_MAX_CHARS[size])
    .filter((size) => !skipConfirmed || !event.conditionsShort[size])
    .map((size) => ({ size, maxChars: CONDITION_LINE_MAX_CHARS[size] }));
}

export async function generateBanner(user: SessionUser, body: Body, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const sizes = orderedSizes(body.sizes);
  const shopData = toShopData(shop);
  const checkCtx = makeCheckContext(shopData);
  const event = body.bannerType === "event" ? (shop.events.find((e) => e.id === body.eventId) ?? null) : null;
  const promptEvent = event ? (shopData.events.find((e) => e.id === event.id) ?? null) : null;

  // ── 조건 줄 줄이기만 (P3-1) ──
  if (body.mode === "shortenConditions") {
    if (body.bannerType !== "event") {
      return NextResponse.json(
        { ok: false, reason: "invalid_request", message: "조건 줄 줄이기는 이벤트 배너에서만 써요.", remaining: null },
        { status: 400 },
      );
    }
    return runFeature({
      user,
      shop,
      feature: "P3-1",
      options,
      countedPromptIds: [],
      prepare: async () => {
        if (!event || !promptEvent) return notFound("이벤트를 찾을 수 없어요.");
        if (!event.conditions.trim()) return missingFor("이벤트 조건을 먼저 입력해 주세요.", ["이벤트 조건을 입력해 주세요."]);
        const needed = sizesNeedingShortConditions(event, sizes, false);
        return { ok: true, value: { needed } };
      },
      execute: async (run, p) => {
        if (p.needed.length === 0) {
          // AI 를 부르지 않는다: 조건 원문이 이미 조건 줄에 들어간다
          return { ok: true, data: null, params: null, warnings: [], notes: ["조건 원문이 이미 배너 조건 줄에 들어가서 줄일 필요가 없어요."] } as PipelineOk<P3_1Output | null>;
        }
        return runConditions(run, { shopData, checkCtx, params: { sizes: p.needed }, targetEvent: promptEvent!, auto: false });
      },
      generations: (result) =>
        result.data ? [{ promptId: "P3-1", params: result.params, output: result.data, sourceHash: sourceHashOf(shopData), warnings: result.notes }] : [],
      respond: (result): BannerAiData => ({ copy: null, conditionsShortProposal: result.data }),
    });
  }

  // ── 배너 문구 (P3, 필요하면 P3-1 도) ──
  return runFeature({
    user,
    shop,
    feature: "P3",
    options,
    countedPromptIds: ["P3"],
    prepare: async () => {
      let noticeInput: { kind: string; text: string } | null = null;
      if (body.bannerType === "event") {
        if (!body.eventId) return invalid("이벤트를 골라 주세요.");
        if (!event || !promptEvent) return notFound("이벤트를 찾을 수 없어요.");
        if (!event.benefitText.trim()) return missingFor("이벤트 혜택을 먼저 입력해 주세요.", ["이벤트 혜택 내용을 입력해 주세요."]);
      }
      if (body.bannerType === "notice") {
        if (!body.notice) return missingFor("공지 내용을 먼저 확정해 주세요.", ["공지 종류와 내용을 입력해 주세요."]);
        noticeInput = { kind: body.notice.kind, text: body.notice.text };
      }
      if (body.bannerType === "menuBoard" && shop.menus.length === 0) {
        return missingFor("메뉴를 먼저 입력해 주세요.", ["메뉴 이름과 가격을 입력해 주세요."]);
      }
      const today = kstDate();
      const params: P3Params = {
        bannerType: body.bannerType,
        today,
        season: seasonOfDate(today),
        sizes: sizes.map((size) => ({ size, slots: bannerSlotsFor(body.bannerType, size, { includeOptional: body.includeOptionalSlots }) })),
      };
      for (const s of params.sizes) {
        for (const slot of s.slots) {
          if (!copySlotConfigSchema.safeParse(slot).success) throw new CheckConfigError(`[ai] 배너 칸 설정이 올바르지 않아요: ${slot.slotId}`);
        }
      }
      const conditionSizes = event ? sizesNeedingShortConditions(event, sizes, true) : [];
      return { ok: true, value: { params, noticeInput, conditionSizes } };
    },
    execute: async (run, p) => {
      const copy = await runBanner(run, {
        shopData,
        checkCtx,
        params: p.params,
        targetEvent: promptEvent,
        noticeInput: p.noticeInput,
        ownerRequest: body.ownerRequest ?? "",
      });
      if (!copy.ok) return copy;
      // 조건 원문이 길면 P3-1 을 같이 (서버가 스스로 부름: 횟수·하루 한도에 넣지 않음)
      let proposal: P3_1Output | null = null;
      const notes = [...copy.notes];
      if (p.conditionSizes.length > 0 && promptEvent) {
        const conditions = await runConditions(run, { shopData, checkCtx, params: { sizes: p.conditionSizes }, targetEvent: promptEvent, auto: true });
        if (conditions.ok) {
          proposal = conditions.data;
          notes.push(...conditions.notes);
        } else {
          notes.push("조건 줄을 줄인 문장은 만들지 못했어요. 조건 원문을 조금 줄여 주세요.");
        }
      }
      return { ...copy, data: { copy: copy.data, proposal, proposalParams: p.conditionSizes }, notes };
    },
    generations: (result) => {
      const list: GenerationDraft[] = [
        { promptId: "P3", params: result.params, output: result.data.copy, sourceHash: sourceHashOf(shopData), warnings: result.notes },
      ];
      if (result.data.proposal) {
        list.push({ promptId: "P3-1", params: { sizes: result.data.proposalParams }, output: result.data.proposal, sourceHash: sourceHashOf(shopData), warnings: [] });
      }
      return list;
    },
    respond: (result): BannerAiData => ({ copy: result.data.copy as P3Output, conditionsShortProposal: result.data.proposal }),
  });
}

export type BannerAiResult = AiResult<BannerAiData>;
