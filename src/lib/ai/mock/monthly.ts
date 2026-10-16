import type { VisitNotes } from "@/lib/types";
import { withJosa } from "@/lib/checks/text";
import { addDays } from "@/lib/utils/time";
import type { InstagramTopic, P7InstagramPost, P7Output, P7Params, P8DoneSummary, P8Output, P8Params, PromptShopData } from "../types";

/**
 * 가짜(mock) 월간 계획(P7)과 월간 리포트(P8).
 * 날짜는 params.calendarWeeks 범위 안에서만, 숫자는 입력에 있는 것만 쓴다.
 */

const TOPIC_DETAIL: Record<InstagramTopic, string> = {
  menuSpotlight: "대표 관리를 받는 동안의 편안한 느낌을 처음 오는 손님에게 소개한다.",
  spaceIntro: "조용히 쉬어 가는 관리 공간을 사진과 함께 보여 준다.",
  seasonalTip: "계절에 맞는 일상 피부 관리 팁을 전하고 가게 관리로 자연스럽게 잇는다.",
  eventPromo: "진행 중인 이벤트가 누구를 위한 것인지 알리고 자세한 조건은 아래 안내로 잇는다.",
  notice: "방문 메모에 적힌 이번 달 일정을 손님께 미리 알린다.",
};

const THEMES = ["대표 관리 알리기", "공간과 분위기 보여 주기", "계절 관리 팁 나누기", "이벤트 알리기", "다시 찾는 손님 챙기기"];

function clampDate(date: string, start: string, end: string): string {
  if (date < start) return start;
  if (date > end) return end;
  return date;
}

export function mockMonthlyPlan(
  data: PromptShopData,
  params: P7Params,
  inputs: { visitNotes: VisitNotes | null },
): P7Output {
  const plan = params.mode === "plan";
  const notes = inputs.visitNotes;
  const schedule = plan ? (notes?.monthSchedule ?? "").trim() : "";
  const event = data.events[0] ?? null;
  const menu = data.menus.find((m) => m.isSignature && m.description) ?? data.menus.find((m) => m.description) ?? null;
  const hasSpace = Boolean(data.intro || data.strengths.length > 0 || data.photos.some((p) => p.note));
  const topics: InstagramTopic[] = [
    ...(menu ? (["menuSpotlight"] as const) : []),
    "seasonalTip",
    ...(hasSpace ? (["spaceIntro"] as const) : []),
    ...(event ? (["eventPromo"] as const) : []),
  ];
  const photoIds = [...(notes?.photosTaken ?? []).map((p) => p.id), ...data.photos.map((p) => p.id)];
  const weeks = params.calendarWeeks;
  const total = params.quota.instagramPosts;
  const perWeek = weeks.map((_, i) => Math.floor(total / weeks.length) + (i < total % weeks.length ? 1 : 0));

  let topicIndex = 0;
  let photoIndex = 0;
  let noticePlanned = false;
  const outWeeks: P7Output["weeks"] = weeks.map((week, w) => {
    const posts: P7InstagramPost[] = [];
    for (let k = 0; k < perWeek[w]; k += 1) {
      const useNotice = plan && schedule && !noticePlanned && w === 0;
      const topic: InstagramTopic = useNotice ? "notice" : topics[topicIndex++ % topics.length];
      if (useNotice) noticePlanned = true;
      const photoId = photoIds.length > 0 ? photoIds[photoIndex++ % photoIds.length] : "";
      posts.push({
        suggestedDate: clampDate(addDays(week.startDate, 1 + k * 2), week.startDate, week.endDate),
        topic,
        format: plan && k === 0 && w === 1 && (notes?.photosTaken?.length ?? 0) > 0 ? "reels" : "feed",
        doer: plan ? "manager" : "owner",
        detail: TOPIC_DETAIL[topic],
        menuId: topic === "menuSpotlight" && menu ? menu.id : "",
        eventId: topic === "eventPromo" && event ? event.id : "",
        noticeText: topic === "notice" ? schedule : "",
        photoId,
        photoNeeded: photoId ? "" : "관리 공간을 낮에 세로로 찍은 사진",
      });
    }
    const banners: P7Output["weeks"][number]["banners"] = [];
    const placeNews: P7Output["weeks"][number]["placeNews"] = [];
    if (plan && w === 0) {
      if (event && params.quota.banners > 0) {
        banners.push({ bannerType: "event", reason: "이벤트를 알리는 배너가 필요해요.", detail: "이벤트 대상과 받는 관리를 강조한다.", neededBy: week.endDate, eventId: event.id, noticeText: "" });
      }
      if (schedule && params.quota.banners > banners.length) {
        banners.push({ bannerType: "notice", reason: "이번 달 일정을 미리 알려야 해요.", detail: "일정을 한눈에 보이게 알린다.", neededBy: week.endDate, eventId: "", noticeText: schedule });
      }
      if (event && params.quota.placeNews > 0) {
        placeNews.push({ suggestedDate: week.endDate, topic: "event", detail: "이벤트 소식을 플레이스에도 올린다.", eventId: event.id, noticeText: "" });
      }
    }
    if (plan && w === 1 && schedule && params.quota.placeNews > (event ? 1 : 0)) {
      placeNews.push({ suggestedDate: week.startDate, topic: "notice", detail: "이번 달 일정을 플레이스 소식으로 알린다.", eventId: "", noticeText: schedule });
    }
    return { weekIndex: week.weekIndex, theme: THEMES[w % THEMES.length], instagramPosts: posts, banners, placeNews };
  });

  const checks = [notes?.placeCheck ?? "", notes?.instagramCheck ?? ""]
    .flatMap((t) => t.split(/[,，·\n]/))
    .map((t) => t.trim())
    .filter((t) => t && !/\d/.test(t));
  return {
    monthGoal: {
      goal: /평일/.test(notes?.ownerConcerns ?? "") ? "평일 낮 시간대 손님에게 대표 관리를 꾸준히 알린다" : "대표 관리와 공간을 꾸준히 알려 처음 오는 손님이 편하게 예약하게 한다",
      reason: plan ? "방문 메모에 적힌 원장님 고민과 이번 달 일정에 맞춰 골랐어요." : "진행 중인 이벤트와 대표 메뉴를 중심으로 골랐어요.",
    },
    setupTasks: plan ? checks.slice(0, 5).map((t) => `${t} 정리하기`) : [],
    weeks: outWeeks,
    ownerAsks: ["관리 공간 사진을 둘째 주가 시작되기 전까지 세로로 찍어 보내 주세요."],
    checkMetrics: plan ? ["평일 낮 예약 건수", "첫 방문 손님 수"] : [],
    nextVisitChecks: plan ? ["새 사진이 플레이스에 반영됐는지 확인", "원장님께 이번 달 예약 흐름 여쭤보기", "매장 안 안내물이 잘 보이는지 확인"] : [],
  };
}

