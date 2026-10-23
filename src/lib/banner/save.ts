import "server-only";
import { getBannerEntry, getGeneration, getSubscription, setBannerEntry, updateShop } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { isSubscriptionUsable, type AdoptedText, type BannerCopyEntry, type BannerSize, type SessionUser, type Shop } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { shortId } from "@/lib/utils/id";
import { toClientEntry, type ClientBannerEntry } from "./clientData";
import { bannerKey } from "@/lib/db/contentKeys";
import {
  NOTICE_ID_PATTERN,
  checkConditionsShort,
  cleanSlotTexts,
  type CleanSlotTexts,
  type SaveBannerCopyInput,
} from "./schemas";
import { MENU_BOARD_TARGET_ID, conditionsTooLong } from "./spec";
import { cleanLine, graphemeLength } from "./text";

/**
 * 배너 저장 (서버 전용). API(route.ts)는 로그인·가게 권한을 확인한 뒤 이 함수들을 부른다.
 */

/** 원장님은 구독이 살아 있어야 배너를 만들고 저장할 수 있다 (매니저는 관리 목적으로 언제나) */
export async function assertBannerPlanActive(user: SessionUser, shop: Shop): Promise<void> {
  if (user.role === "manager") return;
  if (!isSubscriptionUsable(await getSubscription(shop.id))) {
    throw new HttpError(403, "plan_not_allowed", "요금제 결제 후 배너를 만들고 다운로드할 수 있어요.");
  }
}

/** 생성 기록(output) 안의 모든 후보 문구 (P3: sizes[].slots[].candidates, P2: candidates) */
export function candidateTextsOf(output: unknown): Set<string> {
  const found = new Set<string>();
  const walk = (value: unknown, depth: number) => {
    if (depth > 8 || value === null || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, depth + 1));
      return;
    }
    for (const [key, item] of Object.entries(value)) {
      if (key === "candidates" && Array.isArray(item)) {
        item.forEach((c) => typeof c === "string" && found.add(cleanLine(c)));
      } else {
        walk(item, depth + 1);
      }
    }
  };
  walk(output, 0);
  return found;
}

/**
 * 문구의 출처를 서버가 정한다.
 * 화면이 "AI 후보"라고 보내도, 그 가게의 생성 기록(P3·P2)에 정말 그 후보가 있을 때만 source: "ai".
 * 아니면 원장님이 쓴 글(source: "owner")로 저장한다. (mvp-spec editedFields)
 */
async function resolveSources(shopId: string, texts: CleanSlotTexts) {
  const cache = new Map<string, Set<string> | null>();
  const candidatesFor = async (generationId: string) => {
    if (!cache.has(generationId)) {
      const generation = await getGeneration(shopId, generationId);
      const ok = generation && (generation.promptId === "P3" || generation.promptId === "P2");
      cache.set(generationId, ok ? candidateTextsOf(generation.output) : null);
    }
    return cache.get(generationId) ?? null;
  };

  const out: Partial<Record<BannerSize, Record<string, { text: string; source: "ai" | "owner"; generationId: string | null }>>> = {};
  for (const [size, slots] of Object.entries(texts) as Array<[BannerSize, CleanSlotTexts[BannerSize]]>) {
    for (const [slotId, slot] of Object.entries(slots ?? {})) {
      const candidates = slot.generationId ? await candidatesFor(slot.generationId) : null;
      const isAi = candidates !== null && candidates.has(slot.text);
      out[size] = {
        ...out[size],
        [slotId]: { text: slot.text, source: isAi ? "ai" : "owner", generationId: isAi ? slot.generationId : null },
      };
    }
  }
  return out;
}

/** 바뀌지 않은 칸은 예전 저장 시각을 그대로 둔다 */
function withTimestamps(
  sizes: Awaited<ReturnType<typeof resolveSources>>,
  previous: BannerCopyEntry | null,
): BannerCopyEntry["sizes"] {
  const now = nowIso();
  const out: BannerCopyEntry["sizes"] = {};
  for (const [size, slots] of Object.entries(sizes) as Array<[BannerSize, Record<string, Omit<AdoptedText, "updatedAt">>]>) {
    out[size] = Object.fromEntries(
      Object.entries(slots).map(([slotId, slot]) => {
        const before = previous?.sizes[size]?.[slotId];
        const same = before && before.text === slot.text && before.source === slot.source;
        return [slotId, { ...slot, updatedAt: same ? before.updatedAt : now }];
      }),
    );
  }
  return out;
}

