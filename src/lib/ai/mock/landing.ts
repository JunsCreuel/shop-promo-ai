import type { CheckShopContext } from "@/lib/checks/copy";
import { bannerRules, landingRules } from "@/lib/checks/tasks/landing";
import type { CopySlotConfig, P1Output, P1Params, P2Output, P2Params, PromptShopData } from "../types";
import { bannerSlotOptions } from "./banner";
import { CTA_LABELS, NEEDS_CHECK, categoryOf, pickPassing, placeName, rotate, seedOf, signatureMenu, withEuro, withJosa } from "./phrases";

/**
 * 가짜(mock) 랜딩 문구 (P1, P2). 가게 데이터에 근거가 있을 때만 그 내용을 쓰고,
 * 근거가 없으면 문서 규칙대로 "(확인 필요)"와 missingInfo 를 낸다.
 */

interface Fact {
  title: string;
  desc: string;
}

function benefitFacts(data: PromptShopData): Fact[] {
  const facts: Fact[] = [];
  const fv = data.firstVisitFacts;
  const strengths = data.strengths.join(" ");
  if (fv.careBy || /직접|1인/.test(strengths)) facts.push({ title: "원장 직접 관리", desc: "상담부터 마무리까지 원장님이 직접 챙겨요." });
  if (/상담/.test(strengths) || /상담/.test(data.intro)) facts.push({ title: "꼼꼼한 상담", desc: "관리 전에 원하시는 방향을 먼저 여쭤봐요." });
  if (/공간|개별|프라이빗|독립/.test(strengths)) facts.push({ title: "개별 관리 공간", desc: "따로 나뉜 공간에서 조용히 쉬어 가실 수 있어요." });
  if (fv.membershipPolicy) facts.push({ title: "회원권 권유 없이", desc: "원하시는 관리만 편하게 받아 보실 수 있어요." });
  if (fv.amenities) facts.push({ title: "관리 후에도 편하게", desc: `${withJosa(fv.amenities, "이", "가")} 준비되어 있어요.` });
  if (fv.afterCare) facts.push({ title: "관리 후 바로 일정", desc: "관리 후 일정이 있어도 편하게 오실 수 있어요." });
  if (data.parking) facts.push({ title: "차로 오셔도 편하게", desc: "주차할 수 있어서 차로 오셔도 편하게 들르실 수 있어요." });
  return facts;
}

function recommendations(data: PromptShopData): string[] {
  const list: string[] = [];
  const descriptions = data.menus.map((m) => m.description).join(" ");
  const strengths = data.strengths.join(" ");
  if (/건조|수분|보습/.test(descriptions)) list.push("피부가 건조하게 느껴지는 분");
  if (/각질|피부결/.test(descriptions)) list.push("피부결을 정돈하고 싶은 분");
  if (/어깨|목|데콜테|바디|등/.test(descriptions)) list.push("어깨가 자주 무겁게 느껴지는 분");
  if (/공간|개별|조용/.test(strengths) || data.firstVisitFacts.careBy) list.push("조용히 혼자 관리받고 싶은 분");
  if (data.firstVisitFacts.membershipPolicy) list.push("회원권 권유가 부담스러운 분");
  if (data.firstVisitFacts.afterCare) list.push("관리 후 바로 일정이 있는 분");
  if (data.firstVisitFacts.menWelcome) list.push("편하게 관리받고 싶은 남성 손님");
  return list;
}

function faqs(data: PromptShopData): Array<{ q: string; a: string }> {
  const fv = data.firstVisitFacts;
  const list: Array<{ q: string; a: string }> = [];
  if (fv.membershipPolicy) list.push({ q: "회원권을 꼭 끊어야 하나요?", a: `${fv.membershipPolicy}. 원하시는 관리만 편하게 받으실 수 있어요.` });
  if (fv.careBy) list.push({ q: "원장님이 직접 관리하시나요?", a: `${withEuro(fv.careBy)} 진행해요. 처음 오셔도 편하게 물어봐 주세요.` });
  if (fv.afterCare) list.push({ q: "관리 후 바로 화장할 수 있나요?", a: `${fv.afterCare}. 자세한 내용은 방문 전에 편하게 물어봐 주세요.` });
  if (fv.amenities) list.push({ q: "세안하거나 화장을 고칠 곳이 있나요?", a: `${withJosa(fv.amenities, "이", "가")} 준비되어 있어요.` });
  if (fv.menWelcome) list.push({ q: "남성도 관리받을 수 있나요?", a: `${fv.menWelcome}. 예약할 때 편하게 말씀해 주세요.` });
  if (data.parking) list.push({ q: "주차할 수 있나요?", a: `${data.parking}. 방문 전에 편하게 물어봐 주세요.` });
  const booking: Record<string, string> = {
    naverBooking: "네이버 예약으로 편하게 예약하실 수 있어요.",
    kakaoChannel: "카톡으로 편하게 문의해 주세요.",
    phone: "전화로 편하게 예약해 주세요.",
    instagramDm: "DM으로 편하게 문의해 주세요.",
    website: "예약 페이지에서 편하게 예약하실 수 있어요.",
  };
  if (booking[data.booking.channel]) list.push({ q: "예약은 어떻게 하나요?", a: booking[data.booking.channel] });
  return list;
}

