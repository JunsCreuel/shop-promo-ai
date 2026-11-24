import { describe, expect, it } from "vitest";
import type { BannerSize, Layer, TextLayer } from "../banner-editor/templates";
import { composeLengthGuide, parseLengths } from "./lengthGuide";
import type { CodeItem, CodeLookInput, CodePalette } from "./types";

const size = (id: string, width: number, height: number): BannerSize => ({ id, group: "online", label: id, mm: null, dpi: 0, width, height });
const SIZES = [size("3:4", 1536, 2048), size("3:4s", 1080, 1440), size("4:5", 1080, 1350), size("9:16", 1080, 1920), size("1:1", 1080, 1080), size("16:9", 1920, 1080)];

const PAL: CodePalette = { bg: "#E9E4DC", panel: "#FFFFFF", ink: "#2A2A2A", sub: "#86827A", accent: "#4E5A3C", onAccent: "#FFFFFF" };

// 가짜 가게 · 가격은 모두 다르게 (한 번씩 나오는지 세려고)
const ITEMS: CodeItem[] = [
  { name: "셋팅펌", price: "120,000~" },
  { name: "남성 커트", price: "18,000원" },
  { name: "여성 커트", price: "25,000원" },
  { name: "디지털펌", price: "150,000~" },
  { name: "뿌리 염색", price: "60,000원" },
  { name: "전체 염색", price: "90,000~" },
  { name: "두피 스케일링", price: "45,000원", was: "55,000원" },
  { name: "매직 스트레이트", price: "130,000~" },
  { name: "앞머리 펌", price: "30,000원" },
  { name: "드라이", price: "15,000원" },
  { name: "남성 펌", price: "70,000원" },
  { name: "헤드 스파", price: "35,000원" },
];

const LENGTHS: Record<number, string> = {
  0: "",
  2: "어깨 아래 +10,000\n가슴 아래 : +20,000원",
  4: "어깨 아래 +10,000\n쇄골 아래 +15,000\n가슴 아래 : +20,000원\n허리 +30,000",
};
const NOTE = "기장·숱에 따라 달라질 수 있어요";
const PHONE = "02-336-1234";
const ADDRESS = "부산 남구 수영로 10";

function input(n: number, lengths: string, extra: boolean, over: Partial<CodeLookInput> = {}): CodeLookInput {
  return {
    shop: "결헤어",
    label: "",
    headline: "가격표",
    lines: extra ? [NOTE] : [],
    items: ITEMS.slice(0, n),
    period: "",
    phone: extra ? PHONE : "",
    address: extra ? ADDRESS : "",
    palette: PAL,
    extras: lengths ? { lengths } : {},
    ...over,
  };
}

const texts = (L: Layer[]) => L.filter((l): l is TextLayer => l.kind === "text");
const boxOf = (l: TextLayer) => ({ x: l.x, y: l.y, w: l.width, h: l.text.split("\n").length * l.fontSize * (l.lineHeight ?? 1.2) });
const count = (L: TextLayer[], s: string) => L.filter((t) => t.text === s).length;
const inputText = (p: CodeLookInput) =>
  [p.shop, p.label, p.headline, ...p.lines, p.period, p.phone, p.address, ...p.items.flatMap((it) => [it.name, it.price, it.was ?? ""]), ...Object.values(p.extras ?? {})].join("\n");

/** 1 판 안 · 2 글끼리 안 겹침 · 4 지어낸 숫자 없음 · 빈 글 없음 */
function checkBasics(p: CodeLookInput, s: BannerSize, L: Layer[]) {
  const T = texts(L);
  const bs = T.map(boxOf);
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i];
    const name = T[i].text;
    expect(b.x, name).toBeGreaterThanOrEqual(0);
    expect(b.y, name).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, name).toBeLessThanOrEqual(s.width);
    expect(b.y + b.h, name).toBeLessThanOrEqual(s.height);
  }
  for (let i = 0; i < bs.length; i++)
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j];
      // 닿는 것은 괜찮다 (반올림 1px 여유)
      const hit = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
      expect(hit, `${T[i].text} / ${T[j].text}`).toBe(false);
    }
  const src = inputText(p);
  for (const t of T) {
    expect(t.text.trim().length).toBeGreaterThan(0);
    for (const num of t.text.match(/\d[\d,.]*\d|\d/g) ?? []) expect(src.includes(num), `${t.text} 의 ${num}`).toBe(true);
  }
}

