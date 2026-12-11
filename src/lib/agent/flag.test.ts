import { describe, expect, it } from "vitest";
import { agentAllowed, agentMode } from "./flag";

describe("PROMO_AGENT 스위치", () => {
  it("기본은 꺼짐", () => {
    expect(agentMode(undefined)).toBe("off");
    expect(agentMode("")).toBe("off");
    expect(agentMode("yes")).toBe("off");
    expect(agentAllowed("manager", "off")).toBe(false);
  });
  it("manager 는 관리자만, on 은 모두", () => {
    expect(agentMode(" Manager ")).toBe("manager");
    expect(agentAllowed("manager", "manager")).toBe(true);
    expect(agentAllowed("owner", "manager")).toBe(false);
    expect(agentAllowed("owner", "on")).toBe(true);
  });
});
