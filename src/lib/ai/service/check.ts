import "server-only";
import type { z } from "zod";
import { assertCanAccessShop } from "@/lib/auth";
import { bannerSlotsFor } from "@/lib/banner/spec";
import { checkCopy, makeCheckContext, NEEDS_CHECK, type CheckShopContext, type CopyRules } from "@/lib/checks/copy";
import { bannerRules, landingRules } from "@/lib/checks/tasks/landing";
import { offerAllowedForP4 } from "@/lib/checks/tasks/instagram";
import { serverFindingToIssue, verdictOf } from "@/lib/checks/tasks/quality";
import { getBannersContent, getLandingContent, getPost, p9IssueKey, setLandingP9 } from "@/lib/db";
import { buildLandingSlots, getLandingTemplate, toCopySlotConfig } from "@/lib/templates/slots";
import { BANNER_SIZES, BANNER_TYPES, type BannerSize, type BannerType, type P9Status, type Post, type SessionUser, type Shop } from "@/lib/types";
import type { CheckData } from "@/lib/types/api";
import { kstDate, nowIso } from "@/lib/utils/time";
import { runQualityCheck } from "../pipeline/check";
import type { PipelineOk } from "../pipeline/common";
import type { checkRequestStrict } from "../requests";
import { sourceHashOf, toShopData, toShopDataFull } from "../shopData";
import type { CheckDataExtras, P9CopyItem, P9Issue, P9Output, P9Params, P9Surface, ServerCheckFinding } from "../types";
import { invalid, notFound, runFeature, type EngineOptions } from "./engine";

/**
 * POST /api/ai/check — 공개(게시) 전 P9 검사.
 * - 검사할 문구: 요청의 copy, 없으면 서버가 저장된 "공개될 문구"를 모은다 (랜딩·배너·게시물)
 * - 먼저 서버 코드 검사를 하고(<server_findings>), 그 다음 P9 (코드가 못 잡는 의미상 문제)
 * - P9 issue 는 서버가 검증한다 (path·quote), verdict 는 서버가 다시 계산한다
 * - P9 가 두 번 실패하면 p9Status "failed": 코드 검사만 통과한 상태 (프리미엄은 매니저 검토 후 공개)
 * - 원장님이 "사실이에요"로 확인한 이슈(confirmedIssueKeys)는 공개를 막지 않는다 (경고로 남김)
 * 횟수에 넣지 않고, 하루 한도에도 넣지 않는다 (사용자별 속도 제한만).
 */

type Body = z.infer<typeof checkRequestStrict>;

/** 응답 data: 계약의 CheckData + 모듈 A 가 더한 필드 */
export type CheckDataWithFindings = CheckData & CheckDataExtras;

interface CollectedCopy {
  copy: P9CopyItem[];
  /** 문구별 검사 규칙 */
  rulesFor: (path: string) => Omit<CopyRules, "path">;
  /** 서버가 저장된 문구를 모았는지 (랜딩이면 P9 상태를 content/landing.p9 에 남긴다) */
  fromStorage: boolean;
  confirmedKeys: string[];
}

const GENERIC_RULES: Omit<CopyRules, "path"> = { offerAllowed: false, needsCheck: "forbid", bookingRoute: true };

function landingRulesFor(shop: Shop): (path: string) => Omit<CopyRules, "path"> {
  const slots = buildLandingSlots(getLandingTemplate(shop.templateId), shop, kstDate()).map(toCopySlotConfig);
  return (path) => {
    const slot = slots.find((s) => s.slotId === path);
    return slot ? landingRules(slot, path) : GENERIC_RULES;
  };
}

function bannerRulesFor(bannerType: BannerType | null): (path: string) => Omit<CopyRules, "path"> {
  return (path) => {
    const [size, slotId] = path.split(".") as [BannerSize, string];
    if (!bannerType || !BANNER_SIZES.includes(size)) return { ...GENERIC_RULES, needsCheck: "forbid" };
    const slot = bannerSlotsFor(bannerType, size, { includeOptional: true }).find((s) => s.slotId === slotId);
    return slot ? bannerRules(slot, path) : GENERIC_RULES;
  };
}