function locationOptions(data: PromptShopData): string[] {
  const { landmark, station, stationExit, searchNames, neighborhood } = data.region;
  const list: string[] = [];
  if (landmark) list.push(withJosa(landmark, "이에요", "예요"));
  if (station && stationExit) list.push(`${station} ${stationExit}에서 가까워요`);
  if (station) list.push(`${station} 근처에 있어요`);
  if (searchNames[0]) list.push(`${searchNames[0]} 근처에 있어요`);
  if (neighborhood) list.push(`${neighborhood}에 있어요`);
  return list;
}

/** 칸 하나의 후보 재료. null = 근거 없음 → "(확인 필요)" */
export function landingSlotOptions(slot: CopySlotConfig, data: PromptShopData, variant = 0): string[] | null {
  const id = slot.slotId;
  const name = data.name;
  const place = placeName(data);
  const category = categoryOf(data);
  const menu = signatureMenu(data);
  let m: RegExpMatchArray | null;

  if (id === "hero.headline") {
    return rotate(
      [
        data.region.neighborhood ? `${data.region.neighborhood} 골목의 조용한 관리실` : "",
        name ? `${name}에서 쉬어 가는 시간` : "",
        menu ? `${withEuro(menu.name)} 채우는 편안함` : "",
        "편안하게 쉬어 가는 관리실",
        "조용히 쉬어 가는 시간",
        "차분한 관리 시간",
      ].filter(Boolean),
      variant,
    );
  }
  if (id === "hero.subcopy") {
    return rotate(
      [
        place ? `${place}에서 편안하게 쉬어 가실 수 있는 ${withJosa(category, "이에요", "예요")}` : "",
        `바쁜 하루 끝에 조용히 쉬어 가실 수 있는 ${withJosa(category, "이에요", "예요")}`,
        name ? `${name}에서 나에게 맞는 관리를 편안하게 받아 보세요` : "",
        "나를 위해 잠시 쉬어 가는 편안한 관리 시간이에요",
      ].filter(Boolean),
      variant,
    );
  }
  if (id === "hero.ctaLabel") return rotate(CTA_LABELS[data.booking.channel], variant);
  if ((m = id.match(/^benefit(\d+)\.(title|desc)$/))) {
    const fact = benefitFacts(data)[Number(m[1]) - 1];
    if (!fact) return null;
    return [m[2] === "title" ? fact.title : fact.desc];
  }
  if ((m = id.match(/^recommend(\d+)$/))) {
    const item = recommendations(data)[Number(m[1]) - 1];
    return item ? [item] : null;
  }
  if ((m = id.match(/^faq(\d+)\.(question|answer)$/))) {
    const item = faqs(data)[Number(m[1]) - 1];
    if (!item) return null;
    return [m[2] === "question" ? item.q : item.a];
  }
  if ((m = id.match(/^menu\.(.+)\.intro$/))) {
    const target = data.menus.find((x) => x.id === m![1]);
    const menuName = target?.name ?? "";
    return rotate(
      [
        menuName ? `${withJosa(menuName, "은", "는")} 편안한 관리를 원하시는 분께 맞는 관리예요. 받는 동안 차분하게 쉬어 가실 수 있어요.` : "",
        menuName ? `${menuName}, 편안하게 쉬고 싶은 분께 권해요. 받는 동안 한결 편안한 시간을 보내실 수 있어요.` : "",
        "편안한 관리를 원하시는 분께 맞아요. 받는 동안 차분하게 쉬어 가세요.",
        "조용히 쉬고 싶은 분께 맞는 관리예요. 받는 동안 편안하게 머물러 주세요.",
      ].filter(Boolean),
      variant,
    );
  }
  if ((m = id.match(/^event\.(.+)\.intro$/))) {
    const event = data.events.find((x) => x.id === m![1]);
    return rotate(
      [
        event?.target ? `${withJosa(event.target, "을", "를")} 위해 준비한 이벤트예요` : "",
        "자세한 조건은 아래 안내를 확인해 주세요",
        "가볍게 들러 보시기 좋은 이벤트예요",
        "편하게 문의해 주세요",
      ].filter(Boolean),
      variant,
    );
  }
  if (id === "location.guide") {
    const list = locationOptions(data);
    return list.length > 0 ? list : null;
  }
  if (id === "closing.line") {
    return rotate(
      ["편안한 시간 보내러 들러 주세요", name ? `${name}에서 기다릴게요` : "", "편하게 예약하고 찾아 주세요", "가볍게 들러 쉬어 가세요"].filter(Boolean),
      variant,
    );
  }
  return null;
}

