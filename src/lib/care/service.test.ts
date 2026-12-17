import { describe, expect, it } from "vitest";
import { CARE_ASK, CARE_DEAL_SHOPS, CARE_FROM, CARE_OPTIONS, CARE_PACKAGES, fmtMan } from "@/lib/credits/plans";
import { HELP_ARTICLES, HELP_CATEGORIES, articlesOf } from "@/lib/help/faq";
import { CARE_CASES, CARE_FAQ, CARE_JOBS, CARE_LOG, CARE_REPORT, CARE_REVISION, CARE_RHYTHM, CARE_START } from "./service";

/** 관리 서비스 안내: 패키지 값 · 건수, 맡는 일 넷, 질문 아홉, 쓰지 않는 말 */
const pkg = (id: string) => CARE_PACKAGES.find((p) => p.id === id)!;
const everyLine = [
  ...CARE_PACKAGES.flatMap((p) => [p.name, p.base ?? "", ...p.items, p.note ?? ""]),
  ...CARE_OPTIONS,
  ...CARE_START.flatMap((r) => [r.label, r.value]),
  ...CARE_RHYTHM.flatMap((r) => [r.when, r.what]),
  ...CARE_FAQ.flatMap((f) => [f.q, f.a]),
  ...CARE_REVISION.rows.flatMap((r) => [r.label, r.value]),
  ...CARE_JOBS.flatMap((j) => [j.name, j.what]),
  ...CARE_LOG.flatMap((r) => [r.what, r.where]),
  ...CARE_REPORT.flatMap((r) => [r.label, r.value]),
];

describe("관리 서비스 패키지", () => {
  it("값: 라이트 35만 · 스탠다드 65만 · 프리미엄은 값 대신 상담 문의", () => {
    expect(CARE_PACKAGES.map((p) => [p.name, p.price])).toEqual([
      ["라이트", 350_000],
      ["스탠다드", 650_000],
      ["프리미엄", undefined],
    ]);
    expect(CARE_ASK).toBe("상담 문의");
    expect(CARE_FROM).toBe(350_000);
    expect(fmtMan(CARE_FROM)).toBe("35만 원");
  });

  it("정가: 라이트 45만 · 스탠다드 85만, 줄 그은 값이 있으면 할인하는 가게 수를 같이 적는다", () => {
    expect(CARE_PACKAGES.map((p) => p.list)).toEqual([450_000, 850_000, undefined]);
    for (const p of CARE_PACKAGES) if (p.list) expect(p.list, p.name).toBeGreaterThan(p.price ?? Infinity);
    expect(CARE_DEAL_SHOPS).toBe(10);
    expect(CARE_START[0]).toEqual({ label: "라이트 · 스탠다드", value: "선착순 10곳 한정 할인" });
  });

  it("방문 촬영은 값이 있는 패키지마다 맨 앞 항목이고, 되는 지역을 같이 적는다", () => {
    for (const id of ["light", "standard"]) expect(pkg(id).items[0], id).toContain("방문 촬영");
    expect(CARE_START.find((r) => r.label === "방문 촬영 지역")?.value).toBeTruthy();
  });

  it("건수: 라이트 방문 촬영 · 게시물 월 8건 · 포스터 인쇄와 배송 · 플레이스 수정 · 재인쇄", () => {
    expect(pkg("light").items).toEqual(["방문 촬영 1회 (첫 달)", "인스타그램 · 스레드 합계 월 8건 (기획 · 제작 · 게시)", "포스터 월 1장 (인쇄 · 배송 포함)", "네이버 플레이스 메뉴 · 가격 · 영업시간 수정 (수시)", "가격 · 글자 오류 시 무료 재인쇄"]);
  });

  it("건수: 스탠다드 = 라이트 + 매월 방문 촬영 · 릴스 4편 · 블로그 4건 · 답글 초안 · 월말 리포트", () => {
    expect(pkg("standard").base).toContain("라이트");
    expect(pkg("standard").items).toEqual(["방문 촬영 매월 1회", "릴스 4편", "블로그 글 4건", "리뷰 · 댓글 답글 초안 (수시)", "월말 리포트 1장"]);
  });

  it("처음 시작할 때: 할인 조건 · 계약 전 시안 · 방문 촬영 지역", () => {
    expect(CARE_START.map((r) => `${r.label} ${r.value}`)).toEqual(["라이트 · 스탠다드 선착순 10곳 한정 할인", "계약 전 시안 포스터 1장 무료", "방문 촬영 지역 부산 · 김해 (그 밖의 지역은 상담 시 확인)"]);
  });

  it("건수: 프리미엄 릴스 8편 · 블로그 8건 · 포스터 4장 · 방문 촬영 매월 1회 · 광고 운영(광고비 별도)", () => {
    expect(pkg("premium").items).toEqual(["방문 촬영 매월 1회", "릴스 8편", "블로그 글 8건", "포스터 4장", "메타 광고 세팅과 운영 (광고비 별도)"]);
  });

  it("기록 · 리포트 예시: 올린 것의 수는 기록과 같고, 재지 않은 수치는 적지 않는다", () => {
    expect(CARE_REPORT[0].value).toContain(`${CARE_LOG.length}건`);
    for (const r of CARE_REPORT.slice(1)) expect(r.value, r.label).not.toMatch(/\d/);
  });

  it("추가 옵션 셋", () => {
    expect(CARE_OPTIONS).toHaveLength(3);
  });
});

describe("관리 서비스 안내 글", () => {
  it("표 안의 글은 문장으로 끝나지 않는다 (요 · 다 로 끝나는 줄 없음)", () => {
    const cells = [...CARE_START.map((r) => r.value), ...CARE_RHYTHM.map((r) => r.what), ...CARE_PACKAGES.flatMap((p) => p.items), ...CARE_JOBS.map((j) => j.what), ...CARE_REVISION.rows.map((r) => r.value)];
    for (const cell of cells) expect(cell, cell).not.toMatch(/(요|니다)[.)]?$/);
  });

  it("한 달 리듬 다섯 줄, 스탠다드부터인 일은 패키지 표와 같게", () => {
    expect(CARE_RHYTHM).toHaveLength(5);
    const fromStandard = CARE_RHYTHM.filter((r) => r.from === "스탠다드").map((r) => r.what);
    expect(fromStandard.some((x) => x.includes("답글 초안"))).toBe(true);
    expect(fromStandard.some((x) => x.includes("리포트"))).toBe(true);
    expect(pkg("light").items.join(" ")).not.toMatch(/답글|리포트/);
  });

  it("질문 아홉: 계약 · 해지 · 수정 · 사진 · 계정 · 광고비 · 업종 · 인쇄 · 주제", () => {
    expect(CARE_FAQ.map((f) => f.slug)).toEqual(["contract-term", "cancel", "revisions", "no-photos", "account-access", "ad-budget", "any-industry", "print-delivery", "monthly-topics"]);
    // 답은 합니다체 (부탁하는 줄만 "알려 주세요")
    for (const f of CARE_FAQ) for (const s of f.a.split(/(?<=\.)\s/)) expect(s, f.slug).toMatch(/(니다|알려 주세요)\.$/);
  });

  it("예약 독촉 · 무제한 수정을 쓰지 않는다", () => {
    for (const line of everyLine) expect(line, line).not.toMatch(/예약 마감|무제한/);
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
  it("계약 · 비용 분류에 첫 화면 질문이 그대로 나온다", () => {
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