/** 그린 항목은 앞에서부터 차례로, 이름·가격이 한 번씩 (빠지면 둘 다 빠짐). 그린 개수를 돌려준다 */
function drawnItems(p: CodeLookInput, T: TextLayer[]): number {
  const drawn = p.items.map((it) => {
    const n = count(T, it.name);
    expect(n, it.name).toBeLessThanOrEqual(1);
    expect(count(T, it.price), it.price).toBe(n);
    if (it.was) expect(count(T, it.was), it.was).toBe(n);
    return n === 1;
  });
  const m = drawn.filter(Boolean).length;
  expect(drawn.slice(0, m).every(Boolean)).toBe(true);
  return m;
}

describe("기장 안내 가격표: 크기 × 항목 수 × 기장 줄 × 알림·연락처", () => {
  for (const s of SIZES)
    for (const n of [0, 3, 8, 12])
      for (const nl of [0, 2, 4])
        for (const extra of [false, true]) {
          it(`${s.id} ${s.width}×${s.height} · 항목 ${n} · 기장 ${nl} · ${extra ? "알림·연락처" : "없음"}`, () => {
            const p = input(n, LENGTHS[nl], extra);
            const { size: out, layers } = composeLengthGuide(p, s);
            expect(out).toBe(s);
            expect(layers[0]).toMatchObject({ id: "bg", kind: "rect", width: s.width, height: s.height, fill: PAL.bg });
            checkBasics(p, s, layers);
            const T = texts(layers);

            // 3 가게 이름 한 번 · 항목 모두 한 번씩 · 기장 이름·요금 한 번씩 · 빈 칸은 안 그림
            expect(T.filter((t) => t.text.includes("결헤어"))).toHaveLength(1);
            expect(drawnItems(p, T)).toBe(n);
            const ls = parseLengths(LENGTHS[nl]);
            for (const e of ls) {
              expect(count(T, e.label), e.label).toBe(1);
              expect(count(T, e.extra), e.extra).toBe(1);
            }
            const heads = layers.filter((l) => l.id.startsWith("len-head-"));
            expect(heads).toHaveLength(nl);
            expect(T.some((t) => t.text.includes(NOTE))).toBe(extra);
            expect(T.some((t) => t.text.includes(PHONE))).toBe(extra);
            expect(T.some((t) => t.text.includes(ADDRESS))).toBe(extra);

            // 자리: 가로는 표 = 왼쪽 2/3 · 기장 = 오른쪽, 세로·정사각은 기장 띠가 표 아래
            const itemTexts = T.filter((t) => ITEMS.some((it) => it.name === t.text || it.price === t.text));
            if (nl && s.width > s.height * 1.3) {
              for (const h of heads) expect(h.x).toBeGreaterThanOrEqual((s.width * 2) / 3);
              for (const t of itemTexts) expect(t.x + t.width).toBeLessThanOrEqual((s.width * 2) / 3);
            } else if (nl) {
              const tableBottom = Math.max(0, ...itemTexts.map((t) => boxOf(t).y + boxOf(t).h));
              for (const h of heads) expect(h.y).toBeGreaterThan(tableBottom);
            }
          });
        }
});

