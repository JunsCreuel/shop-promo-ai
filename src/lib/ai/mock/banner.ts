import type { BannerSize, BannerType } from "@/lib/types";
import type { CheckShopContext } from "@/lib/checks/copy";
import { bannerRules } from "@/lib/checks/tasks/landing";
import { checkCopy } from "@/lib/checks/copy";
import { graphemeLength, normalizeForCompare } from "@/lib/checks/text";
import type { P3Output, P3Params, P3_1Output, P3_1Params, PromptShopData } from "../types";
import { CTA_LINES, rotate, signatureMenu } from "./phrases";

/**
 * 가짜(mock) 배너 문구 (P3)와 조건 줄 줄이기 (P3-1).
 * 같은 순번 후보는 크기만 다른 같은 메시지가 되도록, 메시지마다 긴 표현 → 짧은 표현 목록(family)을 두고
 * 크기마다 그 크기에 들어가는 가장 긴 표현을 고른다.
 */

type Family = string[];

interface BannerInputs {
  bannerType: BannerType | "";
  season: string;
  targetEvent: unknown;
  noticeInput: unknown;
  variant?: number;
}

function eventOf(value: unknown): { title?: string; target?: string; conditions?: string } | null {
  return value && typeof value === "object" ? (value as { title?: string; target?: string; conditions?: string }) : null;
}

function noticeKind(value: unknown): string {
  const kind = value && typeof value === "object" ? (value as { kind?: unknown }).kind : "";
  return typeof kind === "string" ? kind.trim() : "";
}

export function bannerFamilies(slotId: string, data: PromptShopData, inputs: BannerInputs): Family[] {
  const type = inputs.bannerType || "event";
  const season = inputs.season;
  const menu = signatureMenu(data);
  const event = eventOf(inputs.targetEvent);
  const firstVisit = /첫|처음|신규/.test(`${event?.target ?? ""} ${event?.title ?? ""}`);
  const kind = noticeKind(inputs.noticeInput);

  if (type === "event") {
    if (slotId === "title") {
      return [
        firstVisit ? ["첫 방문 손님 이벤트", "첫 방문 이벤트", "첫 방문"] : [],
        season ? [`${season} 관리 이벤트`, `${season} 이벤트`] : [],
        menu ? [`${menu.name} 이벤트`, "관리 이벤트"] : [],
        ["진행 중인 이벤트", "이벤트 안내", "이벤트"],
        ["함께하는 관리 이벤트", "함께하는 이벤트", "이벤트 소식"],
      ].filter((f) => f.length > 0);
    }
    if (slotId === "subtitle") {
      return [
        ["편안하게 쉬어 가는 관리 시간을 준비했어요", "편안하게 쉬어 가는 관리 시간", "편안한 관리 시간"],
        ["자세한 조건은 아래 안내를 확인해 주세요", "조건은 아래 안내를 확인해 주세요", "조건은 아래를 확인해 주세요"],
        menu ? [`${menu.name}, 편안하게 받아 보세요`, "편안하게 받아 보세요"] : [],
      ].filter((f) => f.length > 0);
    }
    if (slotId === "ctaLine") return CTA_LINES[data.booking.channel].map((line) => [line]);
  }
  if (type === "notice") {
    if (slotId === "title") return [kind ? [`${kind} 안내`, kind] : [], ["공지 안내", "공지"], kind ? [`${kind} 소식`, "소식"] : ["알려 드려요"]].filter((f) => f.length > 0);
    if (slotId === "subtitle") {
      return [
        ["방문 전에 일정을 한 번 확인해 주세요", "방문 전 일정을 확인해 주세요", "일정을 확인해 주세요"],
        ["이용에 참고해 주시면 감사해요", "이용에 참고해 주세요", "참고해 주세요"],
      ];
    }
    if (slotId === "ctaLine") return [["예약 일정을 미리 확인해 주세요", "예약 일정을 확인해 주세요"], ["방문 전 일정을 확인해 주세요", "일정을 확인해 주세요"]];
  }
  if (type === "menuBoard") {
    if (slotId === "header") return [["관리 메뉴 안내", "메뉴 안내"], season ? [`${season} 추천 관리`, "추천 관리"] : [], ["우리 가게 메뉴", "메뉴판"]].filter((f) => f.length > 0);
    if (slotId === "tagline") {
      return [
        ["편안하게 쉬어 가는 관리를 소개해요", "쉬어 가는 관리를 소개해요", "편안한 관리"],
        ["조용히 쉬어 가는 관리 시간", "쉬어 가는 관리 시간", "쉬어 가는 시간"],
        data.name ? [`${data.name}의 관리 메뉴예요`, "관리 메뉴를 소개해요"] : ["관리 메뉴를 소개해요", "메뉴를 소개해요"],
      ].filter((f) => f.length > 0);
    }
  }
  return [["편안한 관리 시간", "편안한 관리", "편안함"]];
}

