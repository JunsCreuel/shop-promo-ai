import { describe, expect, it } from "vitest";
import type { BannerSize, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import { chooseFit, composeNotice, noticeBars, splitLine } from "./notice";
import type { CodeItem, CodeLookInput, CodePalette } from "./types";

const sz = (id: string, width: number, height: number): BannerSize => ({ id, group: "online", label: id, mm: null, dpi: 72, width, height });
/** 리서치 카드의 크기 + 결과 칸이 실제로 쓰는 3:4 (짧은 변 1080) */
const SIZES = [sz("3:4", 1536, 2048), sz("3:4-1080", 1080, 1440), sz("4:5", 1080, 1350), sz("9:16", 1080, 1920), sz("1:1", 1080, 1080), sz("16:9", 1920, 1080)];

const PAL: CodePalette = { bg: "#EADCCB", panel: "#FFFFFF", ink: "#3B2B22", sub: "#8C7B6E", accent: "#B07A55", onAccent: "#FFFFFF" };

const MENU: CodeItem[] = [
  { name: "커트", price: "18,000원" },
  { name: "드라이", price: "25,000원", was: "31,000원" },
  { name: "두피 클리닉", price: "45,000원" },
  { name: "뿌리 염색", price: "52,000원" },
  { name: "전체 염색", price: "78,000원" },
  { name: "일반 펌", price: "66,000원" },
  { name: "볼륨 매직", price: "120,000원" },
  { name: "두피 스케일링", price: "39,000원" },
];
/** 구분 기호가 있는 줄 · 없는 줄 섞어서 */
const LINES = ["휴무 · 12월 24일(수) ~ 26일(금)", "영업시간: 10:00 ~ 20:00", "예약 - 네이버 예약 또는 전화", "적립 → 결제 금액의 5%", "주차는 건물 뒤편을 이용해 주세요"];

const make = (over: Partial<CodeLookInput>): CodeLookInput => ({ shop: "온결 에스테틱", label: "", headline: "12월 휴무 안내", lines: [], items: [], period: "", phone: "", address: "", palette: PAL, ...over });

const holiday = make({ lines: ["휴무 · 12월 24일(수) ~ 26일(금)", "다시 여는 날 · 12월 27일(토)"] });
const points = make({
  shop: "숨결 헤어",
  label: "포인트 충전 혜택",
  headline: "충전하면\n더 드려요",
  items: [
    { name: "30만 원 충전", price: "36만 원 적립" },
    { name: "50만 원 충전", price: "62만 원 적립" },
    { name: "100만 원 충전", price: "130만 원 적립", was: "120만 원" },
  ],
  period: "2027.1.1 ~ 1.31",
  phone: "051-123-4567",
  address: "부산 남구 용소로 12, 2층",
});

const texts = (L: Layer[]) => L.filter((l): l is TextLayer => l.kind === "text");
const barRects = (L: Layer[]) => L.filter((l): l is ShapeLayer => l.kind === "rect" && l.id.startsWith("bar-"));
const boxOf = (l: TextLayer) => ({ x: l.x, y: l.y, w: l.width, h: l.fontSize * (l.lineHeight ?? 1.2) * l.text.split("\n").length });
const flat = (t: string) => t.replace(/\n/g, " ");

/** 테스트 1~5 를 한 번에 */
function check(p: CodeLookInput, size: BannerSize) {
  const { layers } = composeNotice(p, size);
  const tx = texts(layers);
  const name = (t: TextLayer) => `[${size.id}] "${flat(t.text)}"`;

  // 1. 모든 글이 그림 안
  for (const t of tx) {
    const b = boxOf(t);
    expect(b.x >= 0 && b.y >= 0, `${name(t)} 왼쪽·위`).toBe(true);
    expect(b.x + b.w, `${name(t)} 오른쪽`).toBeLessThanOrEqual(size.width);
    expect(b.y + b.h, `${name(t)} 아래`).toBeLessThanOrEqual(size.height);
  }

  // 2. 글끼리 안 겹침 (맞닿는 것은 괜찮음)
  const bs = tx.map(boxOf);
  for (let i = 0; i < bs.length; i++)
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j];
      const hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(hit, `${name(tx[i])} / ${name(tx[j])}`).toBe(false);
    }

  // 3. 한 번씩만, 빈 칸은 그리지 않음
  expect(tx.every((t) => t.text.trim().length > 0)).toBe(true);
  const countIn = (s: string) => tx.filter((t) => flat(t.text).includes(s)).length;
  const countEq = (s: string) => tx.filter((t) => t.text === s).length;
  if (p.shop.trim()) expect(countIn(p.shop.trim()), `${size.id} 가게 이름`).toBe(1);
  for (const line of p.headline.split("\n").map((l) => l.trim()).filter(Boolean)) expect(countIn(line), `${size.id} 제목 ${line}`).toBe(1);
  if (p.label.trim()) expect(countEq(p.label.trim())).toBe(1);
  if (p.period.trim()) expect(countEq(p.period.trim()), `${size.id} 기간`).toBe(1);
  else expect(layers.some((l) => l.id === "chip")).toBe(false);
  if (!p.phone && !p.address) expect(tx.some((t) => t.opacity !== undefined)).toBe(false);
  for (const it of p.items) if (it.was) expect(countIn(it.was), "정가는 안 그림").toBe(0);

  // 5. 막대는 5개까지, 후보의 앞에서부터 차례대로
  const rects = barRects(layers);
  expect(rects.length).toBeLessThanOrEqual(5);
  expect(rects.map((r) => r.id)).toEqual(rects.map((_, i) => `bar-${i}`));
  const want = noticeBars(p).slice(0, rects.length);
  want.forEach((b, i) => {
    if (b.left) expect(countEq(b.left), `${size.id} 막대 왼쪽 ${b.left}`).toBe(1);
    if (b.right) expect(countEq(b.right), `${size.id} 막대 오른쪽 ${b.right}`).toBe(1);
    // 막대 글은 그 막대 안에
    const r = rects[i];
    for (const t of tx.filter((t) => t.group === r.id)) {
      const b2 = boxOf(t);
      expect(b2.x >= r.x && b2.x + b2.w <= r.x + r.width && b2.y >= r.y && b2.y + b2.h <= r.y + r.height + 1, `${name(t)} 막대 안`).toBe(true);
    }
  });

  // 글 레이어 수 = 가게 + 머리글 + 제목 + 막대 글 + 기간 (+ 연락처, 자리가 있을 때만)
  const shopOwn = p.shop.trim() && !flat(p.headline).includes(p.shop.trim()) && !p.label.includes(p.shop.trim());
  const base = (shopOwn ? 1 : 0) + (p.label.trim() ? 1 : 0) + (p.headline.trim() ? 1 : 0) + want.reduce((n, b) => n + (b.left ? 1 : 0) + (b.right ? 1 : 0), 0) + (p.period.trim() ? 1 : 0);
  expect(tx.length).toBeGreaterThanOrEqual(base);
  expect(tx.length).toBeLessThanOrEqual(base + (p.phone || p.address ? 1 : 0));

  // 4. 입력에 없는 숫자 없음
  const source = [p.shop, p.label, p.headline, ...p.lines, ...p.items.flatMap((i) => [i.name, i.price, i.was ?? ""]), p.period, p.phone, p.address].join("\n");
  for (const t of tx) for (const d of t.text.match(/\d+/g) ?? []) expect(source.includes(d), `${name(t)} 숫자 ${d}`).toBe(true);

  // 글 색은 둘만: 글색 + 혜택 값 강조색
  expect(new Set(tx.map((t) => t.fill)).size).toBeLessThanOrEqual(2);
  for (const t of tx) expect([p.palette.ink, p.palette.accent]).toContain(t.fill);

  return { layers, tx, rects };
}