describe("기장 안내 가격표: 넘칠 때·겹치는 이름", () => {
  const crowded = input(12, LENGTHS[4], true, {
    label: "2026 PRICE LIST",
    headline: "결 헤어 살롱\n시즌 가격 안내",
    period: "2026년 12월 1일부터",
    lines: [NOTE, "펌·염색은 샴푸 포함 가격이에요", "예약 후 방문해 주세요", "주차 2시간 무료", "카드 결제 가능"],
  });

  for (const s of SIZES)
    it(`${s.id}: 글이 많으면 뒤 항목부터 빼고 넘치거나 겹치지 않는다`, () => {
      const { layers } = composeLengthGuide(crowded, s);
      checkBasics(crowded, s, layers);
      const T = texts(layers);
      expect(drawnItems(crowded, T)).toBeGreaterThanOrEqual(6);
      expect(count(T, "결 헤어 살롱\n시즌 가격 안내")).toBe(1);
    });

  it("정사각에 글이 아주 많으면 뒤 항목부터 빠진다 (앞 항목은 그대로)", () => {
    const p = input(12, LENGTHS[4], true, {
      label: "2026 PRICE LIST",
      headline: "결 헤어 살롱\n시즌 가격 안내",
      period: "2026년 12월 1일부터",
      lines: [
        "기장과 모발 숱, 손상 정도에 따라 시술 가격이 달라질 수 있어요",
        "펌과 염색은 샴푸와 기본 드라이가 포함된 가격이에요 참고해 주세요",
        "예약 시간 10분 이상 늦으시면 다음 예약으로 바뀔 수 있어요",
      ],
      address: "부산광역시 남구 수영로 10 결헤어빌딩 2층 (대연동, 경성대학교 맞은편)",
    });
    const s = SIZES.find((x) => x.id === "1:1")!;
    const { layers } = composeLengthGuide(p, s);
    checkBasics(p, s, layers);
    const m = drawnItems(p, texts(layers));
    expect(m).toBeGreaterThan(0);
    expect(m).toBeLessThan(12);
  });

  it("긴 시술 이름·긴 가격은 줄여서 한 줄 안에", () => {
    const p = input(8, LENGTHS[2], true, {
      items: [
        { name: "프리미엄 볼륨 매직 스트레이트 + 클리닉", price: "250,000원~" },
        { name: "남성 다운펌 + 커트", price: "55,000원" },
        ...ITEMS.slice(0, 6),
      ],
    });
    for (const s of SIZES) {
      const { layers } = composeLengthGuide(p, s);
      checkBasics(p, s, layers);
      expect(drawnItems(p, texts(layers))).toBe(8);
    }
  });

  it("제목에 가게 이름이 있으면 위 가게 이름 줄은 생략 (한 번만)", () => {
    const p = input(3, LENGTHS[2], true, { headline: "결헤어 가격표" });
    const T = texts(composeLengthGuide(p, SIZES[2]).layers);
    expect(T.filter((t) => t.text.includes("결헤어"))).toHaveLength(1);
  });

  it("분류 제목·숫자를 지어내지 않는다 (항목만)", () => {
    const p = input(8, LENGTHS[4], false);
    const T = texts(composeLengthGuide(p, SIZES[2]).layers).map((t) => t.text);
    for (const w of ["커트", "펌", "염색", "Cut", "Perm", "Color"]) expect(T).not.toContain(w);
  });

  it("4개까지는 한 단, 5개부터 두 단", () => {
    const s = SIZES[2];
    const xs = (n: number) => new Set(texts(composeLengthGuide(input(n, "", false), s).layers).filter((t) => ITEMS.some((it) => it.name === t.text)).map((t) => t.x));
    expect(xs(4).size).toBe(1);
    expect(xs(5).size).toBe(2);
  });
});

describe("parseLengths (기장 추가 요금 칸 읽기)", () => {
  it("이름 + 요금", () => {
    expect(parseLengths("어깨 아래 +10,000")).toEqual([{ label: "어깨 아래", extra: "+10,000" }]);
  });
  it("쌍점이 있어도 이름에서 뺀다, 요금은 적은 그대로", () => {
    expect(parseLengths("가슴 아래 : +20,000원")).toEqual([{ label: "가슴 아래", extra: "+20,000원" }]);
    expect(parseLengths("가슴아래:+20,000")).toEqual([{ label: "가슴아래", extra: "+20,000" }]);
  });
  it("숫자가 없으면 줄 전체가 이름", () => {
    expect(parseLengths("허리까지")).toEqual([{ label: "허리까지", extra: "" }]);
  });
  it("빈 줄은 건너뛴다", () => {
    expect(parseLengths("\n  \n어깨 아래 +10,000\r\n\n허리 +30,000\n")).toEqual([
      { label: "어깨 아래", extra: "+10,000" },
      { label: "허리", extra: "+30,000" },
    ]);
    expect(parseLengths("")).toEqual([]);
  });
  it("4줄까지만", () => {
    const raw = ["어깨 +1,000", "쇄골 +2,000", "가슴 +3,000", "허리 +4,000", "엉덩이 +5,000", "무릎 +6,000"].join("\n");
    const out = parseLengths(raw);
    expect(out).toHaveLength(4);
    expect(out.map((e) => e.label)).toEqual(["어깨", "쇄골", "가슴", "허리"]);
  });
});
