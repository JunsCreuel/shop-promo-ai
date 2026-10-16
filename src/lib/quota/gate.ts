import "server-only";
import { canUseFeature, DAILY_UNCOUNTED_RETRY_CAP, FEATURES, modesFor } from "@/config/plans";
import type { AiFailureReason, QuotaRemaining } from "@/lib/ai/types";
import { triggeredByOf } from "@/lib/auth/roles";
import { getSubscription } from "@/lib/db";
import { isSubscriptionUsable, type FeatureId, type SessionUser, type Shop } from "@/lib/types";
import { countDailyUncounted, countMonthly, type QuotaActor } from "./count";
import { acquireLock, hitRateLimit, releaseLock } from "./store";
import { isQuotaFeature, modeDeniedMessage, planDeniedMessage, remainingFor } from "./rules";

/**
 * AI 기능 문지기 (서버에서 다시 확인). 화면에서 버튼을 숨기는 것만으로는 부족하다.
 * 순서: 요금제 권한(canUseFeature·modesFor) → 구독(isSubscriptionUsable) → 사용자별 속도 제한
 *       → (횟수를 세는 기능) 같은 가게·기능 잠금 → 이번 달 남은 횟수 → 하루 한도(실패·자동 재생성 20회)
 * 잠금을 먼저 잡고 횟수를 세므로, 동시에 여러 번 눌러도 한도를 넘지 않는다.
 * 가게 권한(assertCanAccessShop)은 부르는 쪽이 먼저 확인한다.
 */

export class AiGateError extends Error {
  constructor(
    readonly status: number,
    readonly reason: AiFailureReason,
    message: string,
    readonly remaining: QuotaRemaining | null = null,
    readonly retryAfterSec: number | null = null,
  ) {
    super(message);
    this.name = "AiGateError";
  }
}

/** 사용자별 속도 제한 (고정 창). 값은 운영하며 조정한다. */
export const AI_RATE_LIMITS = [
  { suffix: "m", limit: 12, windowMs: 60_000 },
  { suffix: "h", limit: 120, windowMs: 3_600_000 },
] as const;
/** 남은 횟수 조회 (GET) 속도 제한 */
export const QUOTA_RATE_LIMIT = { limit: 60, windowMs: 60_000 } as const;
/** 같은 가게·같은 기능 잠금 (만드는 중). 서버가 멈춰도 이 시간이 지나면 풀린다 */
export const GENERATION_LOCK_MS = 10 * 60_000;

export async function assertRateLimit(uid: string, bucket: "ai" | "quota"): Promise<void> {
  const rules = bucket === "ai" ? AI_RATE_LIMITS : [{ suffix: "m", ...QUOTA_RATE_LIMIT }];
  for (const rule of rules) {
    const r = await hitRateLimit(`${bucket}_${uid}_${rule.suffix}`, rule.limit, rule.windowMs);
    if (!r.allowed) {
      throw new AiGateError(429, "rate_limited", `너무 자주 요청했어요. ${r.retryAfterSec}초 뒤에 다시 시도해 주세요.`, null, r.retryAfterSec);
    }
  }
}

export interface GateInput {
  user: SessionUser;
  shop: Shop;
  feature: FeatureId;
  /** P7 의 plan / suggest */
  mode?: string;
}

export interface GatePass {
  actor: QuotaActor;
  /** 이 기능이 횟수를 세는지 (P3-1·P9 는 아님) */
  counted: boolean;
  /** 지금 남은 횟수 (세지 않는 기능이면 null) */
  remaining: QuotaRemaining | null;
  /** 오늘 쓴 "횟수에 넣지 않는 실패·자동 재생성" 수 */
  dailyUsed: number;
  /** 잠금 풀기 (finally 에서 꼭 부른다) */
  release: () => Promise<void>;
}

export async function enterAiGate(input: GateInput): Promise<GatePass> {
  const { user, shop, feature, mode } = input;
  const actor = triggeredByOf(user);

  // 1) 요금제 권한 (shops.plan 기준)
  if (!canUseFeature(shop.plan, feature, actor)) {
    throw new AiGateError(403, "plan_not_allowed", planDeniedMessage(shop.plan, feature, actor));
  }
  if (mode !== undefined) {
    const modes = modesFor(shop.plan, feature, actor);
    if (modes !== null && !modes.includes(mode)) {
      throw new AiGateError(403, "plan_not_allowed", modeDeniedMessage(shop.plan, feature, actor, mode));
    }
  }

  // 2) 구독: 결제 전이거나 끝났으면 못 쓴다
  const subscription = await getSubscription(shop.id);
  if (!isSubscriptionUsable(subscription)) {
    throw new AiGateError(403, "subscription_inactive", "결제 후 쓸 수 있어요. 요금제 화면에서 결제를 마쳐 주세요.");
  }

  // 3) 사용자별 속도 제한
  await assertRateLimit(user.uid, "ai");

  // 4) 횟수를 세는 기능: 잠금 → 남은 횟수
  const counted = isQuotaFeature(feature);
  let release = async () => {};
  let remaining: QuotaRemaining | null = null;
  if (counted) {
    const lockKey = `${shop.id}_${feature}_${actor}`;
    const token = await acquireLock(lockKey, GENERATION_LOCK_MS);
    if (!token) throw new AiGateError(429, "busy", "이미 만들고 있어요. 끝나면 결과가 보여요. 잠시 후 다시 눌러 주세요.");
    release = () => releaseLock(lockKey, token);
    try {
      const counts = await countMonthly(shop.id);
      remaining = remainingFor(shop.plan, feature, actor, counts);
      if (remaining.remaining <= 0) {
        throw new AiGateError(
          429,
          "quota_exceeded",
          `이번 달 ${FEATURES[feature].name} 횟수를 모두 썼어요. 다음 달 1일에 다시 채워져요.`,
          remaining,
        );
      }
    } catch (err) {
      await release();
      throw err;
    }
  }

  // 5) 하루 한도: 횟수에 넣지 않는 실패·자동 재생성 (P9·P3-1 은 넣지 않음)
  let dailyUsed = 0;
  if (feature !== "P9" && feature !== "P3-1") {
    try {
      dailyUsed = await countDailyUncounted(shop.id);
    } catch (err) {
      await release();
      throw err;
    }
    if (dailyUsed >= DAILY_UNCOUNTED_RETRY_CAP) {
      await release();
      // 운영자 알림 (가게 id 만)
      console.warn(`[ai] 하루 한도 도달 shop=${shop.id} used=${dailyUsed}`);
      throw new AiGateError(429, "daily_retry_cap", "오늘은 다시 만들기를 많이 해서 잠시 쉬어 가요. 내일 다시 시도해 주세요.", remaining);
    }
  }
  return { actor, counted, remaining, dailyUsed, release };
}
