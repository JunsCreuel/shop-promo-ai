import "server-only";
import type { CheckShopContext } from "@/lib/checks/copy";
import { evaluateEventIdeas } from "@/lib/checks/tasks/events";
import { evaluateInstagram } from "@/lib/checks/tasks/instagram";
import { evaluatePlaceIntro, evaluatePlaceNews } from "@/lib/checks/tasks/place";
import { evaluateReviewReply } from "@/lib/checks/tasks/review";
import type { TagValues } from "../runtime/run";
import type { AiRun } from "../runtime/run";
import { TAG_LIMITS } from "../sanitize";
import type {
  P10Output,
  P10Params,
  P4Output,
  P4Params,
  P5IntroOutput,
  P5IntroParams,
  P5NewsOutput,
  P5NewsParams,
  P6Output,
  P6Params,
  PromptShopData,
  RepairReason,
} from "../types";
import { runWholeTask, type PipelineResult } from "./common";

/**
 * P4 인스타그램, P5 플레이스, P6 이벤트 제안, P10 리뷰 답글.
 * 필드끼리 이어진 글이므로 문제가 있으면 repair_reasons 를 넣어 전체를 다시 만든다 (최대 2회).
 */

const shopTag = (data: PromptShopData) => ({ kind: "json" as const, value: data, emptyAsNone: false });
const jsonTag = (value: unknown) => (value === null || value === undefined ? null : { kind: "json" as const, value });
const requestTag = (text: string) => ({ kind: "text" as const, value: text, maxChars: TAG_LIMITS.ownerRequest });
const repairTag = (repairs: RepairReason[]) => ({ kind: "json" as const, value: repairs });

export interface InstagramTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P4Params;
  /** eventPromo 는 이벤트 JSON, menuSpotlight 는 메뉴 JSON, notice 는 공지 입력, 나머지 null */
  topicDetail: unknown | null;
  recentHooks: string[];
  ownerRequest: string;
}

export function runInstagram(run: AiRun, input: InstagramTaskInput): Promise<PipelineResult<P4Output>> {
  return runWholeTask<P4Output, P4Output>(run, {
    promptId: "P4",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs): TagValues => ({
      shop_data: shopTag(input.shopData),
      params: { kind: "json", value: input.params, emptyAsNone: false },
      topic_detail: jsonTag(input.topicDetail),
      recent_hooks: { kind: "json", value: input.recentHooks.slice(0, 5) },
      owner_request: requestTag(input.ownerRequest),
      repair_reasons: repairTag(repairs),
    }),
    evaluate: (output) => evaluateInstagram(output, input.params, input.checkCtx),
  });
}

export interface PlaceTaskInput<P> {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P;
  topicDetail: unknown | null;
  ownerRequest: string;
}

function placeVars(input: PlaceTaskInput<unknown>, repairs: RepairReason[]): TagValues {
  return {
    shop_data: shopTag(input.shopData),
    params: { kind: "json", value: input.params, emptyAsNone: false },
    topic_detail: jsonTag(input.topicDetail),
    owner_request: requestTag(input.ownerRequest),
    repair_reasons: repairTag(repairs),
  };
}

export function runPlaceIntro(run: AiRun, input: PlaceTaskInput<P5IntroParams>): Promise<PipelineResult<P5IntroOutput>> {
  return runWholeTask<P5IntroOutput, P5IntroOutput>(run, {
    promptId: "P5.intro",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs) => placeVars(input, repairs),
    evaluate: (output) => evaluatePlaceIntro(output, input.params, input.checkCtx),
  });
}

export function runPlaceNews(run: AiRun, input: PlaceTaskInput<P5NewsParams>): Promise<PipelineResult<P5NewsOutput>> {
  return runWholeTask<P5NewsOutput, P5NewsOutput>(run, {
    promptId: "P5.news",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs) => placeVars(input, repairs),
    evaluate: (output) => evaluatePlaceNews(output, input.params, input.checkCtx),
  });
}

export interface EventIdeasTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P6Params;
  pastEvents: Array<{ title: string; benefitType: string; month: string }>;
  ownerRequest: string;
}

export function runEventIdeas(run: AiRun, input: EventIdeasTaskInput): Promise<PipelineResult<P6Output>> {
  return runWholeTask<P6Output, P6Output>(run, {
    promptId: "P6",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs) => ({
      shop_data: shopTag(input.shopData),
      params: { kind: "json", value: input.params, emptyAsNone: false },
      past_events: { kind: "json", value: input.pastEvents },
      owner_request: requestTag(input.ownerRequest),
      repair_reasons: repairTag(repairs),
    }),
    evaluate: (output) => evaluateEventIdeas(output, input.checkCtx),
    // 통과한 안이 많은 회차를 고른다
    score: (e) => (3 - e.draft.ideas.length) * 10 + e.repairs.length,
  });
}

export interface ReviewReplyTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P10Params;
  /** 개인정보를 지운 리뷰 원문 */
  reviewText: string;
  ownerRequest: string;
}

export function runReviewReply(run: AiRun, input: ReviewReplyTaskInput): Promise<PipelineResult<P10Output>> {
  return runWholeTask<P10Output, P10Output>(run, {
    promptId: "P10",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs) => ({
      shop_data: shopTag(input.shopData),
      params: { kind: "json", value: input.params, emptyAsNone: false },
      review_text: { kind: "text", value: input.reviewText, maxChars: TAG_LIMITS.reviewText },
      owner_request: requestTag(input.ownerRequest),
      repair_reasons: repairTag(repairs),
    }),
    evaluate: (output) => evaluateReviewReply(output, input.params, input.checkCtx),
    score: (e) => (input.params.count - e.draft.candidates.length) * 10 + e.repairs.length,
  });
}