describe("글 중심 안내판 (notice)", () => {
  it("줄 나누기: 가장 앞 구분 기호에서 한 번, 시간의 쌍점은 안 나눔", () => {
    expect(splitLine("휴무 · 12월 24일(수) ~ 26일(금)")).toEqual({ left: "휴무", right: "12월 24일(수) ~ 26일(금)" });
    expect(splitLine("영업시간: 10:00 ~ 20:00")).toEqual({ left: "영업시간", right: "10:00 ~ 20:00" });
    expect(splitLine("10:00 ~ 20:00")).toEqual({ left: "10:00 ~ 20:00", right: "" });
    expect(splitLine("예약 - 전화 · 문자")).toEqual({ left: "예약", right: "전화 · 문자" });
    expect(splitLine("적립 → 결제 금액의 5%")).toEqual({ left: "적립", right: "결제 금액의 5%" });
    expect(splitLine("주차는 건물 뒤편을 이용해 주세요")).toEqual({ left: "주차는 건물 뒤편을 이용해 주세요", right: "" });
    expect(splitLine("공지:")).toEqual({ left: "공지:", right: "" });
  });

  it("막대 후보: 메뉴 먼저 · 다음 적은 줄 · 5개까지 · 정가는 안 씀 · 같은 막대는 한 번", () => {
    const bars = noticeBars(make({ items: MENU.slice(0, 3), lines: LINES }));
    expect(bars).toHaveLength(5);
    expect(bars[0]).toEqual({ left: "커트", right: "18,000원" });
    expect(bars[1]).toEqual({ left: "드라이", right: "25,000원" });
    expect(bars[3]).toEqual({ left: "휴무", right: "12월 24일(수) ~ 26일(금)" });
    expect(noticeBars(make({ items: MENU }))).toHaveLength(5);
    expect(noticeBars(make({ lines: ["예약 · 전화", "예약 · 전화", "  "] }))).toEqual([{ left: "예약", right: "전화" }]);
  });

  it("맞추기: 줄여도 안 되면 연락처 먼저, 그다음 뒤쪽 막대부터 뺀다 (늘 같은 답)", () => {
    // 머리 300 + 막대마다 100 + 연락처 60, 모두 배율만큼
    const need = (s: number, n: number, ct: boolean) => (300 + n * 100 + (ct ? 60 : 0)) * s;
    expect(chooseFit(need, 2000, 5, true)).toEqual({ s: 1, n: 5, contact: true });
    expect(chooseFit(need, 780, 5, true)).toEqual({ s: 0.9, n: 5, contact: true });
    expect(chooseFit(need, 650, 5, true)).toEqual({ s: 0.8, n: 5, contact: false });
    expect(chooseFit(need, 610, 5, true)).toEqual({ s: 0.8, n: 4, contact: true });
    expect(chooseFit(need, 560, 5, true)).toEqual({ s: 0.8, n: 4, contact: false });
    expect(chooseFit(need, 200, 5, true)).toEqual({ s: 0.66, n: 0, contact: false });
    expect(chooseFit(need, 560, 5, true)).toEqual(chooseFit(need, 560, 5, true));
  });

  for (const size of SIZES)
    for (const n of [0, 2, 5, 8])
      for (const lines of [[], LINES])
        for (const full of [false, true]) {
          const p = make({
            items: MENU.slice(0, n),
            lines,
            label: full ? "연말 안내" : "",
            period: full ? "2026.12.1 ~ 12.31" : "",
            phone: full ? "051-123-4567" : "",
            address: full ? "부산 남구 용소로 12, 2층" : "",
          });
          it(`${size.id} · 메뉴 ${n} · 줄 ${lines.length} · ${full ? "기간·연락처 있음" : "없음"}`, () => {
            check(p, size);
          });
        }

  for (const size of SIZES)
    for (const [name, p] of [["휴무 안내", holiday], ["포인트 충전표", points]] as const)
      it(`${size.id} · ${name}`, () => {
        const { rects, tx } = check(p, size);
        expect(rects).toHaveLength(p === holiday ? 2 : 3);
        if (p === points) expect(tx.find((t) => t.text === "36만 원 적립")?.fill).toBe(PAL.accent);
      });

  it("막대가 없으면 빈 막대 없이 제목과 기간만", () => {
    for (const size of SIZES) {
      const { rects, tx } = check(make({ period: "12월 24일 ~ 26일" }), size);
      expect(rects).toHaveLength(0);
      expect(tx.map((t) => flat(t.text))).toEqual(["온결 에스테틱", "12월 휴무 안내", "12월 24일 ~ 26일"]);
    }
  });

  it("가로(16:9)는 제목이 왼쪽, 막대가 오른쪽", () => {
    const size = SIZES.find((s) => s.id === "16:9")!;
    const { rects, tx } = check(points, size);
    const head = tx.find((t) => t.text.includes("충전하면"))!;
    expect(head.x + head.width).toBeLessThanOrEqual(size.width / 2);
    for (const r of rects) expect(r.x).toBeGreaterThanOrEqual(size.width / 2);
  });

  it("세로는 막대가 가로 76%, 둥근 알약 모양", () => {
    const size = SIZES.find((s) => s.id === "4:5")!;
    const { rects } = check(points, size);
    for (const r of rects) {
      expect(r.width / size.width).toBeCloseTo(0.76, 1);
      expect(r.cornerRadius).toBeCloseTo(r.height / 2, 0);
    }
  });

  it("제목에 가게 이름이 있으면 머리줄을 안 그려 가게 이름은 한 번", () => {
    for (const size of SIZES) check(make({ headline: "온결 에스테틱\n12월 휴무", lines: LINES }), size);
  });

  it("긴 한 줄 제목은 두 줄로 나눠 크게, 글은 그대로", () => {
    const headline = "설 연휴 휴무 및 진료 일정을 알려 드립니다";
    const { tx } = check(make({ headline }), SIZES[2]);
    const h = tx.find((t) => flat(t.text) === headline);
    expect(h?.text.split("\n")).toHaveLength(2);
  });

  it("같은 입력이면 늘 같은 그림 (빠지는 막대도 같음)", () => {
    for (const size of SIZES) {
      const p = make({ label: "연말 안내", items: MENU, lines: LINES, period: "2026.12.1 ~ 12.31", phone: "051-123-4567", address: "부산 남구 용소로 12, 2층" });
      expect(JSON.stringify(composeNotice(p, size))).toBe(JSON.stringify(composeNotice(p, size)));
    }
  });

  it("배경은 맨 아래 잠긴 판, 그림 크기 그대로", () => {
    const size = SIZES[0];
    const out = composeNotice(points, size);
    expect(out.size).toBe(size);
    expect(out.background).toBe(PAL.bg);
    expect(out.layers[0]).toMatchObject({ id: "bg", kind: "rect", x: 0, y: 0, width: size.width, height: size.height, locked: true });
  });
});
