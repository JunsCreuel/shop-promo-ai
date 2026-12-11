import { afterEach, describe, expect, it } from "vitest";
import { claudeAuthMode, getAiMode } from "./env";

/** Claude 인증 방식 고르기 (2026-11-19 API 키 만료 → 페더레이션) */
describe("claudeAuthMode", () => {
  const keys = [
    "ANTHROPIC_FEDERATION_RULE_ID",
    "ANTHROPIC_ORGANIZATION_ID",
    "ANTHROPIC_API_KEY",
    "AI_MODE",
  ] as const;
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  afterEach(() => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });
  const set = (env: Partial<Record<(typeof keys)[number], string>>) => {
    for (const k of keys) delete process.env[k];
    Object.assign(process.env, env);
  };

  it("규칙 ID 와 조직 ID 가 둘 다 있으면 페더레이션 (남아 있는 API 키보다 먼저)", () => {
    set({
      ANTHROPIC_FEDERATION_RULE_ID: "fdrl_x",
      ANTHROPIC_ORGANIZATION_ID: "org",
      ANTHROPIC_API_KEY: "old",
    });
    expect(claudeAuthMode()).toBe("federation");
  });
  it("하나만 있으면 페더레이션이 아니다", () => {
    set({ ANTHROPIC_FEDERATION_RULE_ID: "fdrl_x", ANTHROPIC_API_KEY: "k" });
    expect(claudeAuthMode()).toBe("key");
    set({ ANTHROPIC_ORGANIZATION_ID: "org" });
    expect(claudeAuthMode()).toBeNull();
  });
  it("인증이 없으면 AI 는 mock, 페더레이션만 있어도 live", () => {
    set({ AI_MODE: "live" });
    expect(getAiMode()).toBe("mock");
    set({
      AI_MODE: "live",
      ANTHROPIC_FEDERATION_RULE_ID: "fdrl_x",
      ANTHROPIC_ORGANIZATION_ID: "org",
    });
    expect(getAiMode()).toBe("live");
  });
});
