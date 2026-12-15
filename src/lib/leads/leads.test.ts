import { describe, expect, it } from "vitest";
import { LEAD_CHANNEL_ANNOUNCED, LEAD_CHANNEL_FROM, LEAD_CHANNELS, LEAD_INDUSTRIES, LEAD_KEEP, LEAD_STATUSES, isLeadStatus, leadChannelOpen, leadClosed, leadNotice } from "./leads";

/** 상담 신청: 접수 상태 넷, 보관 기한을 세는 상태, 원하는 채널 칸이 열리는 날 */
describe("상담 신청 규칙", () => {
  it("접수 상태는 신규 · 연락함 · 계약 · 보류", () => {
    expect(LEAD_STATUSES.map((s) => s.label)).toEqual(["신규", "연락함", "계약", "보류"]);
    expect(isLeadStatus("won")).toBe(true);
    expect(isLeadStatus("done")).toBe(false);
  });

  it("보관 기한은 상담을 마친 상태(연락함 · 보류)부터 센다 — 신규 · 계약은 세지 않는다", () => {
    expect(LEAD_STATUSES.filter((s) => leadClosed(s.id)).map((s) => s.id)).toEqual(["contacted", "hold"]);
  });

  it("원하는 채널 칸은 공고 7일 뒤부터, 관리자는 미리", () => {
    expect((Date.parse(LEAD_CHANNEL_FROM) - Date.parse(LEAD_CHANNEL_ANNOUNCED)) / 86_400_000).toBeGreaterThanOrEqual(7);
    const before = new Date(`${LEAD_CHANNEL_FROM}T00:00:00+09:00`).getTime() - 1;
    expect(leadChannelOpen(new Date(before))).toBe(false);
    expect(leadChannelOpen(new Date(before), "manager")).toBe(true);
    expect(leadChannelOpen(new Date(before + 1))).toBe(true);
  });

  it("업종 · 채널 값은 서버 글자 수 제한(20자) 안, 겹치지 않음", () => {
    for (const x of [...LEAD_INDUSTRIES, ...LEAD_CHANNELS]) expect(x.length, x).toBeLessThanOrEqual(20);
    expect(new Set(LEAD_INDUSTRIES).size).toBe(LEAD_INDUSTRIES.length);
    expect(new Set(LEAD_CHANNELS).size).toBe(LEAD_CHANNELS.length);
  });

  it("신청서 고지: 수집 항목 · 이용 목적 · 보유 기간 · 동의 거부, 보유 기간은 방침과 같은 1년", () => {
    expect(leadNotice(false).map((r) => r.label)).toEqual(["수집 항목", "이용 목적", "보유 기간", "동의 거부"]);
    expect(leadNotice(false)[0].value).not.toContain("채널");
    expect(leadNotice(true)[0].value).toContain("원하는 채널(선택)");
    expect(leadNotice(false)[2].value).toContain("1년");
    expect(LEAD_KEEP).toContain("1년");
    expect(leadNotice(false)[3].value).toMatch(/가능.*불가/);
  });

  it("신청서 고지 값은 문장으로 끝나지 않는다 (요 · 다 로 끝나는 줄 없음)", () => {
    for (const r of leadNotice(true)) expect(r.value, r.label).not.toMatch(/(요|니다)[.)]?$/);
  });
});
