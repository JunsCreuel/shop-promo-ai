import { describe, expect, it } from "vitest";
import { CARE_FIRST_MONTH, CARE_FROM, CARE_OPTIONS, CARE_PACKAGES, fmtMan } from "@/lib/credits/plans";
import { HELP_ARTICLES, HELP_CATEGORIES, articlesOf } from "@/lib/help/faq";
import { CARE_CASES, CARE_COMPARE, CARE_COMPARE_NOTE, CARE_COMPARE_ROWS, CARE_FAQ, CARE_RHYTHM, CARE_START } from "./service";

/** 관리 서비스 안내: 패키지 값 · 건수, 질문 일곱, 쓰지 않는 말 */
const pkg = (id: string) => CARE_PACKAGES.find((p) => p.id === id)!;
const everyLine = [
  ...CARE_PACKAGES.flatMap((p) => [p.name, p.base ?? "", ...p.items, p.note ?? ""]),
  ...CARE_OPTIONS,
  ...CARE_START.flatMap((r) => [r.label, r.value]),
  ...CARE_RHYTHM.flatMap((r) => [r.when, r.what]),
  ...CARE_COMPARE.flatMap((c) => [c.name, ...c.cells]),
  CARE_COMPARE_NOTE,
  ...CARE_FAQ.flatMap((f) => [f.q, f.a]),
];

describe("관리 서비스 패키지", () => {
  it("값: 라이트 45만 · 스탠다드 59만 · 프리미엄 88만, 첫 달 라이트 19만", () => {
    expect(CARE_PACKAGES.map((p) => [p.name, p.price])).toEqual([
      ["라이트", 450_000],
      ["스탠다드", 590_000],
      ["프리미엄", 880_000],
    ]);
    expect(CARE_FIRST_MONTH).toBe(190_000);
    expect(CARE_FROM).toBe(450_000);
    expect(fmtMan(CARE_FROM)).toBe("45만 원");
  });

  it("값의 간격: 라이트는 스탠다드보다 25% 넘게 싸지 않고, 프리미엄은 50% 넘게 비싸지 않다", () => {
    const [light, standard, premium] = ["light", "standard", "premium"].map((id) => pkg(id).price);
    expect(light).toBeLessThan(standard);
    expect(light).toBeGreaterThanOrEqual(standard * 0.75);
    expect(premium).toBeGreaterThan(standard);
    expect(premium).toBeLessThanOrEqual(standard * 1.5);
  });

  it("정가: 60만 · 80만 · 120만, 받는 값과의 차이는 20~30%", () => {
    expect(CARE_PACKAGES.map((p) => p.list)).toEqual([600_000, 800_000, 1_200_000]);
    for (const p of CARE_PACKAGES) {
      const off = 1 - p.price / p.list;
      expect(off, p.name).toBeGreaterThanOrEqual(0.2);
      expect(off, p.name).toBeLessThanOrEqual(0.3);
    }
  });

  it("건수: 라이트 월 8건(기획 · 제작 · 업로드) · 포스터 2장 · 새소식 2건 · 홍보 계획 캘린더", () => {
    expect(pkg("light").items).toEqual(["인스타 · 스레드 게시물 월 8건 (기획 · 제작 · 업로드)", "포스터 2장", "네이버 플레이스 새소식 2건", "홍보 계획 캘린더 (매월 25일)"]);
  });

  it("건수: 스탠다드 = 라이트 + 릴스 4편 · 블로그 4건 · 답글 초안 · 월말 리포트", () => {
    expect(pkg("standard").base).toContain("라이트");
    expect(pkg("standard").items).toEqual(["릴스 4편", "블로그 글 4건", "리뷰 · 댓글 답글 초안 (수시)", "월말 리포트 1장"]);
  });

  it("처음 시작할 때: 첫 달 라이트 값 · 계약 전 시안", () => {
    expect(CARE_START.map((r) => `${r.label} ${r.value}`)).toEqual(["첫 달 라이트 190,000원", "계약 전 시안 포스터 1장 무료"]);
  });

  it("건수: 프리미엄 릴스 8편 · 블로그 8건 · 포스터 4장 · 방문 촬영 1회 · 광고 운영(광고비 별도)", () => {
    expect(pkg("premium").items).toEqual(["릴스 8편", "블로그 글 8건", "포스터 4장", "방문 촬영 1회", "메타 광고 세팅과 운영 (광고비 별도)"]);
  });

  it("추가 옵션 셋", () => {
    expect(CARE_OPTIONS).toHaveLength(3);
  });
});

