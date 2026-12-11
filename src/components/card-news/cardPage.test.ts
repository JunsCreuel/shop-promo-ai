import { describe, expect, it, vi } from "vitest";
import {
  apartFrames,
  cannotShrink,
  cleanPages,
  contrast,
  isRecap,
  tidyColors,
  type CardPage,
  type Frame,
  type Look,
  type Part,
} from "./cardPage";

vi.mock("server-only", () => ({}));
const answer = vi.hoisted(() => ({ now: {} as Record<string, unknown> }));
vi.mock("@/lib/auto/analyze", () => ({
  AUTO_MODEL: "m",
  getClient: () => ({
    messages: {
      create: async () => ({
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
        content: [{ type: "text", text: JSON.stringify(answer.now) }],
      }),
    },
  }),
}));
const { knownNumbers, talkCardNews, withSizes } = await import("@/lib/auto/cardNewsAgent");

const part = (p: Partial<Part>): Part => ({ kind: "text", text: "", sub: "", items: [], ...p });
const page = (p: Partial<CardPage>): CardPage => ({
  tone: "paper",
  photo: 0,
  photoAs: "full",
  place: "top",
  parts: [],
  scene: "",
  ...p,
});

describe("카드 한 장 정리 (대화로 만든 카드뉴스)", () => {
  it("말하지 않은 숫자가 든 글 · 줄은 빼고, 빈 장은 없앤다", () => {
    const out = cleanPages(
      [
        page({
          parts: [
            part({ kind: "title", text: "니트 3벌을 줄였어요" }),
            part({ text: "30도 물에 빨았거든요" }),
          ],
        }),
        page({
          parts: [
            part({
              kind: "facts",
              items: [
                { a: "가격", b: "18,000원" },
                { a: "가격", b: "9,900원" },
              ],
            }),
          ],
        }),
        page({ parts: [part({ text: "75%가 모르는 사실" })] }),
      ],
      new Set(["18000"]),
      0,
    );
    expect(out).toHaveLength(2);
    expect(out[0].parts.map((x) => x.text)).toEqual(["니트 3벌을 줄였어요"]);
    expect(out[1].parts[0].items).toEqual([{ a: "가격", b: "18,000원" }]);
  });
  it("없는 사진 번호는 사진 없는 장으로, 사진만 있는 장은 남긴다", () => {
    const out = cleanPages(
      [
        page({ tone: "photo", photo: 5, parts: [part({ text: "안녕" })] }),
        page({ tone: "photo", photo: 1 }),
        page({ tone: "paper" }),
      ],
      new Set(),
      2,
    );
    expect(out.map((p) => [p.tone, p.photo])).toEqual([
      ["deep", 0],
      ["photo", 1],
    ]);
  });
  it("같은 사진은 한 장에만, 사용자가 두 장에 넣어 둔 사진은 그대로", () => {
    const two = [
      page({ tone: "photo", photo: 1, parts: [part({ text: "하나" })] }),
      page({ tone: "photo", photo: 1, parts: [part({ text: "둘" })] }),
    ];
    expect(cleanPages(two, new Set(), 2).map((p) => p.photo)).toEqual([1, 0]);
    expect(cleanPages(two, new Set(), 2, two).map((p) => p.photo)).toEqual([1, 1]);
  });
  it("앞에서 한 말만 다시 모은 마지막 장을 알아본다", () => {
    const deck = ["아침은 순두부로 시작", "바다는 5분", "카페에서 원두 갈아 준 라떼"].map((t) =>
      page({ parts: [part({ text: t })] }),
    );
    const last = (b: string) =>
      page({
        parts: [
          part({
            kind: "list",
            items: [
              { a: "아침", b: "순두부" },
              { a: "카페", b },
            ],
          }),
        ],
      });
    expect(isRecap([...deck, last("원두 갈아 준 라떼")])).toBe(true);
    expect(isRecap([...deck, last("다음에는 친구랑")])).toBe(false);
  });
  it("맞대어 보기는 둘이 다 있어야 남는다", () => {
    expect(
      cleanPages(
        [
          page({
            parts: [part({ kind: "pair", items: [{ a: "전", b: "구김" }] }), part({ text: "글" })],
          }),
        ],
        new Set(),
        0,
      )[0].parts.map((x) => x.kind),
    ).toEqual(["text"]);
  });
});

