import { describe, expect, it } from "vitest";
import { reelAsk } from "./ask";
import { muxMp4 } from "./mp4";
import { draftPlan, paceScenes, planSeconds, sceneAt, strayNumbers, tidyPlan, type ReelOrder } from "./plan";
import { ENDING_SECONDS, HOOK_FRAMES, POST_TAGS, REEL_INDUSTRY_IDS, REEL_KIND_IDS, REEL_KINDS, industryRule } from "./refs";
import { breakLines, lineText, toWords } from "./text";

const order: ReelOrder = {
  industry: "cafe",
  kind: "process",
  shop: "밀담 베이커리",
  notice: "딸기 생크림 케이크 예약\n1호 32,000원, 12월 20일까지 예약",
  info: { address: "부산 어느 길 1", booking: "전화 예약" },
  shots: ["크림 바르기", "딸기 올리기", "완성된 케이크"],
};

describe("릴스 구성", () => {
  it("적은 내용만으로도 장면 수만큼 채운다", () => {
    for (const kind of REEL_KIND_IDS) {
      const plan = draftPlan({ ...order, kind });
      expect(plan.title).toBe("딸기 생크림 케이크 예약");
      expect(plan.scenes).toHaveLength(3);
      expect(plan.post).toContain("위치: 부산 어느 길 1");
      expect(plan.post.match(/#/g)?.length ?? 0).toBeLessThanOrEqual(POST_TAGS);
    }
  });

  it("장면 길이는 틀의 장면 · 전체 길이 안에 든다", () => {
    for (const kind of REEL_KIND_IDS) {
      const { scene, seconds, scenes } = REEL_KINDS[kind];
      for (const n of scenes) {
        const pace = paceScenes(kind, Array.from({ length: n }, () => "딸기를 하나씩 올려요"));
        expect(Math.min(...pace)).toBeGreaterThanOrEqual(scene[0]);
        expect(Math.max(...pace)).toBeLessThanOrEqual(scene[1]);
        expect(pace.reduce((a, b) => a + b, 0) + ENDING_SECONDS).toBeLessThanOrEqual(seconds[1] + 1);
      }
    }
  });

  it("마지막 장면 뒤는 끝 장면", () => {
    const plan = { scenes: [{ label: "", caption: "", seconds: 2 }, { label: "", caption: "", seconds: 3 }] };
    expect(planSeconds(plan)).toBe(5 + ENDING_SECONDS);
    expect(sceneAt(plan, 1.9).index).toBe(0);
    expect(sceneAt(plan, 2)).toMatchObject({ index: 1, local: 0 });
    expect(sceneAt(plan, 5.5)).toMatchObject({ index: 2, seconds: ENDING_SECONDS });
  });

  it("적지 않은 숫자가 든 줄은 쓰지 않는다", () => {
    expect(strayNumbers("1호 32000원", order)).toEqual([]);
    expect(strayNumbers("하루 50개 한정", order)).toEqual(["50"]);
    const plan = tidyPlan({ title: "하루 50개 *한정* 케이크", scenes: [{ label: "", caption: "손님 900명이 찾은 맛" }, { label: "", caption: "딸기 듬뿍" }], ending: "", first: "딸기 케이크 예약 받아요", body: ["1호 32,000원이에요", "후기 4.9점"], tags: ["케이크"] }, order);
    expect(plan.title).toBe("딸기 생크림 케이크 예약");
    expect(plan.scenes.map((s) => s.caption)).toEqual(["", "딸기 듬뿍", "완성된 케이크"]);
    expect(plan.post).toContain("32,000원");
    expect(plan.post).not.toContain("4.9");
  });

  it("병의원 · 에스테틱은 의료광고에 쓸 수 없는 말을 뺀다", () => {
    const clinic: ReelOrder = { ...order, industry: "clinic", kind: "info", notice: "충치 치료 안내", shots: ["진료실"] };
    const plan = tidyPlan({ title: "효과 보장 충치 치료", scenes: [{ label: "", caption: "부작용 없는 치료" }], ending: "", first: "충치 치료 안내", body: [], tags: [] }, clinic);
    expect(plan.title).toBe("충치 치료 안내");
    expect(plan.scenes[0].caption).toBe("");
  });

  it("엉뚱한 답이면 적은 내용으로", () => {
    expect(tidyPlan(null, order)).toEqual(draftPlan(order));
    expect(tidyPlan({ scenes: "x" }, order).scenes).toHaveLength(3);
  });

  it("업종마다 틀 셋을 모두 추천 순서로 갖고, 지시문에 장면과 틀이 들어간다", () => {
    for (const id of REEL_INDUSTRY_IDS) expect([...industryRule(id).kinds].sort()).toEqual([...REEL_KIND_IDS].sort());
    const ask = reelAsk(order);
    expect(ask).toContain("2. 딸기 올리기");
    expect(ask).toContain(HOOK_FRAMES.process[0]);
  });
});

describe("화면 글자", () => {
  const width = (t: string) => t.length * 10;
  it("별표로 감싼 곳만 강조하고, 짝이 안 맞으면 강조 없이", () => {
    expect(toWords("*딸기 케이크* 예약")).toEqual([[{ text: "딸기", hot: true }], [{ text: "케이크", hot: true }], [{ text: "예약", hot: false }]]);
    expect(toWords("*예약*은 전화로")[0]).toEqual([{ text: "예약", hot: true }, { text: "은", hot: false }]);
    expect(toWords("예약* 받아요").flat().some((r) => r.hot || r.text.includes("*"))).toBe(false);
  });
  it("낱말을 잃지 않고 폭 안에서 고르게 나눈다", () => {
    const text = "크리스마스 딸기 케이크 예약 받는 중";
    const lines = breakLines(toWords(text), width, 150);
    expect(lines.map(lineText).join(" ")).toBe(text);
    for (const l of lines) expect(width(lineText(l))).toBeLessThanOrEqual(150);
    expect(lines.every((l) => l.length > 1)).toBe(true);
  });
});

describe("MP4 묶기", () => {
  const samples = [
    { data: Uint8Array.of(1, 2, 3), key: true },
    { data: Uint8Array.of(4, 5), key: false },
    { data: Uint8Array.of(6), key: true },
  ];
  const file = muxMp4({ width: 1080, height: 1920, fps: 30, avcc: Uint8Array.of(1, 100, 0, 40), samples });
  const view = new DataView(file.buffer);
  const tag = (at: number) => String.fromCharCode(...file.slice(at, at + 4));
  const find = (type: string) => {
    for (let i = 0; i < file.length - 4; i++) if (tag(i) === type) return i + 4;
    throw new Error(type);
  };

  it("맨 위 상자는 ftyp · moov · mdat 순서이고 길이가 파일과 맞는다", () => {
    const top: string[] = [];
    let at = 0;
    while (at < file.length) {
      top.push(tag(at + 4));
      at += view.getUint32(at);
    }
    expect(top).toEqual(["ftyp", "moov", "mdat"]);
    expect(at).toBe(file.length);
  });

  it("소리를 넣으면 줄이 둘이 되고 소리 자리는 영상 바로 뒤", () => {
    const out = muxMp4({ width: 1080, height: 1920, fps: 30, avcc: Uint8Array.of(1), samples, audio: { asc: Uint8Array.of(0x11, 0x90), rate: 48000, channels: 2, samples: [Uint8Array.of(7, 8), Uint8Array.of(9)] } });
    const v = new DataView(out.buffer);
    const at: number[] = [];
    for (let i = 0; i < out.length - 4; i++) if (String.fromCharCode(...out.slice(i, i + 4)) === "stco") at.push(v.getUint32(i + 12));
    expect(at).toHaveLength(2);
    expect([...out.slice(at[1])]).toEqual([7, 8, 9]);
    expect(at[1] - at[0]).toBe(6);
  });

  it("조각 자리 · 크기 · 열쇠 프레임이 실제 자료를 가리킨다", () => {
    const start = view.getUint32(find("stco") + 8);
    expect([...file.slice(start, start + 6)]).toEqual([1, 2, 3, 4, 5, 6]);
    const stsz = find("stsz");
    expect([0, 1, 2].map((i) => view.getUint32(stsz + 12 + i * 4))).toEqual([3, 2, 1]);
    const stss = find("stss");
    expect([view.getUint32(stss + 4), view.getUint32(stss + 8), view.getUint32(stss + 12)]).toEqual([2, 1, 3]);
  });
});