/** 게시물 하나를 검사할 문구 목록으로 */
function copyFromPost(post: Post): { copy: P9CopyItem[]; rulesFor: (path: string) => Omit<CopyRules, "path"> } {
  if (post.kind === "instagram") {
    const c = post.content;
    const copy: P9CopyItem[] = [
      { path: "hook", text: c.hook, source: "ai" },
      { path: "body", text: c.body, source: "ai" },
      { path: "bookingGuide", text: c.bookingGuide, source: "ai" },
      ...(c.chosenImageText ? [{ path: "imageText", text: c.chosenImageText, source: "ai" as const }] : []),
      ...c.hashtags.map((t, i) => ({ path: `hashtags[${i}]`, text: t, source: "ai" as const })),
    ];
    return {
      copy,
      rulesFor: (path) => {
        const field = path.startsWith("hashtags") ? "hashtags" : (path as "hook" | "body" | "bookingGuide" | "imageText");
        return { offerAllowed: offerAllowedForP4(c.topic, field), needsCheck: "forbid", bookingRoute: field !== "hashtags", allowNewlines: field === "body", allowEmoji: field === "hook" || field === "body" };
      },
    };
  }
  if (post.kind === "placeIntro") {
    return {
      copy: [{ path: "introText", text: post.content.introText, source: "ai" }, ...post.content.placeKeywords.map((k, i) => ({ path: `placeKeywords[${i}]`, text: k, source: "ai" as const }))],
      rulesFor: (path) => ({ offerAllowed: false, needsCheck: "forbid", bookingRoute: true, allowNewlines: path === "introText" }),
    };
  }
  if (post.kind === "placeNews") {
    const offerAllowed = post.content.newsTopic === "event";
    return {
      copy: [
        { path: "title", text: post.content.title, source: "ai" },
        { path: "body", text: post.content.body, source: "ai" },
      ],
      rulesFor: (path) => ({ offerAllowed, needsCheck: "forbid", bookingRoute: true, allowNewlines: path === "body" }),
    };
  }
  if (post.kind === "reviewReply") {
    const text = post.content.chosenText || post.content.candidates[0] || "";
    return {
      copy: text ? [{ path: "reply", text, source: post.content.chosenText ? "owner" : "ai" }] : [],
      rulesFor: () => ({ offerAllowed: false, needsCheck: "forbid", compensation: true }),
    };
  }
  return { copy: [], rulesFor: () => GENERIC_RULES };
}

const SURFACE_OF_POST: Record<Post["kind"], P9Surface | null> = {
  instagram: "instagram",
  placeIntro: "place",
  placeNews: "place",
  reviewReply: "reviewReply",
  eventIdeas: null,
};

async function collectCopy(shop: Shop, body: Body): Promise<CollectedCopy | { error: ReturnType<typeof invalid> }> {
  if (body.surface === "landing") {
    const landing = body.copy ? null : await getLandingContent(shop.id);
    const copy =
      body.copy ??
      Object.entries(landing?.slots ?? {})
        // "(확인 필요)" 칸은 공개 때 숨기므로 검사하지 않는다
        .filter(([, v]) => v.text.trim() && v.text.trim() !== NEEDS_CHECK)
        .map(([path, v]) => ({ path, text: v.text, source: v.source }));
    return { copy, rulesFor: landingRulesFor(shop), fromStorage: !body.copy, confirmedKeys: landing?.p9.confirmedIssueKeys ?? [] };
  }
  if (body.surface === "banner") {
    if (!body.targetId) return { error: invalid("검사할 배너를 골라 주세요.") };
    const typeFromKey = body.targetId.split("__")[0] as BannerType;
    const content = await getBannersContent(shop.id);
    const entry = content?.banners[body.targetId] ?? null;
    const bannerType = entry?.bannerType ?? (BANNER_TYPES.includes(typeFromKey) ? typeFromKey : null);
    if (!body.copy && !entry) return { error: notFound("배너 문구를 찾을 수 없어요.") };
    const copy =
      body.copy ??
      (Object.entries(entry!.sizes) as Array<[BannerSize, Record<string, { text: string; source: "ai" | "owner" }>]>).flatMap(([size, slots]) =>
        Object.entries(slots)
          .filter(([, v]) => v.text.trim())
          .map(([slotId, v]) => ({ path: `${size}.${slotId}`, text: v.text, source: v.source })),
      );
    return { copy, rulesFor: bannerRulesFor(bannerType), fromStorage: !body.copy, confirmedKeys: entry?.p9.confirmedIssueKeys ?? [] };
  }
  // 게시물·플레이스 글·답글: 요청의 copy 또는 저장된 글(targetId = post id)
  if (body.targetId) {
    const post = await getPost(shop.id, body.targetId);
    if (!post) return { error: notFound("글을 찾을 수 없어요.") };
    if (SURFACE_OF_POST[post.kind] !== body.surface) return { error: invalid("검사 대상과 글 종류가 맞지 않아요.") };
    const fromPost = copyFromPost(post);
    return { copy: body.copy ?? fromPost.copy, rulesFor: fromPost.rulesFor, fromStorage: !body.copy, confirmedKeys: [] };
  }
  if (!body.copy) return { error: invalid("검사할 문구를 보내 주세요.") };
  const rules: Omit<CopyRules, "path"> =
    body.surface === "reviewReply" ? { offerAllowed: false, needsCheck: "forbid", compensation: true } : { ...GENERIC_RULES, allowNewlines: true };
  return { copy: body.copy, rulesFor: () => rules, fromStorage: false, confirmedKeys: [] };
}