describe("관리 서비스 안내 글", () => {
  it("표 안의 글은 문장으로 끝나지 않는다 (요 · 다 로 끝나는 줄 없음)", () => {
    const cells = [...CARE_START.map((r) => r.value), ...CARE_COMPARE.flatMap((c) => c.cells), ...CARE_RHYTHM.map((r) => r.what), ...CARE_PACKAGES.flatMap((p) => p.items)];
    for (const cell of cells) expect(cell, cell).not.toMatch(/(요|니다)[.)]?$/);
  });

  it("한 달 리듬 다섯 줄, 스탠다드부터인 일은 패키지 표와 같게", () => {
    expect(CARE_RHYTHM).toHaveLength(5);
    const fromStandard = CARE_RHYTHM.filter((r) => r.from === "스탠다드").map((r) => r.what);
    expect(fromStandard.some((x) => x.includes("답글 초안"))).toBe(true);
    expect(fromStandard.some((x) => x.includes("리포트"))).toBe(true);
    expect(pkg("light").items.join(" ")).not.toMatch(/답글|리포트/);
  });

  it("비교: 네 가지 방법 × 세 줄, PROMO 값은 가장 싼 패키지에서", () => {
    expect(CARE_COMPARE).toHaveLength(4);
    for (const c of CARE_COMPARE) expect(c.cells).toHaveLength(CARE_COMPARE_ROWS.length);
    const us = CARE_COMPARE.filter((c) => c.us);
    expect(us).toHaveLength(1);
    expect(us[0].cells[0]).toBe("45만 원부터");
    expect(CARE_COMPARE_ROWS[0]).toBe("월 비용");
  });

  it("질문 일곱: 계약 기간 · 해지 · 수정 · 사진 · 계정 권한 · 광고비 · 업종", () => {
    expect(CARE_FAQ.map((f) => f.slug)).toEqual(["contract-term", "cancel", "revisions", "no-photos", "account-access", "ad-budget", "any-industry"]);
    for (const f of CARE_FAQ) expect(f.a.length, f.slug).toBeGreaterThan(10);
  });

  it("실제 사례는 지어내지 않는다 (받은 자료가 없으면 비어 있음)", () => {
    for (const c of CARE_CASES) expect(c.shop && c.before && c.after && c.numbers.length).toBeTruthy();
  });

  it("쓰지 않는 말: 보장 · 100% · 최저가 · 1위 · 준비 중, 매출 · 팔로워를 늘려 준다는 약속", () => {
    for (const line of everyLine) {
      expect(line, line).not.toMatch(/보장|100\s*%|최저가|1위|준비 중|업데이트 예정/);
      if (/매출|팔로워/.test(line)) expect(line, line).toMatch(/약속하지 않/);
    }
  });
});

describe("자주 묻는 질문 화면", () => {
  it("계약 · 비용 분류에 일곱 질문이 그대로 나온다", () => {
    expect(articlesOf("care").map((a) => a.q)).toEqual(CARE_FAQ.map((f) => f.q));
  });

  it("주소가 겹치는 글이 없다", () => {
    const slugs = HELP_ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("보이는 글에 로그인 · 결제 · 다운로드 안내와 \"준비 중\"이 없다", () => {
    const shown = HELP_CATEGORIES.flatMap((c) => articlesOf(c.id));
    expect(shown.length).toBeGreaterThanOrEqual(CARE_FAQ.length + 3);
    for (const a of shown) {
      const text = [a.q, a.lead, ...a.sections.flatMap((s) => [s.title, ...(s.body ?? []), ...(s.steps ?? [])])].join("\n");
      expect(text, a.slug).not.toMatch(/준비 중|로그인|결제 기능|다운로드|이용 횟수|크레딧/);
    }
  });
});