/** 배너 문구 저장. 가게 권한은 이미 확인된 상태로 부른다 (shop = assertCanEditShop 결과). */
export async function saveBannerCopy(shop: Shop, input: SaveBannerCopyInput): Promise<ClientBannerEntry> {
  // 1) 대상 확인: 이 가게의 이벤트·공지인지
  let targetId: string;
  let previous: BannerCopyEntry | null = null;
  if (input.bannerType === "event") {
    if (!input.targetId || !shop.events.some((e) => e.id === input.targetId)) {
      throw new HttpError(404, "not_found", "이벤트를 찾을 수 없어요. 가게 정보에서 이벤트를 확인해 주세요.");
    }
    targetId = input.targetId;
    previous = await getBannerEntry(shop.id, "event", targetId);
  } else if (input.bannerType === "menuBoard") {
    targetId = MENU_BOARD_TARGET_ID;
    previous = await getBannerEntry(shop.id, "menuBoard", targetId);
  } else if (input.targetId) {
    if (!NOTICE_ID_PATTERN.test(input.targetId)) throw new HttpError(404, "not_found", "공지를 찾을 수 없어요.");
    targetId = input.targetId;
    previous = await getBannerEntry(shop.id, "notice", targetId);
    if (!previous) throw new HttpError(404, "not_found", "공지를 찾을 수 없어요.");
  } else {
    if (!input.notice) throw new HttpError(400, "invalid_request", "공지 내용을 먼저 써 주세요.");
    targetId = shortId("n");
  }

  // 2) 배경 사진: 이 가게 사진만
  if (input.photoId && !shop.photos.some((p) => p.id === input.photoId)) {
    throw new HttpError(400, "invalid_request", "고른 사진을 찾을 수 없어요.");
  }

  // 3) 문구: 칸·글자 수 검사 → 출처 확인
  const cleaned = cleanSlotTexts(input.bannerType, input.sizes);
  if (!cleaned.ok) throw new HttpError(400, "invalid_request", cleaned.message);
  const sizes = withTimestamps(await resolveSources(shop.id, cleaned.sizes), previous);

  const notice = input.bannerType === "notice" ? (input.notice ?? previous?.notice ?? null) : null;
  await setBannerEntry(shop.id, {
    bannerType: input.bannerType,
    targetId,
    photoId: input.photoId,
    notice,
    sizes,
  });
  const saved = await getBannerEntry(shop.id, input.bannerType, targetId);
  if (!saved) throw new Error("[banner] 저장한 배너를 다시 읽지 못했어요.");
  return toClientEntry(bannerKey(input.bannerType, targetId), saved);
}

/**
 * P3-1 로 줄인 조건 줄 저장 (원장님이 확인한 것만). events[].conditionsShort 에 크기별로 넣는다.
 * 빈 글("")을 보내면 그 크기의 줄인 조건을 지운다.
 */
export async function saveConditionsShort(
  shop: Shop,
  eventId: string,
  versions: Partial<Record<BannerSize, string>>,
): Promise<Partial<Record<BannerSize, string>>> {
  const event = shop.events.find((e) => e.id === eventId);
  if (!event) throw new HttpError(404, "not_found", "이벤트를 찾을 수 없어요.");
  const original = cleanLine(event.conditions);
  const next: Partial<Record<BannerSize, string>> = { ...event.conditionsShort };

  for (const [size, raw] of Object.entries(versions) as Array<[BannerSize, string]>) {
    if (cleanLine(raw) === "") {
      delete next[size];
      continue;
    }
    if (!conditionsTooLong(graphemeLength(original), size)) {
      throw new HttpError(400, "invalid_request", "조건이 이미 짧아서 줄일 필요가 없어요.");
    }
    const checked = checkConditionsShort(original, raw, size);
    if (!checked.ok) throw new HttpError(400, "invalid_request", checked.message);
    next[size] = checked.text;
  }

  // 가게 문서의 이벤트 중 이 이벤트의 conditionsShort 만 바꾼다 (updateShop 이 전체 검사 후 저장)
  const updated = await updateShop(shop.id, {
    events: shop.events.map((e) => (e.id === eventId ? { ...e, conditionsShort: next } : e)),
  });
  return updated.events.find((e) => e.id === eventId)?.conditionsShort ?? {};
}
