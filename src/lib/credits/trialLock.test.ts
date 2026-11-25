import { describe, expect, it } from "vitest";
import { TRIAL_LOCK_LABEL, trialLocked, trialLockedMessage } from "./trialLock";

/** P-008 R1 (2026-11-25 팀장 결정): 무료 체험 = 홍보물 하나. 사진 편집·쿠폰 다운로드는 "화면용·인쇄용 전용" */
describe("무료 체험 잠금", () => {
  it("체험(free)만 잠그고, 관리자(무제한)·유료 등급은 열림", () => {
    expect(trialLocked({ plan: "free", unlimited: false })).toBe(true);
    expect(trialLocked({ plan: "free", unlimited: true })).toBe(false);
    expect(trialLocked({ plan: "starter", unlimited: false })).toBe(false);
  });
  it("잠금 표시와 문장", () => {
    expect(TRIAL_LOCK_LABEL).toBe("화면용·인쇄용 전용");
    expect(trialLockedMessage("사진 편집")).toBe("사진 편집은 화면용·인쇄용 전용이에요.");
    expect(trialLockedMessage("쿠폰")).toBe("쿠폰은 화면용·인쇄용 전용이에요.");
    expect(trialLockedMessage("배경 지우기")).toBe("배경 지우기는 화면용·인쇄용 전용이에요.");
  });
});
