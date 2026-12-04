import { beforeEach, describe, expect, it, vi } from "vitest";
import { KEEP_MS, forgetKept, openedOf, pickUp, readKept, writeKept, type Kept, type Opened } from "./made";

const kept = (v: Partial<Kept<string>> = {}): Kept<string> => ({
  owner: "a",
  until: 1000,
  id: "deck-1",
  savedAt: "t1",
  sent: '"기기"',
  msgs: [
    { who: "promo", text: "어떤 주제로 제작을 원하시나요?" },
    { who: "me", text: "겨울 니트 세탁법" },
    { who: "promo", text: "표지 시안 3종을 준비했어요." },
  ],
  chips: [],
  story: "겨울 니트 세탁법",
  made: "기기",
  photos: [],
  ...v,
});
const opened = (v: Partial<Opened<string>> = {}): Opened<string> => ({ id: "deck-1", savedAt: "t1", title: "니트 세탁법", made: "내 디자인", photos: [{ src: "/api/designs/deck-1/asset/a.jpg" }], ...v });

describe("다시 열 때 이어 갈 것", () => {
  it("메뉴로 들어오면 이 기기에서 하던 것", () => {
    expect(pickUp("a", kept(), null)).toEqual(kept());
    expect(pickUp("a", null, null)).toBeNull();
  });
  it("내 디자인에서 열었고 이 기기가 마지막으로 저장했으면 이 기기 것", () => {
    expect(pickUp("a", kept(), opened())?.made).toBe("기기");
  });
  it("다른 기기에서 고쳤으면 고친 것에 이 기기의 대화를 붙인다", () => {
    const w = pickUp("a", kept(), opened({ savedAt: "t2" }));
    expect(w).toMatchObject({ made: "내 디자인", savedAt: "t2", sent: '"내 디자인"' });
    expect(w?.msgs).toHaveLength(3);
  });
  it("다른 디자인을 열면 하던 대화를 섞지 않는다", () => {
    const w = pickUp("a", kept(), opened({ id: "deck-2" }), 5);
    expect(w).toMatchObject({ id: "deck-2", made: "내 디자인", story: "니트 세탁법", until: 5 + KEEP_MS });
    expect(w?.msgs).toEqual([{ who: "promo", text: "어떤 부분의 수정을 원하시나요?" }]);
  });
});

it("내 디자인에서 만든 것과 사진을 꺼낸다 (예전 화면에서 만든 것은 예전 화면으로)", () => {
  const d = { id: "deck-1", title: "니트", updatedAt: "t1", layers: [{ src: "/x.jpg", sample: true }] };
  expect(openedOf({ ...d, meta: { made: '{"a":1}' } })).toEqual({ id: "deck-1", title: "니트", savedAt: "t1", made: { a: 1 }, photos: [{ src: "/x.jpg", sample: true }] });
  expect(openedOf({ ...d, meta: { cards: {} } })).toBeNull();
  expect(openedOf(null)).toBeNull();
});

describe("이 기기에 두는 대화", () => {
  beforeEach(() => {
    const boxes = new Map<string, Map<string, Response>>();
    vi.stubGlobal("caches", {
      open: async (name: string) => {
        const box = boxes.get(name) ?? boxes.set(name, new Map()).get(name)!;
        return { put: async (k: string, r: Response) => void box.set(k, r), match: async (k: string) => box.get(k)?.clone(), delete: async (k: string) => box.delete(k) };
      },
      delete: async (name: string) => boxes.delete(name),
    });
  });
  it("7일 안에 같은 계정으로 오면 남아 있다", async () => {
    await writeKept("cards", kept());
    expect(await readKept("cards", "a", 999)).toEqual(kept());
    expect(await readKept("blog", "a", 999)).toBeNull();
  });
  it("다른 계정이 열거나 7일이 지나면 지운다", async () => {
    await writeKept("cards", kept());
    expect(await readKept("cards", "b", 999)).toBeNull();
    expect(await readKept("cards", "a", 999)).toBeNull();
    await writeKept("cards", kept());
    expect(await readKept("cards", "a", 1000)).toBeNull();
  });
  it("내 디자인에서 지운 것만, 로그아웃하면 모두 지운다", async () => {
    await writeKept("cards", kept());
    await forgetKept("cards", "deck-2");
    expect(await readKept("cards", "a", 999)).not.toBeNull();
    await forgetKept("cards", "deck-1");
    expect(await readKept("cards", "a", 999)).toBeNull();
    await writeKept("blog", kept());
    await forgetKept();
    expect(await readKept("blog", "a", 999)).toBeNull();
  });
  it("보관함이 막혀 있으면 새로 시작", async () => {
    vi.stubGlobal("caches", undefined);
    await writeKept("cards", kept());
    expect(await readKept("cards", "a", 999)).toBeNull();
  });
});