const COUNT_PHRASES: Array<[keyof P8DoneSummary["counts"], string, string]> = [
  ["instagramPosts", "인스타그램 게시물", "개"],
  ["placeNews", "플레이스 소식", "개"],
  ["banners", "배너", "개"],
  ["landingUpdates", "페이지 수정", "번"],
];

export function mockMonthlyReport(params: P8Params, inputs: { doneSummary: P8DoneSummary; ownerNumbers: string }): P8Output {
  const parts = COUNT_PHRASES.filter(([key]) => inputs.doneSummary.counts[key] > 0).map(
    ([key, label, unit]) => `${label} ${inputs.doneSummary.counts[key]}${unit}`,
  );
  const numbersUsed = COUNT_PHRASES.filter(([key]) => inputs.doneSummary.counts[key] > 0).map(([key, , unit]) => `${inputs.doneSummary.counts[key]}${unit}`);
  const manager = params.managerName || "담당 매니저";
  const lines = [
    `${params.ownerTitle}, 안녕하세요. ${withJosa(manager, "이에요", "예요")}.`,
    parts.length > 0 ? `이번 달에는 ${parts.join(", ")}를 함께 진행했어요.` : "이번 달에는 가게 정보와 페이지를 함께 점검했어요.",
    "방문 때 가게 사진과 플레이스 정보를 함께 살펴봤어요.",
    inputs.ownerNumbers.trim() ? "알려 주신 내용도 잘 받아 두었어요." : "",
    "다음 달에는 새 관리 사진을 보내 주시면 큰 도움이 돼요.",
    "다음 달 제안도 함께 정리해 두었어요.",
    `감사합니다. ${manager} 드림`,
  ].filter(Boolean);
  return {
    kakaoMessage: lines.join("\n"),
    nextMonthSuggestions: [
      { title: "대표 관리 사진 새로 찍기", why: "새 사진이 있으면 게시물과 플레이스 소식을 더 자주 올릴 수 있어요.", ownerAction: "관리 공간 사진을 보내 주세요." },
      { title: "평일 낮 손님 알리기", why: "평일 낮 시간이 빈다는 고민에 맞춰 꾸준히 알리면 좋아요.", ownerAction: "평일 낮 혜택을 정해 주세요." },
      { title: "플레이스 소식 꾸준히 올리기", why: "소식을 꾸준히 올리면 가게를 찾는 손님에게 잘 보여요.", ownerAction: "" },
    ],
    numbersUsed,
  };
}
