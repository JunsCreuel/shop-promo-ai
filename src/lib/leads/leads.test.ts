import { describe, expect, it } from "vitest";
import { LEAD_CHANNEL_ANNOUNCED, LEAD_CHANNEL_FROM, LEAD_CHANNELS, LEAD_INDUSTRIES, LEAD_STATUSES, isLeadStatus, leadChannelOpen, leadClosed } from "./leads";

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
});