/** P2 배너 칸용: 표현을 모두 펼친 목록 */
export function bannerSlotOptions(slotId: string, data: PromptShopData, inputs: BannerInputs): string[] {
  return rotate(bannerFamilies(slotId, data, inputs).flat(), inputs.variant ?? 0);
}

/** P3 가짜 결과 */
export function mockBanner(data: PromptShopData, params: P3Params, inputs: BannerInputs, ctx: CheckShopContext): P3Output {
  const slotIds = params.sizes[0]?.slots.map((s) => s.slotId) ?? [];
  const chosen = new Map<string, Array<Partial<Record<BannerSize, string>>>>();
  for (const slotId of slotIds) {
    const count = Math.max(...params.sizes.map((s) => s.slots.find((x) => x.slotId === slotId)?.count ?? 0));
    const families = [...bannerFamilies(slotId, data, { ...inputs, bannerType: params.bannerType, season: params.season }), ["편안한 관리 시간", "편안한 관리", "편안함"]];
    const picks: Array<Partial<Record<BannerSize, string>>> = [];
    const seen = new Map<BannerSize, Set<string>>();
    for (const family of families) {
      if (picks.length >= count) break;
      const pick: Partial<Record<BannerSize, string>> = {};
      let ok = true;
      for (const { size, slots } of params.sizes) {
        const config = slots.find((x) => x.slotId === slotId);
        if (!config) continue;
        const text = family.find((t) => !checkCopy(t, ctx, bannerRules(config, `${slotId}`)).rejected && !seen.get(size)?.has(normalizeForCompare(t)));
        if (!text) {
          ok = false;
          break;
        }
        pick[size] = text;
      }
      if (!ok) continue;
      for (const [size, text] of Object.entries(pick) as Array<[BannerSize, string]>) {
        if (!seen.has(size)) seen.set(size, new Set());
        seen.get(size)!.add(normalizeForCompare(text));
      }
      picks.push(pick);
    }
    chosen.set(slotId, picks);
  }
  return {
    sizes: params.sizes.map(({ size, slots }) => ({
      size,
      slots: slots.map((slot) => ({ slotId: slot.slotId, candidates: (chosen.get(slot.slotId) ?? []).map((p) => p[size] ?? "").filter(Boolean) })),
    })),
    recommendedPhotoId: data.photos[0]?.id ?? "",
    notApplied: "",
  };
}

/** 조건 원문을 짧게 바꾸는 규칙 (숫자는 건드리지 않는다) */
const SHORTEN_RULES: Array<[RegExp, string]> = [
  [/다른 이벤트와는? 중복(으로)? 적용되지 않습니다\.?/g, "타 이벤트 중복 불가"],
  [/다른 이벤트와 중복 적용 불가/g, "타 이벤트 중복 불가"],
  [/다른 이벤트와 중복 불가/g, "타 이벤트 중복 불가"],
  [/중복 적용 불가/g, "중복 불가"],
  [/첫 방문 손님/g, "첫 방문"],
  [/고객님/g, ""],
  [/가능합니다\.?/g, "가능"],
  [/합니다\.?|입니다\.?/g, ""],
];

/** P3-1 가짜 결과 */
export function mockConditions(params: P3_1Params, targetEvent: unknown): P3_1Output {
  const conditions = eventOf(targetEvent)?.conditions ?? "";
  return {
    versions: params.sizes.map(({ size, maxChars }) => {
      const droppedParts: string[] = [];
      let text = conditions;
      for (const [pattern, replacement] of SHORTEN_RULES) {
        text = text.replace(pattern, (found) => {
          droppedParts.push(found);
          return replacement;
        });
      }
      text = text.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
      if (graphemeLength(text) > maxChars) {
        const tighter = text.replace(/,\s*/g, "·");
        if (tighter !== text) droppedParts.push(", ");
        text = tighter;
      }
      return { size, text, keptAllConditions: graphemeLength(text) <= maxChars, droppedParts };
    }),
  };
}