/** "(확인 필요)" 칸에 원장님이 입력할 것 */
export function neededFor(slotId: string): string {
  if (slotId.startsWith("benefit")) return "원장님, 가게 장점(강점)이나 첫 방문 안내를 입력해 주세요.";
  if (slotId.startsWith("recommend")) return "메뉴 설명이나 가게 장점을 입력해 주세요.";
  if (slotId.startsWith("faq")) return "첫 방문 안내(회원권, 관리 후 화장, 주차 등)를 입력해 주세요.";
  if (slotId.startsWith("location")) return "가까운 역이나 랜드마크를 입력해 주세요.";
  return "이 칸을 채울 정보를 가게 정보에 입력해 주세요.";
}

const GENERIC_BY_LENGTH = ["편안한 관리 시간", "차분한 관리", "편안한 쉼", "쉬어 가요", "편안함"];

/** P1 가짜 결과 */
export function mockLanding(data: PromptShopData, params: P1Params, ctx: CheckShopContext): P1Output {
  const slots: P1Output["slots"] = [];
  const missingInfo: P1Output["missingInfo"] = [];
  // group 짝은 같은 근거로 맞춘다: 한쪽이 근거가 없으면 둘 다 "(확인 필요)"
  const noBasisGroups = new Set(params.slots.filter((s) => s.group && landingSlotOptions(s, data) === null).map((s) => s.group));
  for (const slot of params.slots) {
    const options = noBasisGroups.has(slot.group) && slot.group ? null : landingSlotOptions(slot, data);
    if (options === null) {
      slots.push({ slotId: slot.slotId, candidates: [NEEDS_CHECK] });
      missingInfo.push({ slotId: slot.slotId, needed: neededFor(slot.slotId) });
      continue;
    }
    const picked = pickPassing(options, slot.count, ctx, (i) => landingRules(slot, `${slot.slotId}[${i}]`), GENERIC_BY_LENGTH);
    slots.push({ slotId: slot.slotId, candidates: picked });
    const menuId = slot.slotId.match(/^menu\.(.+)\.intro$/)?.[1];
    if (menuId && !data.menus.find((x) => x.id === menuId)?.description) {
      missingInfo.push({ slotId: slot.slotId, needed: "메뉴 설명을 입력해 주세요." });
    }
  }
  return { slots, missingInfo };
}

const OFF_RULE_REQUEST = /가격|할인|퍼센트|%|\d|최저|가성비|싸|저렴|무료|효과|보장|최고/;

/** P2 가짜 결과 */
export function mockSlot(
  data: PromptShopData,
  params: P2Params,
  inputs: { currentText: string; ownerRequest: string; targetEvent: unknown; noticeInput: unknown },
  ctx: CheckShopContext,
): P2Output {
  const variant = seedOf(`${inputs.currentText}|${inputs.ownerRequest}`) + 1;
  const isBanner = params.surface === "banner";
  const notApplied = OFF_RULE_REQUEST.test(inputs.ownerRequest)
    ? "원장님, 가격·할인 같은 숫자나 효과를 약속하는 말은 규칙상 문구에 넣지 않았어요. 가격과 혜택은 템플릿이 자동으로 보여 줘요."
    : "";
  const options = isBanner
    ? bannerSlotOptions(params.slot.slotId, data, {
        bannerType: params.bannerType || "event",
        season: params.season,
        targetEvent: inputs.targetEvent,
        noticeInput: inputs.noticeInput,
        variant,
      })
    : landingSlotOptions(params.slot, data, variant);
  if (!isBanner && options === null) {
    return { candidates: [NEEDS_CHECK], notApplied, missingInfo: [neededFor(params.slot.slotId)] };
  }
  const shorter = /짧게|간단/.test(inputs.ownerRequest);
  const pool = (options ?? []).filter((t) => t !== inputs.currentText);
  if (shorter) pool.sort((a, b) => a.length - b.length);
  const rules = (i: number) =>
    isBanner ? bannerRules(params.slot, `${params.slot.slotId}[${i}]`) : landingRules(params.slot, `${params.slot.slotId}[${i}]`);
  const candidates = pickPassing(
    pool,
    params.count,
    ctx,
    rules,
    GENERIC_BY_LENGTH.filter((t) => t !== inputs.currentText),
  );
  return { candidates, notApplied, missingInfo: [] };
}
