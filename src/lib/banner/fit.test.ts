import { describe, expect, it } from "vitest";
import { balancedLines, fitText, planStack, planWithPhoto, textWidthEm, wrapLines } from "./fit";

describe("글자 너비 어림", () => {
  it("한글은 숫자·영문보다 넓다", () => {
    expect(textWidthEm("가")).toBeGreaterThan(textWidthEm("1"));
    expect(textWidthEm("가나")).toBeCloseTo(textWidthEm("가") * 2);
  });
});

describe("줄 나누기 (띄어쓰기 단위)", () => {
  it("넓이를 넘으면 다음 줄로", () => {
    expect(wrapLines("첫 방문 이벤트", 200, 50)).toEqual(["첫 방문", "이벤트"]);
    expect(wrapLines("첫 방문 이벤트", 2000, 50)).toEqual(["첫 방문 이벤트"]);
  });
  it("고르게 나누기: 마지막 줄에 낱말 하나만 남기지 않는다", () => {
    const lines = balancedLines("연말 감사 마음 담은 이벤트", 900, 100);
    expect(lines).toHaveLength(2);
    expect(lines.join(" ")).toBe("연말 감사 마음 담은 이벤트");
    const [a, b] = lines.map((l) => textWidthEm(l));
    expect(Math.abs(a - b)).toBeLessThan(2);
  });
});

describe("fitText", () => {
  it("한 줄에 들어가면 가장 큰 글씨", () => {
    expect(fitText("첫 방문", { maxWidth: 900, maxLines: 1, maxSize: 90, minSize: 40 })).toMatchObject({ fontSize: 90, lines: 1, breakAll: false });
  });
  it("길면 글씨를 줄여 줄 수 안에 넣는다", () => {
    const fit = fitText("수분 진정 관리 받으시면 데콜테 어깨 관리를 추가로 해 드려요", { maxWidth: 900, maxLines: 2, maxSize: 80, minSize: 30 });
    expect(fit.lines).toBeLessThanOrEqual(2);
    expect(fit.fontSize).toBeLessThan(80);
    expect(wrapLines("수분 진정 관리 받으시면 데콜테 어깨 관리를 추가로 해 드려요", 900, fit.fontSize).length).toBe(fit.lines);
  });
  it("가장 작은 글씨로도 안 되면 줄 수를 늘린다 (글을 자르지 않음)", () => {
    const fit = fitText("가 ".repeat(200).trim(), { maxWidth: 500, maxLines: 2, maxSize: 40, minSize: 20 });
    expect(fit.fontSize).toBe(20);
    expect(fit.lines).toBeGreaterThan(2);
  });
  it("띄어쓰기 없는 긴 낱말은 글자 단위로", () => {
    const fit = fitText("가".repeat(60), { maxWidth: 400, maxLines: 2, maxSize: 40, minSize: 20 });
    expect(fit.breakAll).toBe(true);
    expect(fit.lines).toBeGreaterThan(1);
  });
});

describe("planStack (세로로 쌓기)", () => {
  const texts = [
    { id: "title", text: "가을 첫 방문 이벤트", maxWidth: 900, maxLines: 2, maxSize: 100, minSize: 50, lineHeight: 1.2 },
    { id: "body", text: "조건 ".repeat(30).trim(), maxWidth: 900, maxLines: 3, maxSize: 30, minSize: 20, lineHeight: 1.4 },
  ];
  it("높이가 넉넉하면 그대로", () => {
    const plan = planStack(texts, 2000);
    expect(plan.fits).toBe(true);
    expect(plan.scale).toBe(1);
    expect(plan.items.title.fontSize).toBe(100);
  });
  it("높이가 모자라면 같이 줄여서 넣는다", () => {
    const plan = planStack(texts, 200);
    expect(plan.fits).toBe(true);
    expect(plan.scale).toBeLessThan(1);
    expect(plan.items.title.height + plan.items.body.height).toBeLessThanOrEqual(200);
  });
  it("끝까지 안 되면 fits: false (그래도 칸은 다 돌려준다)", () => {
    const plan = planStack(texts, 10);
    expect(plan.fits).toBe(false);
    expect(Object.keys(plan.items)).toEqual(["title", "body"]);
  });
  it("사진이 자리를 너무 먹으면 사진을 낮춘다", () => {
    const plan = planWithPhoto(texts, 500, 400, (photo) => photo + 50);
    expect(plan.photoHeight).toBeLessThan(400);
    expect(plan.fits).toBe(true);
    expect(planWithPhoto(texts, 2000, 400, (photo) => photo).photoHeight).toBe(400);
  });
});
