import { describe, expect, it } from "vitest";
import { askBrain, CONTEXT_TURNS, FOLD_EVERY, foldOld } from "./brain";
import { memoryStore } from "./memoryStore";
import { summaryInput } from "./prompt";
import { fakeTools, say, scripted, SHOP } from "./testKit";
import type { BrainDeps } from "./brain";
import type { Turn } from "./types";

const at = (i: number) => new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString();

function setup(n: number) {
  const store = memoryStore();
  const folded: Turn[][] = [];
  const d: BrainDeps = {
    model: scripted([say("네, 원장님.")]),
    store,
    tools: fakeTools([]),
    facts: () => "가게 이름: 봄날미용실",
    spentWon: () => 0,
    now: () => new Date("2026-12-11T03:00:00Z"),
    summarize: async (prev, turns) => {
      folded.push([...turns]);
      return `${prev ? `${prev}\n` : ""}- ${turns.length}마디 접음`;
    },
  };
  return { d, store, folded, seed: async () => { for (let i = 0; i < n; i++) await store.addTurn(SHOP.id, { role: i % 2 ? "brain" : "owner", text: `말 ${i}`, at: at(i) }); } };
}

describe("foldOld", () => {
  it("문턱을 넘지 않으면 접지 않는다", async () => {
    const { d, seed, folded } = setup(CONTEXT_TURNS + FOLD_EVERY);
    await seed();
    expect(await foldOld(d, SHOP.id)).toBe(false);
    expect(folded).toEqual([]);
  });

  it("최근 말은 남기고 오래된 말만 요약에 접는다", async () => {
    const n = CONTEXT_TURNS + FOLD_EVERY + 1;
    const { d, store, seed, folded } = setup(n);
    await seed();
    expect(await foldOld(d, SHOP.id)).toBe(true);
    expect(folded[0].map((t) => t.text)).toEqual(Array.from({ length: n - CONTEXT_TURNS }, (_, i) => `말 ${i}`));
    const s = await store.summary(SHOP.id);
    expect(s).toEqual({ text: `- ${n - CONTEXT_TURNS}마디 접음`, upTo: at(n - CONTEXT_TURNS - 1) });
    // 다시 불러도 이미 접은 말은 다시 접지 않는다
    expect(await foldOld(d, SHOP.id)).toBe(false);
  });

  it("요약이 비면 저장하지 않는다", async () => {
    const { d, store, seed } = setup(CONTEXT_TURNS + FOLD_EVERY + 5);
    await seed();
    d.summarize = async () => "  ";
    expect(await foldOld(d, SHOP.id)).toBe(false);
    expect((await store.summary(SHOP.id)).text).toBe("");
  });
});

describe("요약을 대화에 쓰기", () => {
  it("저장된 요약이 시스템 글에 자료로 들어간다", async () => {
    const { d, store } = setup(0);
    await store.setSummary(SHOP.id, { text: "- 겨울 커트 특가 시안 맡김", upTo: at(0) });
    await askBrain(d, SHOP, "지난번 거 어떻게 됐어?");
    const system = (d.model as ReturnType<typeof scripted>).calls[0].system;
    expect(system).toContain("<summary>\n- 겨울 커트 특가 시안 맡김\n</summary>");
  });

  it("요약 실패는 답을 막지 않는다", async () => {
    const { d, seed } = setup(CONTEXT_TURNS + FOLD_EVERY + 5);
    await seed();
    d.summarize = async () => { throw new Error("down"); };
    expect((await askBrain(d, SHOP, "안녕")).reply).toBe("네, 원장님.");
  });

  it("요약 입력은 누가 말했는지와 날짜를 붙인다", () => {
    const s = summaryInput("", [{ role: "owner", text: "커트  15,000원\n으로", at: at(0) }]);
    expect(s).toContain("<prev_summary>\n없음\n</prev_summary>");
    expect(s).toContain("2026-12-01 사장님: 커트 15,000원 으로");
  });
});