/** 서버 코드 검사 (P9 전에) */
function serverCheck(copy: P9CopyItem[], ctx: CheckShopContext, rulesFor: CollectedCopy["rulesFor"]): ServerCheckFinding[] {
  return copy.flatMap((item) => checkCopy(item.text, ctx, { ...rulesFor(item.path), path: item.path }).findings.filter((f) => f.kind !== "format" || f.action === "remove"));
}

interface CheckOutcome {
  result: P9Output;
  status: P9Status;
  serverFindings: ServerCheckFinding[];
  droppedIssues: number;
}

export async function runPublishCheck(user: SessionUser, body: Body, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const shopData = toShopData(shop);
  const checkCtx = makeCheckContext(shopData);
  return runFeature({
    user,
    shop,
    feature: "P9",
    options,
    countedPromptIds: [],
    prepare: async () => {
      const collected = await collectCopy(shop, body);
      if ("error" in collected) return collected.error;
      const copy = collected.copy.filter((c) => c.text.trim()).slice(0, 120);
      if (copy.length === 0) return invalid("검사할 문구가 없어요. 먼저 문구를 골라 주세요.");
      const params: P9Params = { surface: body.surface, copyPaths: [...new Set(copy.map((c) => c.path))] };
      return { ok: true, value: { ...collected, copy, params, serverFindings: serverCheck(copy, checkCtx, collected.rulesFor) } };
    },
    execute: async (run, p): Promise<PipelineOk<CheckOutcome>> => {
      const checked = await runQualityCheck(run, {
        shopDataFull: toShopDataFull(shop),
        checkCtx,
        params: p.params,
        copy: p.copy,
        serverFindings: p.serverFindings,
      });
      const textByPath = new Map(p.copy.map((c) => [c.path, c.text]));
      const serverIssues = p.serverFindings
        .map((f) => serverFindingToIssue(f, f.path, textByPath.get(f.path) ?? f.text))
        .filter((x): x is P9Issue => x !== null);
      // suggestion 도 공통 코드 검사를 통과해야 "이렇게 바꾸기"로 보여 준다 (못 넘으면 비운다)
      const aiIssues = (checked.status === "checked" ? checked.issues : []).map((issue) =>
        issue.suggestion && issue.suggestion !== "삭제" && checkCopy(issue.suggestion, checkCtx, { ...p.rulesFor(issue.path), path: issue.path }).rejected
          ? { ...issue, suggestion: "" }
          : issue,
      );
      // 원장님이 "사실이에요"로 확인한 이슈는 막지 않고 경고로 남긴다
      const confirmed = new Set(p.confirmedKeys);
      const issues = [...serverIssues, ...aiIssues].map((issue) =>
        confirmed.has(p9IssueKey(issue.path, issue.quote)) ? { ...issue, severity: "warn" as const } : issue,
      );
      // 글자 수·형식처럼 P9 issue 로 못 바꾸는 서버 문제도 공개를 막는다
      const otherBlocking = p.serverFindings.some((f) => f.action === "remove" && serverFindingToIssue(f, f.path, f.text) === null);
      const verdict = otherBlocking ? "block" : verdictOf(issues);
      const status: P9Status = checked.status === "failed" ? "failed" : verdict;
      const notes: string[] = [];
      if (checked.status === "failed") notes.push("AI 검사를 하지 못해서 코드 검사만 했어요. 공개는 할 수 있지만 운영자 화면에 표시돼요.");
      if (checked.status === "checked" && checked.dropped > 0) notes.push(`근거가 맞지 않는 검사 결과 ${checked.dropped}개는 뺐어요.`);
      return {
        ok: true,
        data: { result: { verdict, issues }, status, serverFindings: p.serverFindings, droppedIssues: checked.status === "checked" ? checked.dropped : 0 },
        params: p.params,
        warnings: p.serverFindings.filter((f) => serverFindingToIssue(f, f.path, f.text) === null),
        notes,
      };
    },
    generations: (result) => [
      {
        promptId: "P9",
        params: result.params,
        output: result.data.result,
        sourceHash: sourceHashOf(shopData),
        p9Status: result.data.status,
        warnings: result.notes,
      },
    ],
    afterSave: async (result, p, generationIds) => {
      // 랜딩: 서버가 저장된 문구를 모아 검사했으면 그 상태를 content/landing.p9 에 남긴다 (공개 화면이 읽음)
      if (body.surface === "landing" && p.fromStorage) {
        await setLandingP9(shop.id, { status: result.data.status, checkedAt: nowIso(), generationId: generationIds[0] ?? null });
      }
    },
    respond: (result): CheckDataWithFindings => ({
      result: result.data.result,
      status: result.data.status,
      surface: body.surface,
      serverFindings: result.data.serverFindings,
      droppedIssues: result.data.droppedIssues,
    }),
  });
}