describe("사용자가 말한 숫자", () => {
  it("사용자 글 · 되물어 이어 답한 말 · 지금 카드 · 오늘 날짜만", () => {
    const known = knownNumbers(
      [
        { who: "me", text: "국밥 9,000원" },
        { who: "promo", text: "하루 120그릇만 파는 거예요?" },
        { who: "me", text: "네" },
        { who: "promo", text: "손님 85%가 좋아하는 이야기로 풀었어요." },
        { who: "me", text: "좋아요" },
      ],
      [page({ parts: [part({ text: "1998년부터" })] })],
      "2026-12-04",
    );
    expect(["9000", "120", "1998", "2026", "12"].every((n) => known.has(n))).toBe(true);
    expect(known.has("85")).toBe(false);
  });
});

describe("첫 장 고르기", () => {
  const base = {
    angle: "",
    reply: "좋아요.",
    chips: [],
    mood: "night",
    font: "gothic",
    colors: { paper: "", deep: "", accent: "", text: "" },
    refs: [] as number[],
    pages: [],
    looks: [],
  };
  const title = (t: string) => page({ parts: [part({ kind: "title", text: t })] });
  const ask = {
    talk: [{ who: "me" as const, text: "니트 이야기" }],
    pages: [],
    style: null,
    photos: [],
    looks: [],
    pick: 0,
    today: "2026-12-04",
  };
  it("보여 줄 때는 카드를 바꾸지 않고 첫 장만 준다", async () => {
    answer.now = {
      ...base,
      action: "show",
      looks: ["하나", "둘", "셋", "넷"].map((t) => ({
        way: t,
        mood: "mint",
        font: "neo",
        page: title(t),
      })),
    };
    const out = await talkCardNews(ask);
    expect(out.pages).toBeNull();
    expect(out.looks?.map((l) => l.way)).toEqual(["하나", "둘", "셋"]);
  });
  it("누른 첫 장이 그대로 첫 장이 되고 색 · 글꼴도 그대로, 한 번 더 써 준 첫 장은 뺀다", async () => {
    const looks = [
      {
        way: "고백",
        style: { mood: "butter" as const, font: "neo" as const },
        page: title("제가 줄였어요"),
      },
    ];
    answer.now = { ...base, action: "make", pages: [title("제가 줄였어요"), title("뜨거운 물")] };
    const out = await talkCardNews({ ...ask, looks, pick: 1 });
    expect(out.pages?.map((p) => p.parts[0].text)).toEqual(["제가 줄였어요", "뜨거운 물"]);
    expect(out.style).toEqual({ mood: "butter", font: "neo" });
  });
  it("부탁한 색으로 만들고, 느낌만 참고하라고 올린 그림은 장에 넣지 않는다", async () => {
    const colors = { paper: "#fff4d6", deep: "#000000", accent: "#ffd700", text: "#ffd700" };
    answer.now = {
      ...base,
      action: "make",
      colors,
      refs: [1],
      pages: [
        page({ tone: "photo", photo: 1, parts: [part({ text: "안녕" })] }),
        page({ tone: "photo", photo: 2, parts: [part({ text: "둘" })] }),
      ],
    };
    const out = await talkCardNews({ ...ask, photos: ["a", "b"] });
    expect(out.style?.colors).toEqual(colors);
    expect(out.pages?.map((p) => p.photo)).toEqual([0, 2]);
  });
  it("글씨 크기를 줄여 달라면 그 조각의 크기 단계만 바뀐 채로 받는다 (보통은 적지 않음)", async () => {
    const now = [
      page({
        parts: [part({ kind: "big", text: "물그릇" }), part({ text: "물을 떠 두면 촉촉해져요" })],
      }),
    ];
    answer.now = {
      ...base,
      action: "make",
      pages: [
        page({
          parts: [
            part({ kind: "big", text: "물그릇", size: "s" }),
            part({ text: "물을 떠 두면 촉촉해져요", size: "m" }),
          ],
        }),
      ],
    };
    const out = await talkCardNews({
      ...ask,
      pages: now,
      style: { mood: "mint", font: "gothic", frame: "grid" },
    });
    expect(out.pages?.[0].parts).toEqual([
      part({ kind: "big", text: "물그릇", size: "s" }),
      part({ text: "물을 떠 두면 촉촉해져요" }),
    ]);
  });
  it("글 AI 에게 넘기는 카드에는 보통 크기도 적는다 (모르면 두 칸을 줄였음)", () => {
    const p = page({
      parts: [part({ kind: "big", text: "물그릇" }), part({ text: "작게", size: "s" })],
    });
    expect(withSizes(p).parts.map((x) => x.size)).toEqual(["m", "s"]);
  });
  it("글이 안 읽히는 색은 밝기만 맞추고, 색이 아니면 쓰지 않는다", () => {
    const c = tidyColors({ paper: "#888888", deep: "#ffee00", accent: "#000080", text: "노랑" })!;
    expect(
      Math.min(
        contrast(c.paper, "#1c1c1c"),
        contrast(c.deep, "#ffffff"),
        contrast(c.accent, "#1c1c1c"),
      ),
    ).toBeGreaterThanOrEqual(4.5);
    expect(c.text).toBe("");
    expect(tidyColors({ paper: "", deep: "", accent: "", text: "" })).toBeUndefined();
  });
});

