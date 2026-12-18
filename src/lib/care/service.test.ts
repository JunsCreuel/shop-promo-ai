import { describe, expect, it } from "vitest";
import { HELP_ARTICLES, HELP_CATEGORIES, articlesOf } from "@/lib/help/faq";
import { CONSULT_LABEL, HOME_NAV, SITE } from "@/config/site";
import { CARE_CASES, CARE_FACTS, CARE_FAQ, CARE_JOBS, CARE_REQUEST, TRIAL_STEPS, TRIAL_TERMS } from "./service";

const helpText = HELP_CATEGORIES.flatMap((c) => articlesOf(c.id)).flatMap((a) => [a.q, a.lead, ...a.sections.flatMap((s) => [s.title, ...(s.body ?? []), ...(s.steps ?? [])])]);
const cells = [...CARE_FACTS.map((r) => r.value), ...CARE_JOBS.map((r) => r.what), ...TRIAL_STEPS.map((r) => r.what), ...CARE_REQUEST.rows.map((r) => r.value)];
const everyLine = [...cells, ...Object.values(TRIAL_TERMS), ...CARE_FAQ.flatMap((f) => [f.q, f.a]), ...helpText, SITE.tagline, SITE.description, CONSULT_LABEL, ...HOME_NAV.map((n) => n.label)];

describe("서비스 안내 글", () => {
  it("대상은 매장 · 온라인 쇼핑몰 · 기업, 맡는 일 넷", () => {
    expect(CARE_FACTS[0].value).toMatch(/부산.*김해.*매장.*온라인 쇼핑몰.*기업/);
    expect(CARE_JOBS.map((j) => j.name)).toEqual(["홍보 일정", "행사 기획과 디자인", "인쇄 · 배송", "SNS 게시"]);
  });

  it("체험 조건: 10곳은 모집할 수, 실비 · 범위는 시작 전 합의, 정식 요금은 미정", () => {
    expect(TRIAL_TERMS.recruitment).toMatch(/부산.*김해.*매장.*온라인 쇼핑몰.*기업.*총 10곳/);
    expect(TRIAL_TERMS.start).toMatch(/한 곳씩.*2주.*이용료는 없습니다/);
    expect(TRIAL_TERMS.print).toMatch(/체험 전에.*실비.*누가 얼마를 부담/);
    expect(TRIAL_TERMS.price).toMatch(/아직 정해지지 않았습니다.*체험이 끝나면.*요금제별/);
    expect(TRIAL_STEPS).toHaveLength(4);
    for (const line of everyLine) if (line.includes("10곳")) expect(line, line).not.toMatch(/고객 10곳|10곳과|10곳이 이용|확보|달성/);
  });

  // 예시 메뉴의 판매 가격은 서비스 요금이 아니라서 뺀다
  it("정하지 않은 상품을 적지 않는다 (값 · 할인 · 건수 · 방문 촬영 · 무제한 수정 · 네이버 플레이스)", () => {
    const menuPrice = CARE_REQUEST.rows.find((r) => r.label === "추가 확인")?.value;
    for (const line of everyLine.filter((x) => x !== menuPrice)) expect(line, line).not.toMatch(/\d\s*만\s*원|[\d,]{5,}원|선착순|정상가|방문 촬영|무제한|네이버 플레이스|월 \d+건|월 \d+장|라이트|스탠다드|프리미엄|재인쇄/);
  });

  it("표 안의 글은 문장으로 끝나지 않는다 (요 · 다 로 끝나는 줄 없음)", () => {
    for (const cell of cells) expect(cell, cell).not.toMatch(/(요|니다)[.)]?$/);
  });

  it("질문 답은 합니다체 (부탁하는 줄만 \"알려 주세요\")", () => {
    for (const f of CARE_FAQ) for (const s of f.a.split(/(?<=\.)\s/)) expect(s, f.slug).toMatch(/(니다|알려 주세요)\.$/);
  });

  it("실제 사례는 지어내지 않는다 (받은 자료가 없으면 비어 있음)", () => {
    for (const c of CARE_CASES) expect(c.shop && c.before && c.after && c.numbers.length).toBeTruthy();
  });

  it("쓰지 않는 말: 보장 · 100% · 최저가 · 1위 · 준비 중 · 자동화 · 매출 · 팔로워 약속", () => {
    for (const line of everyLine) expect(line, line).not.toMatch(/보장|100\s*%|최저가|1위|준비 중|업데이트 예정|자동으로|자동화|매출|팔로워/);
  });
});

describe("자주 묻는 질문 화면", () => {
  it("무료 체험 분류에 첫 화면 질문이 그대로 나온다", () => {
    expect(articlesOf("care").map((a) => a.q)).toEqual(CARE_FAQ.map((f) => f.q));
  });

  it("주소가 겹치는 글이 없다", () => {
    const slugs = HELP_ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("보이는 글에 로그인 · 결제 · 다운로드 안내가 없다", () => {
    expect(helpText.length).toBeGreaterThan(CARE_FAQ.length);
    for (const text of helpText) expect(text, text).not.toMatch(/로그인|결제 기능|다운로드|이용 횟수|크레딧/);
  });
});
