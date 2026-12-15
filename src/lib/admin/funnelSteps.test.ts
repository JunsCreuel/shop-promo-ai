import { describe, expect, it } from "vitest";
import { ANON_STEPS, CLIENT_STEPS, summarizeConsult, summarizeFunnel, type FunnelDay } from "./funnelSteps";

/** 퍼널 요약: 횟수 단계는 더하고, 사람 단계는 기간 안 중복 없이, 앞 단계 대비 %, 이틀 이상 온 사람 */
const day = (hits: FunnelDay["hits"], users: FunnelDay["users"], active: string[] = []): FunnelDay => ({ hits, users, active });

describe("퍼널 요약", () => {
  const days = [
    day({ landing: 100, login: 20, pricing: 5 }, { signup: ["a", "b"], create: ["a", "b"], analyze: ["a"], pick: ["a"], download: [] }, ["a"]),
    day({ landing: 50, login: 10, pricing: 1 }, { signup: ["c"], create: ["a", "c"], analyze: ["a", "c"], pick: ["c"], download: ["c"] }, ["a", "c"]),
  ];
  const s = summarizeFunnel(days);
  const v = Object.fromEntries(s.rows.map((r) => [r.id, r.value]));

  it("로그인 전 단계는 횟수를 더한다", () => {
    expect(v.landing).toBe(150);
    expect(v.login).toBe(30);
    expect(s.side[0]).toMatchObject({ id: "pricing", value: 6 });
  });

  it("로그인 뒤 단계는 같은 사람을 한 번만 센다", () => {
    expect(v.signup).toBe(3);
    expect(v.create).toBe(3);
    expect(v.analyze).toBe(2);
    expect(v.pick).toBe(2);
    expect(v.download).toBe(1);
  });

  it("앞 단계 대비 % (첫 단계는 없음)", () => {
    expect(s.rows[0].rate).toBeNull();
    expect(s.rows.find((r) => r.id === "login")?.rate).toBe(20);
    expect(s.rows.find((r) => r.id === "download")?.rate).toBe(50);
  });

  it("이틀 이상 온 사람: a(두 날 모두), c 는 하루", () => {
    expect(s.returning).toBe(1);
    expect(s.activeUsers).toBe(3);
  });

  it("기록이 없으면 0 과 — 로", () => {
    const e = summarizeFunnel([day({}, {})]);
    expect(e.rows.every((r) => r.value === 0)).toBe(true);
    expect(e.rows.slice(1).every((r) => r.rate === null)).toBe(true);
    expect(e.returning).toBe(0);
  });
});

describe("상담 신청 길 요약", () => {
  const days = [day({ landing: 120, consult: 30, lead: 3 }, {}), day({ landing: 80, consult: 10, lead: 1 }, {})];

  it("방문 · 상담 버튼 · 신청을 더하고 방문 대비 신청 비율을 낸다", () => {
    expect(summarizeConsult(days)).toEqual({ visits: 200, clicks: 40, leads: 4, rate: 2 });
  });

  it("방문이 없으면 비율은 없음", () => {
    expect(summarizeConsult([day({}, {})])).toEqual({ visits: 0, clicks: 0, leads: 0, rate: null });
  });

  it("상담 버튼은 로그인 없이 화면이 알리고, 신청은 화면이 알리지 못한다 (서버만 기록)", () => {
    expect(ANON_STEPS).toContain("consult");
    expect(CLIENT_STEPS as readonly string[]).not.toContain("lead");
  });
});
