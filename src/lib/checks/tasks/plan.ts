import type { P7Output, P7Params, PromptShopData, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import type { VisitNotes } from "@/lib/types";
import { tidySpaces } from "../format";
import { extractNumberTokens } from "../numbers";
import { stripControlChars } from "../text";

/**
 * 월간 콘텐츠 계획(P7) 검사. engine-prompts.md "P7 서버에서 확인할 것".
 *
 * 다시 만들 문제(repairs): 주 번호·날짜 범위, 없는 이벤트 id·기간이 안 겹치는 이벤트, eventPromo·event 항목의 eventId 빠짐,
 *   notice 항목의 noticeText 가 방문 메모 일정에 없음, 입력에 없는 숫자, checkMetrics 의 숫자, quota 초과, plan 모드 개수
 * 경고(warnings): quota 보다 적음, eventPromo 가 절반 넘음, 같은 주제 세 번 연속, 같은 날 게시물 2개 이상
 * 정리(cleanup): 없는 menuId·photoId 는 비우고, suggest 모드에서 채우면 안 되는 배열은 비운다
 *
 * 마지막 회차에도 문제가 남으면 문제 있는 항목만 빼고 돌려준다 (매니저가 고쳐 확정한다).
 */

export interface PlanInputs {
  data: PromptShopData;
  visitNotes: VisitNotes | null;
  lastMonthNotes: string;
}

export interface PlanEvaluation {
  draft: P7Output;
  repairs: RepairReason[];
  /** 그대로 저장할 수 없는 문제 (주 구성이 틀림, 목표에 입력에 없는 숫자) */
  fatal: boolean;
  warnings: ServerCheckFinding[];
}

const warn = (path: string, reason: string, text = ""): ServerCheckFinding => ({ path, kind: "count", action: "warn", text, reason });

function clean(text: string, max = 500): string {
  return tidySpaces(stripControlChars(text ?? "", { keepNewlines: false })).slice(0, max);
}

function inRange(date: string, start: string, end: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= start && date <= end;
}

export function evaluateMonthlyPlan(output: P7Output, params: P7Params, inputs: PlanInputs): PlanEvaluation {
  const repairs: RepairReason[] = [];
  const warnings: ServerCheckFinding[] = [];
  let fatal = false;
  const weeksByIndex = new Map(params.calendarWeeks.map((w) => [w.weekIndex, w]));
  const monthStart = params.calendarWeeks[0]?.startDate ?? "";
  const monthEnd = params.calendarWeeks[params.calendarWeeks.length - 1]?.endDate ?? "";

  // 입력에 있는 숫자 (이 숫자만 근거로 쓸 수 있다). params 의 날짜는 날짜 칸에만 쓰므로 넣지 않는다.
  const inputNumbers = new Set(
    extractNumberTokens(JSON.stringify([inputs.data, inputs.visitNotes ?? {}, inputs.lastMonthNotes])).map((n) => String(Number(n))),
  );
  const foreignNumber = (text: string) => extractNumberTokens(text).find((n) => !inputNumbers.has(String(Number(n)))) ?? null;
  const checkNumbers = (path: string, text: string) => {
    const n = foreignNumber(text);
    if (n) repairs.push({ path, rejected: text, reason: `입력에 없는 숫자(${n})를 만들었어요.` });
    return !n;
  };

  const menuIds = new Set(inputs.data.menus.map((m) => m.id));
  const photoIds = new Set([...inputs.data.photos.map((p) => p.id), ...(inputs.visitNotes?.photosTaken ?? []).map((p) => p.id)]);
  const events = new Map(inputs.data.events.map((e) => [e.id, e]));
  const schedule = inputs.visitNotes?.monthSchedule ?? "";
  const eventOverlaps = (id: string) => {
    const e = events.get(id);
    if (!e) return false;
    return (!e.startDate || e.startDate <= monthEnd) && (!e.endDate || e.endDate >= monthStart);
  };
  /** eventId·noticeText 규칙. 통과하면 정리한 값을, 아니면 null */
  const refs = (path: string, kind: "event" | "notice" | "other", eventId: string, noticeText: string) => {
    let e = (eventId ?? "").trim();
    let n = (noticeText ?? "").trim();
    if (kind === "event") {
      if (!e || !eventOverlaps(e)) {
        repairs.push({ path: `${path}.eventId`, rejected: e, reason: e ? "이번 달과 기간이 겹치는 이벤트 id 가 아니에요." : "이벤트 항목에 eventId 가 없어요." });
        return null;
      }
      n = "";
    } else if (kind === "notice") {
      if (!n || !schedule.includes(n)) {
        repairs.push({ path: `${path}.noticeText`, rejected: n, reason: "공지 항목의 noticeText 는 방문 메모의 이번 달 일정 원문을 그대로 옮겨야 해요." });
        return null;
      }
      e = "";
    } else {
      if (e || n) warnings.push(warn(path, "이 주제에는 eventId·noticeText 를 쓰지 않아서 비웠어요."));
      e = "";
      n = "";
    }
    return { eventId: e, noticeText: n };
  };

  // monthGoal
  const monthGoal = { goal: clean(output.monthGoal?.goal ?? "", 300), reason: clean(output.monthGoal?.reason ?? "", 500) };
  if (!monthGoal.goal) {
    repairs.push({ path: "monthGoal.goal", rejected: "", reason: "이번 달 목표가 비어 있어요." });
    fatal = true;
  }
  if (!checkNumbers("monthGoal.goal", monthGoal.goal) || !checkNumbers("monthGoal.reason", monthGoal.reason)) fatal = true;

  // weeks: weekIndex 가 calendarWeeks 와 같아야 한다
  const outWeeks = output.weeks ?? [];
  const outIndexes = outWeeks.map((w) => w.weekIndex);
  const expected = params.calendarWeeks.map((w) => w.weekIndex);
  if (outIndexes.length !== expected.length || expected.some((i) => !outIndexes.includes(i)) || new Set(outIndexes).size !== outIndexes.length) {
    repairs.push({ path: "weeks", rejected: "", reason: `주 구성이 params.calendarWeeks(${expected.join(", ")})와 달라요.` });
    fatal = true;
  }

  const suggest = params.mode === "suggest";
  const weeks: P7Output["weeks"] = [];
  for (const [w, week] of outWeeks.entries()) {
    const range = weeksByIndex.get(week.weekIndex);
    if (!range) continue;
    const prefix = `weeks[${w}]`;
    const theme = clean(week.theme, 300);
    if (!checkNumbers(`${prefix}.theme`, theme)) continue;

    const instagramPosts: P7Output["weeks"][number]["instagramPosts"] = [];
    for (const [i, post] of (week.instagramPosts ?? []).entries()) {
      const path = `${prefix}.instagramPosts[${i}]`;
      if (!inRange(post.suggestedDate, range.startDate, range.endDate)) {
        repairs.push({ path: `${path}.suggestedDate`, rejected: post.suggestedDate, reason: `날짜가 그 주(${range.startDate}~${range.endDate}) 안이 아니에요.` });
        continue;
      }
      const detail = clean(post.detail, 400);
      if (!checkNumbers(`${path}.detail`, detail)) continue;
      const kind = post.topic === "eventPromo" ? "event" : post.topic === "notice" ? "notice" : "other";
      const r = refs(path, kind, post.eventId, post.noticeText);
      if (!r) continue;
      let menuId = (post.menuId ?? "").trim();
      if (menuId && !menuIds.has(menuId)) {
        warnings.push(warn(`${path}.menuId`, "없는 메뉴 id 라서 비웠어요.", menuId));
        menuId = "";
      }
      let photoId = (post.photoId ?? "").trim();
      if (photoId && !photoIds.has(photoId)) {
        warnings.push(warn(`${path}.photoId`, "없는 사진 id 라서 비웠어요.", photoId));
        photoId = "";
      }
      instagramPosts.push({
        suggestedDate: post.suggestedDate,
        topic: post.topic,
        format: suggest ? "feed" : post.format,
        doer: suggest ? "owner" : post.doer,
        detail,
        menuId,
        eventId: r.eventId,
        noticeText: r.noticeText,
        photoId,
        photoNeeded: photoId ? "" : clean(post.photoNeeded, 300),
      });
    }

    const banners: P7Output["weeks"][number]["banners"] = [];
    for (const [i, banner] of (suggest ? [] : week.banners ?? []).entries()) {
      const path = `${prefix}.banners[${i}]`;
      if (!inRange(banner.neededBy, range.startDate, range.endDate)) {
        repairs.push({ path: `${path}.neededBy`, rejected: banner.neededBy, reason: `날짜가 그 주(${range.startDate}~${range.endDate}) 안이 아니에요.` });
        continue;
      }
      const detail = clean(banner.detail, 400);
      const reason = clean(banner.reason, 300);
      if (!checkNumbers(`${path}.detail`, detail)) continue;
      const kind = banner.bannerType === "event" ? "event" : banner.bannerType === "notice" ? "notice" : "other";
      const r = refs(path, kind, banner.eventId, banner.noticeText);
      if (!r) continue;
      banners.push({ bannerType: banner.bannerType, reason, detail, neededBy: banner.neededBy, eventId: r.eventId, noticeText: r.noticeText });
    }

    const placeNews: P7Output["weeks"][number]["placeNews"] = [];
    for (const [i, news] of (suggest ? [] : week.placeNews ?? []).entries()) {
      const path = `${prefix}.placeNews[${i}]`;
      if (!inRange(news.suggestedDate, range.startDate, range.endDate)) {
        repairs.push({ path: `${path}.suggestedDate`, rejected: news.suggestedDate, reason: `날짜가 그 주(${range.startDate}~${range.endDate}) 안이 아니에요.` });
        continue;
      }
      const detail = clean(news.detail, 400);
      if (!checkNumbers(`${path}.detail`, detail)) continue;
      const r = refs(path, news.topic === "event" ? "event" : "notice", news.eventId, news.noticeText);
      if (!r) continue;
      placeNews.push({ suggestedDate: news.suggestedDate, topic: news.topic, detail, eventId: r.eventId, noticeText: r.noticeText });
    }
    if (suggest && ((week.banners ?? []).length > 0 || (week.placeNews ?? []).length > 0)) {
      warnings.push(warn(prefix, "주제 추천 모드에서는 배너·플레이스 소식을 계획하지 않아서 비웠어요."));
    }
    weeks.push({ weekIndex: week.weekIndex, theme, instagramPosts, banners, placeNews });
  }
  weeks.sort((a, b) => a.weekIndex - b.weekIndex);

  // 양: quota 를 넘으면 다시, 모자라면 경고
  const posts = weeks.flatMap((w) => w.instagramPosts);
  const totals = { instagramPosts: posts.length, banners: weeks.flatMap((w) => w.banners).length, placeNews: weeks.flatMap((w) => w.placeNews).length };
  for (const key of ["instagramPosts", "banners", "placeNews"] as const) {
    if (totals[key] > params.quota[key]) {
      repairs.push({ path: key, rejected: "", reason: `${key} 가 quota(${params.quota[key]})를 넘어요 (${totals[key]}개).` });
    } else if (totals[key] < params.quota[key]) {
      warnings.push(warn(key, `계획한 수(${totals[key]})가 quota(${params.quota[key]})보다 적어요.`));
    }
  }
  if (posts.filter((p) => p.topic === "eventPromo").length > posts.length / 2) {
    warnings.push(warn("instagramPosts", "이벤트 홍보 글이 게시물의 절반을 넘어요."));
  }
  const ordered = [...posts].sort((a, b) => a.suggestedDate.localeCompare(b.suggestedDate));
  for (let i = 2; i < ordered.length; i += 1) {
    if (ordered[i].topic === ordered[i - 1].topic && ordered[i].topic === ordered[i - 2].topic) {
      warnings.push(warn("instagramPosts", `같은 주제(${ordered[i].topic})가 세 번 연달아 와요.`));
      break;
    }
  }
  const byDate = new Map<string, number>();
  for (const p of posts) byDate.set(p.suggestedDate, (byDate.get(p.suggestedDate) ?? 0) + 1);
  for (const [date, count] of byDate) if (count >= 2) warnings.push(warn("instagramPosts", `${date} 에 게시물이 ${count}개예요.`));

  // 목록들
  const list = (items: string[], max: number) => (items ?? []).map((x) => clean(x, 300)).filter(Boolean).slice(0, max);
  let setupTasks = list(output.setupTasks, 10);
  let checkMetrics = list(output.checkMetrics, 3);
  let nextVisitChecks = list(output.nextVisitChecks, 5);
  const ownerAsks = list(output.ownerAsks, 10);
  checkMetrics = checkMetrics.filter((m, i) => {
    if (/[\p{Nd}]/u.test(m)) {
      repairs.push({ path: `checkMetrics[${i}]`, rejected: m, reason: "checkMetrics 에는 숫자 이름만 쓰고 값(숫자)은 쓰지 않아요." });
      return false;
    }
    return true;
  });
  if (suggest) {
    if (setupTasks.length || checkMetrics.length || nextVisitChecks.length) {
      warnings.push(warn("suggest", "주제 추천 모드에서는 setupTasks·checkMetrics·nextVisitChecks 를 비워요."));
    }
    setupTasks = [];
    checkMetrics = [];
    nextVisitChecks = [];
  } else {
    if (nextVisitChecks.length < 3) repairs.push({ path: "nextVisitChecks", rejected: "", reason: "다음 방문 확인 항목은 3~5개여야 해요." });
    if (checkMetrics.length < 2) repairs.push({ path: "checkMetrics", rejected: "", reason: "다음 달에 여쭤볼 숫자 이름은 2~3개여야 해요." });
  }

  return {
    draft: { monthGoal, setupTasks, weeks, ownerAsks, checkMetrics, nextVisitChecks },
    repairs: repairs.slice(0, 60),
    fatal,
    warnings,
  };
}