describe("배경 처리 (2026-12-07 대표 '배경 너무 밤티스러우니 디자인 있는거로')", () => {
  const look = (frame?: Frame): Look => ({
    way: "",
    style: { mood: "night", font: "gothic", ...(frame ? { frame } : {}) },
    page: { tone: "deep", photo: 0, photoAs: "full", place: "middle", parts: [], scene: "" },
  });
  it("첫 장 시안끼리 배경 처리가 겹치면 안 쓴 것으로 바꾼다", () => {
    expect(
      apartFrames([look("tape"), look("tape"), look("grid")]).map((l) => l.style.frame),
    ).toEqual(["tape", "grid", "window"]);
    expect(apartFrames([look(), look("window")]).map((l) => l.style.frame)).toEqual([
      "grid",
      "window",
    ]);
  });
  it("겹치지 않으면 그대로", () => {
    const three = [look("torn"), look("ghost"), look("grid")];
    expect(apartFrames(three)).toEqual(three);
  });
});

describe("cannotShrink (2026-12-07 더 줄일 수 없는 글자 칩)", () => {
  const page = (kind: Part["kind"], size?: Part["size"]): CardPage => ({
    tone: "paper",
    photo: 0,
    photoAs: "full",
    place: "middle",
    scene: "",
    parts: [{ kind, text: "물그릇", sub: "", items: [], ...(size ? { size } : {}) }],
  });
  it("가장 작은 단계(title s)면 칩을 뺀다", () => {
    expect(cannotShrink([page("title", "s")], "물그릇 글자 한 단계 더 작게")).toBe(true);
  });
  it("big s 는 아직 줄일 수 있다", () => {
    expect(cannotShrink([page("big", "s")], "물그릇 글자 한 단계 더 작게")).toBe(false);
  });
  it("작게 칩이 아니면 그대로", () => {
    expect(cannotShrink([page("title", "s")], "물그릇 글자 색 바꾸기")).toBe(false);
  });
});
