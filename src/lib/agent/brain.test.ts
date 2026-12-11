import { describe, expect, it } from "vitest";
import { z } from "zod";
import { askBrain, confirmAction, dailyCheck, dailySkip, DAILY_TOOLS, turnsToMessages } from "./brain";
import { memoryStore } from "./memoryStore";
import { fakeTools, say, scripted, SHOP, use } from "./testKit";
import type { BrainDeps } from "./brain";

const deps = (model: ReturnType<typeof scripted>, log: string[] = []) => {
  const store = memoryStore();
  const d: BrainDeps = { model, store, tools: fakeTools(log), facts: (c) => `가게 이름: ${c.name}`, spentWon: () => 0, now: () => new Date("2026-12-11T03:00:00Z") };
  return { d, store };
};

describe("askBrain", () => {
  it("사장님 말 · 답을 가게 기록에 남기고, 다음 대화에 맥락으로 붙인다", async () => {
    const model = scripted([say("안녕하세요, 원장님."), say("네, 기억해요.")]);
    const { d, store } = deps(model);
    expect((await askBrain(d, SHOP, "안녕")).reply).toBe("안녕하세요, 원장님.");
    await askBrain(d, SHOP, "아까 뭐라 했지");
    expect(model.calls[1].messages).toEqual([
      { role: "user", content: "안녕" },
      { role: "assistant", content: "안녕하세요, 원장님." },
      { role: "user", content: "아까 뭐라 했지" },
    ]);
    expect(model.calls[0].system).toContain("가게 이름: 봄날미용실");
    expect(model.calls[0].system).toContain("2026년 12월 11일 (금)");
    expect(store.runs.get(SHOP.id)?.map((r) => r.trigger)).toEqual(["chat", "chat"]);
  });

  it("확인 카드는 사장님이 예를 눌러야 한 번만 실행된다", async () => {
    const log: string[] = [];
    const model = scripted([use("propose_shop_change", { phone: "010-1" }), say("확인해 주시면 바꿀게요.")]);
    const { d } = deps(model, log);
    const { actions } = await askBrain(d, SHOP, "전화번호 010-1 로 바꿔줘");
    expect(log).toEqual([]);
    const first = await confirmAction(d, SHOP, actions[0].id, true);
    expect(first).toMatchObject({ reply: "바꿨어요.", action: { status: "done" } });
    expect(log).toEqual(["changed:010-1"]);
    expect(await confirmAction(d, SHOP, actions[0].id, true)).toBeNull();
    expect(log).toHaveLength(1);
  });

  it("아니오를 누르면 실행하지 않는다", async () => {
    const log: string[] = [];
    const model = scripted([use("propose_shop_change", { phone: "010-1" }), say("확인해 주세요.")]);
    const { d } = deps(model, log);
    const { actions } = await askBrain(d, SHOP, "번호 바꿔");
    expect(await confirmAction(d, SHOP, actions[0].id, false)).toMatchObject({ action: { status: "no" } });
    expect(log).toEqual([]);
  });
});

describe("confirmAction 결과 붙이기", () => {
  it("도구가 시안을 돌려주면 대화 기록에 붙는다", async () => {
    const model = scripted([use("make_draft_now", {}), say("확인해 주시면 만들게요.")]);
    const { d, store } = deps(model);
    d.tools = [
      ...d.tools,
      { name: "make_draft_now", description: "시안", input: z.object({}), confirm: true, run: async () => ({ text: "시안이 준비됐어요.", proof: "proof_1" }) },
    ];
    const { actions } = await askBrain(d, SHOP, "시안 만들어줘");
    expect((await confirmAction(d, SHOP, actions[0].id, true))?.reply).toBe("시안이 준비됐어요.");
    expect((await store.recentTurns(SHOP.id, 1))[0]).toMatchObject({ role: "brain", proof: "proof_1" });
  });
});

describe("dailyCheck", () => {
  it("읽기 도구만 주고, 없음이면 아무것도 남기지 않는다", async () => {
    const model = scripted([say("없음")]);
    const { d, store } = deps(model);
    expect(await dailyCheck(d, SHOP)).toBeNull();
    expect(model.calls[0].tools.map((t) => t.name).every((n) => DAILY_TOOLS.includes(n))).toBe(true);
    expect(await store.recentTurns(SHOP.id, 5)).toEqual([]);
  });

  it("제안이 있으면 먼저 보낸 말로 남긴다", async () => {
    const { d, store } = deps(scripted([say("다음 주 연말 이벤트 홍보물을 준비해 볼까요?")]));
    expect(await dailyCheck(d, SHOP)).toContain("연말");
    expect((await store.recentTurns(SHOP.id, 5))[0]).toMatchObject({ role: "brain", proactive: true });
  });

  it("같은 날 두 번 부르면 두 번째는 두뇌를 부르지 않는다", async () => {
    const model = scripted([say("연말 홍보물 준비해 볼까요?")]);
    const { d } = deps(model);
    expect(await dailyCheck(d, SHOP)).not.toBeNull();
    expect(await dailyCheck(d, SHOP)).toBeNull();
    expect(model.calls).toHaveLength(1);
  });
});

describe("dailySkip", () => {
  const now = new Date("2026-12-11T01:00:00Z"); // 한국 10시
  const p = (at: string) => ({ role: "brain" as const, text: "알림", at, proactive: true });
  const o = (at: string) => ({ role: "owner" as const, text: "응", at });

  it("한국 날짜로 오늘 이미 알렸으면 건너뛴다", () => {
    expect(dailySkip([p("2026-12-10T16:00:00Z")], now)).toBe("today"); // 한국 11일 1시
    expect(dailySkip([p("2026-12-10T14:00:00Z")], now)).toBeNull(); // 한국 10일 23시
  });

  it("먼저 보낸 알림 두 개에 답이 없으면 멈추고, 사장님이 말하면 다시 시작한다", () => {
    expect(dailySkip([p("2026-12-08T01:00:00Z"), p("2026-12-09T01:00:00Z")], now)).toBe("unanswered");
    expect(dailySkip([p("2026-12-08T01:00:00Z"), o("2026-12-08T02:00:00Z"), p("2026-12-09T01:00:00Z")], now)).toBeNull();
  });
});

describe("turnsToMessages", () => {
  it("같은 쪽 말은 합치고 첫 말은 사장님 말로 시작한다", () => {
    const out = turnsToMessages(
      [
        { role: "brain", text: "먼저 온 알림", at: "", proactive: true },
        { role: "owner", text: "a", at: "" },
        { role: "owner", text: "b", at: "" },
        { role: "brain", text: "c", at: "" },
      ],
      "d",
    );
    expect(out).toEqual([
      { role: "user", content: "a\nb" },
      { role: "assistant", content: "c" },
      { role: "user", content: "d" },
    ]);
  });
});
