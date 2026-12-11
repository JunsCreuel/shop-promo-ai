import { describe, expect, it } from "vitest";
import {
  TRIAL_PER_DAY,
  TRIAL_PER_IP_PER_DAY,
  decideTrial,
  emptyGate,
  ipKey,
  outOfCreditsMessage,
  summarizeGate,
  trialStateOf,
  type GateState,
} from "./trialGate";

/**
 * 무료 체험 반복 막기 (2026-11-19 보안 점검, 사용자 선택 ①+②):
 * ① 같은 인터넷 연결(IP)에서는 하루 3계정까지만 무료 체험 크레딧 — 그 뒤 가입은 되지만 체험 없음
 * ② 무료 체험은 하루 전체 100건까지 — 넘으면 "오늘 무료 체험이 마감됐어요"
 * 못 받은 계정은 "기다림"으로 두고, 다음에 로그인할 때 다시 본다 (바쁜 날 막힌 손님이 다음 날 받게)
 */
const run = (state: GateState, ip: string, signup = true) => decideTrial(state, ipKey(ip), signup);

describe("무료 체험 문", () => {
  it("숫자: 같은 연결 하루 3계정, 하루 전체 100건", () => {
    expect(TRIAL_PER_IP_PER_DAY).toBe(3);
    expect(TRIAL_PER_DAY).toBe(100);
  });

  it("같은 연결에서 3계정까지 받고 4번째부터는 연결 때문에 못 받는다", () => {
    let s = emptyGate();
    const got: (string | true)[] = [];
    for (let i = 0; i < 5; i++) {
      const d = run(s, "1.2.3.4");
      got.push(d.grant ? true : d.reason);
      s = d.next;
    }
    expect(got).toEqual([true, true, true, "ip", "ip"]);
    // 다른 연결은 그대로 받는다
    expect(run(s, "5.6.7.8").grant).toBe(true);
  });

  it("하루 전체 100건이 차면 어느 연결이든 마감", () => {
    let s = emptyGate();
    for (let i = 0; i < TRIAL_PER_DAY; i++) {
      const d = run(s, `10.0.${Math.floor(i / 200)}.${i % 200}`);
      expect(d.grant).toBe(true);
      s = d.next;
    }
    const d = run(s, "9.9.9.9");
    expect(d.grant).toBe(false);
    expect(d.grant ? null : d.reason).toBe("daily");
    expect(d.next.granted).toBe(TRIAL_PER_DAY);
  });

  it("못 받은 계정이 다시 와도(로그인) 가입 수는 늘지 않고, 자리가 있으면 받는다", () => {
    let s = emptyGate();
    for (let i = 0; i < 3; i++) s = run(s, "1.2.3.4").next;
    // 같은 날 같은 연결로 다시 오면 여전히 못 받음, 가입 수는 그대로 3
    const again = run(s, "1.2.3.4", false);
    expect(again.grant).toBe(false);
    expect(again.next.ips[ipKey("1.2.3.4")].s).toBe(3);
    // 다음 날(빈 문)이면 받는다
    expect(run(emptyGate(), "1.2.3.4", false).grant).toBe(true);
  });

  it("IP 를 그대로 저장하지 않는다 (알아볼 수 없는 짧은 열쇠)", () => {
    const k = ipKey("203.0.113.7");
    expect(k).not.toContain("203");
    expect(k).toMatch(/^[a-f0-9]{16}$/);
    expect(ipKey("203.0.113.7")).toBe(k);
    expect(ipKey("203.0.113.8")).not.toBe(k);
  });

  it("관리자 통계: 받음 · 막힘(연결 · 마감) · 같은 연결 2번 이상 가입한 곳", () => {
    let s = emptyGate();
    for (let i = 0; i < 5; i++) s = run(s, "1.2.3.4").next;
    for (let i = 0; i < 2; i++) s = run(s, "5.6.7.8").next;
    s = run(s, "9.9.9.9").next;
    expect(summarizeGate(s)).toEqual({
      granted: 6,
      deniedIp: 2,
      deniedDaily: 0,
      signups: 8,
      multiIps: 2,
      maxPerIp: 5,
    });
  });

  it("크레딧이 모자랄 때 문구: 체험을 기다리는 계정이면 마감, 아니면 그대로", () => {
    expect(outOfCreditsMessage("waiting")).toBe("오늘 무료 체험이 마감됐어요.");
    expect(outOfCreditsMessage("granted")).toBe("이용 횟수를 모두 사용했습니다.");
    expect(outOfCreditsMessage(undefined)).toBe("이용 횟수를 모두 사용했습니다.");
  });
});

/** P-008 (팀장 결정 12-5 의 2): 화면이 "무료 체험 다 씀"과 "하루 상한으로 대기"를 가를 수 있게 CreditStatus 에 체험 상태를 내려 준다 */
describe("체험 상태 읽기", () => {
  it("받음 · 대기만 알아보고 나머지는 없음", () => {
    expect(trialStateOf("granted")).toBe("granted");
    expect(trialStateOf("waiting")).toBe("waiting");
    expect(trialStateOf(undefined)).toBeUndefined();
    expect(trialStateOf("이상한 값")).toBeUndefined();
  });
});
