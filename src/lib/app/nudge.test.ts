import { describe, expect, it } from "vitest";
import type { PlanItem } from "@/lib/clients/plan";
import { daysUntil, eulReul, inNudgeHours, pickNudge, planDate } from "./nudge";

const at = (iso: string) => new Date(iso);
const item = (
  id: string,
  when: string,
  title: string,
  status: PlanItem["status"] = "suggested",
): PlanItem => ({ id, when, kind: "인스타 게시물", title, why: "", status });
// 2026-12-12 11:00 KST
const NOW = at("2026-12-12T02:00:00Z");

describe("홍보 알림", () => {
  it("제안 날짜를 읽는다 (날짜 없는 제안은 null)", () => {
    expect(daysUntil(planDate("12월 15일", NOW)!, NOW)).toBe(3);
    expect(daysUntil(planDate("12월 12일(토)", NOW)!, NOW)).toBe(0);
    expect(planDate("12월 셋째 주", NOW)).toBeNull();
    expect(daysUntil(planDate("1월 2일", NOW)!, NOW)).toBe(21);
  });

  it("사흘 안으로 다가온 제안을 고르고, 이미 알린 것 · 지난 것 · 진행한 것은 뺀다", () => {
    const items = [
      item("p0", "12월 10일", "지난 것"),
      item("p1", "12월 14일", "밤 라떼 한정 소식"),
      item("p2", "12월 13일", "진행함", "approved"),
      item("p3", "12월 24일", "연말 영업시간 안내"),
    ];
    expect(
      pickNudge("2026-12", items, NOW, [], at("2026-12-11T00:00:00Z").toISOString())?.item.id,
    ).toBe("p1");
    expect(
      pickNudge("2026-12", items, NOW, ["2026-12:p1"], at("2026-12-11T00:00:00Z").toISOString()),
    ).toBeNull();
  });

  it("다가온 것이 없어도 이레 넘게 조용했으면 가장 가까운 제안", () => {
    const items = [item("p3", "12월 24일", "연말 영업시간 안내")];
    expect(pickNudge("2026-12", items, NOW, [], "")?.text).toBe(
      '다음 홍보로 12월 24일 인스타 게시물 "연말 영업시간 안내"를 준비해 볼까요?',
    );
    expect(
      pickNudge("2026-12", items, NOW, [], at("2026-12-09T00:00:00Z").toISOString()),
    ).toBeNull();
  });

  it("말은 날에 맞게 · 을/를", () => {
    expect(
      pickNudge("2026-12", [item("p1", "12월 13일", "밤 라떼 한정 소식")], NOW, [], "")?.text,
    ).toBe('내일은 인스타 게시물 "밤 라떼 한정 소식"을 준비할 때예요. 홍보물을 만들어 볼까요?');
    expect(eulReul("안내")).toBe("를");
    expect(eulReul("소식")).toBe("을");
  });

  it("한국 시간 오전 10시 ~ 오후 8시에만", () => {
    expect(inNudgeHours(NOW)).toBe(true);
    expect(inNudgeHours(at("2026-12-12T00:30:00Z"))).toBe(false);
    expect(inNudgeHours(at("2026-12-12T11:30:00Z"))).toBe(false);
  });
});

describe("앱 가게 등록 시행일", async () => {
  const { regOpen } = await import("@/lib/clients/app");
  it("12월 16일 한국 시간 0시부터", () => {
    expect(regOpen(new Date("2026-12-15T14:59:00Z"))).toBe(false);
    expect(regOpen(new Date("2026-12-15T15:00:00Z"))).toBe(true);
  });
});
