import { describe, expect, it } from "vitest";
import { channelsFor } from "@/config/channels";
import { extractorFor } from "@/lib/locale/extract";
import { EVENT_FIXTURES, FIXTURE_TODAY } from "./fixtures";
import { buildFacts, validateEventForm } from "./schema";
import { parseOutput, verifyPlan, type CheckBasis, type PlanOutput } from "./verify";

/** 세트 기획 결과 검사: 고정 시험 입력 1번(피드·네이버 예약)과 2번(전화 예약·정가 없는 시술)으로 본다 */

function basisOf(i: number): CheckBasis {
  const fx = EVENT_FIXTURES[i];
  const r = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
  if (!r.ok) throw new Error(fx.id);
  return { country: "KR", industry: "beauty", facts: buildFacts(r.store, r.event), input: r.event, phoneDigits: r.store.phone };
}

// 1번: 라온 에스테틱 · 수분 진정 관리 39,000원 (정가 70,000원, 44%) · 12월 31일(금)까지 · 네이버 예약 · 다른 할인과 중복 불가
const good1 = (): PlanOutput => ({
  ig_feed: {
    caption:
      "건조한 계절, 첫 방문 수분 케어 💧\n수분 진정 관리 70,000원 → 39,000원 (44%)\n12월 31일(금)까지 · 첫 방문 고객, 1인 1회\n네이버 예약으로 편하게 예약해 주세요.\n다른 할인과 중복 불가",
    hashtags: ["#수분관리", "#피부관리", "#부산피부관리", "#부산수분관리", "#용호동피부관리"],
    careSteps: [],
  },
  ig_story: { headline: "첫 방문 39,000원", sub: ["12월 31일(금)까지", "네이버 예약"] },
  naver_booking: {
    productName: "[첫 방문] 수분 진정 관리",
    description: "첫 방문 고객, 1인 1회 수분 진정 관리 39,000원 (정가 70,000원). 기간 12월 31일(금)까지. 다른 할인과 중복 불가",
  },
  naver_place_news: { body: "첫 방문 이벤트 안내\n수분 진정 관리 39,000원\n12월 31일(금)까지 · 첫 방문 고객, 1인 1회\n네이버 예약으로 신청해 주세요.\n다른 할인과 중복 불가" },
});

const codes = (p: PlanOutput, i = 0) => verifyPlan(p, basisOf(i)).map((f) => `${f.code}:${f.channel}${f.field ? `.${f.field}` : ""}`);

describe("세트 기획 결과 검사", () => {
  it("모든 값이 맞으면 통과", () => {
    expect(verifyPlan(good1(), basisOf(0))).toEqual([]);
  });

  it("형식이 틀리면 format 실패", () => {
    const r = parseOutput({ ig_feed: { caption: "x" } }, channelsFor("KR"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.failures[0].code).toBe("format");
    const ok = parseOutput({ ...good1(), ig_feed: { caption: " a ", hashtags: ["용호동 피부관리", "##수분"], careSteps: [] } }, channelsFor("KR"));
    expect(ok.ok && ok.plan.ig_feed!.hashtags).toEqual(["#용호동피부관리", "#수분"]);
  });

  it("글자 수·개수", () => {
    const p = good1();
    p.naver_booking!.productName = "가".repeat(26);
    p.ig_feed!.hashtags = ["#용호동", "#a", "#b", "#c", "#d", "#e"];
    p.ig_story!.sub = [];
    expect(codes(p)).toEqual(expect.arrayContaining(["too_long:naver_booking.productName", "too_many:ig_feed.hashtags", "too_few:ig_story.sub"]));
  });

  it("꼭 들어갈 값이 빠지면 실패 (가격·기간·대상·주의사항·시술 이름·예약 방법·동네 태그)", () => {
    const p = good1();
    p.naver_place_news!.body = "첫 방문 이벤트를 합니다. 많이 와 주세요.";
    p.ig_feed!.hashtags = ["#피부관리", "#수분관리", "#첫방문", "#부산피부관리", "#남구피부관리"];
    const c = codes(p);
    for (const code of ["missing_name", "missing_price", "missing_date", "missing_target", "missing_notice", "missing_booking"]) expect(c).toContain(`${code}:naver_place_news.body`);
    expect(c).toContain("missing_area_tag:ig_feed.hashtags");
  });

  it("대상·조건·시술 이름은 띄어쓰기만 달라도 통과", () => {
    const p = good1();
    p.naver_booking!.description = (p.naver_booking!.description as string).replace("첫 방문 고객, 1인 1회", "첫방문 고객,1인 1회").replace("수분 진정 관리", "수분진정 관리");
    expect(verifyPlan(p, basisOf(0))).toEqual([]);
  });

  it("A. 할인율: 정가·행사가로 계산한 반올림 값과 같아야 하고, 정가가 없는 시술에 % 가 나오면 실패", () => {
    const p = good1();
    p.ig_feed!.caption = (p.ig_feed!.caption as string).replace("(44%)", "(45%)");
    expect(codes(p)).toContain("wrong_percent:ig_feed.caption");
    // 2번 입력: 겨드랑이 왁싱은 정가가 없음 → 할인율이 있는 시술은 39%(브라질리언)·34%(인중)만
    const b2 = basisOf(1);
    const ex = extractorFor("KR");
    expect(ex.percents("브라질리언 39% · 인중 34%")).toEqual([39, 34]);
    const p2 = plan2();
    expect(verifyPlan(p2, b2)).toEqual([]);
    p2.ig_story!.headline = "최대 50% 할인";
    expect(verifyPlan(p2, b2).map((f) => f.code)).toContain("wrong_percent");
  });

  it("A. 정가가 하나도 없으면 할인율이 나오면 실패", () => {
    const b = basisOf(0);
    b.input = { ...b.input, treatments: [{ ...b.input.treatments[0], regularPrice: null }] };
    b.facts = { ...b.facts, treatments: [{ ...b.facts.treatments[0], regularPrice: null, discount: null }] };
    const p = good1();
    p.naver_booking!.description = (p.naver_booking!.description as string).replace(" (정가 70,000원)", "");
    const f = verifyPlan(p, b).map((x) => x.code);
    expect(f).toContain("wrong_percent");
    expect(f).toContain("wrong_price"); // 피드 본문의 70,000원도 입력에 없는 금액
  });

  it("입력에 없는 금액·날짜·전화번호는 실패", () => {
    const p = good1();
    p.ig_feed!.caption += "\n지금 예약하면 31,000원 할인! 12월 24일(금) 마감 · 010-9999-8888";
    const c = codes(p);
    expect(c).toContain("wrong_price:ig_feed.caption");
    expect(c).toContain("wrong_date:ig_feed.caption");
    expect(c).toContain("wrong_phone:ig_feed.caption");
  });

  it("B. 날짜·가격은 표기가 달라도 숫자가 같으면 통과, 요일이 틀리면 실패", () => {
    const p = good1();
    p.ig_story = { headline: "첫 방문 3만 9천원", sub: ["~12.31(금)", "네이버 예약"] };
    expect(verifyPlan(p, basisOf(0))).toEqual([]);
    p.ig_story.sub = ["~12월 31일(토)까지"];
    expect(codes(p)).toContain("wrong_weekday:ig_story.sub");
  });

  it("B. 전화번호는 하이픈·띄어쓰기와 상관없이 숫자로 비교 (전화 예약이면 꼭 들어감)", () => {
    const p = plan2();
    expect(verifyPlan(p, basisOf(1))).toEqual([]);
    p.naver_place_news!.body = (p.naver_place_news!.body as string).replace("051-765-4321", "051 765 4321");
    expect(verifyPlan(p, basisOf(1))).toEqual([]);
    p.naver_place_news!.body = (p.naver_place_news!.body as string).replace("051 765 4321", "");
    expect(verifyPlan(p, basisOf(1)).map((f) => f.code)).toContain("missing_phone");
  });

  it("가격 표기 여러 가지를 같은 숫자로 읽는다", () => {
    const ex = extractorFor("KR");
    expect(ex.prices("39,000원 / 3만 9천원 / 3.9만원 / 39000 원 / 9천원").sort()).toEqual([39000, 39000, 39000, 39000, 9000].sort());
    expect(ex.dates("11월 30일(월) · 11.1 · 2027년 1월 10일 · 3.9만원 · 010.1234.5678")).toEqual([
      { y: null, m: 11, d: 30, weekday: 1 },
      { y: 2027, m: 1, d: 10, weekday: null },
      { y: null, m: 11, d: 1, weekday: null },
    ]);
    expect(ex.phones("문의 010.1234.5678, 02 333 4444, 1588-1234")).toEqual(["01012345678", "023334444", "15881234"]);
  });
});

// 2번: 온결 왁싱 · 브라질리언 49,000원(정가 80,000원, 39%) · 겨드랑이 15,000원(정가 없음) · 인중 9,900원(정가 15,000원, 34%)
// 11월 1일(월) ~ 11월 30일(화) · 첫 방문 여성 고객 · 전화 예약 051-765-4321 · 주의사항 없음
function plan2(): PlanOutput {
  const list = "브라질리언 왁싱 49,000원 (39%)\n겨드랑이 왁싱 15,000원\n인중 왁싱 9,900원 (34%)";
  return {
    ig_feed: { caption: `첫 방문 왁싱 이벤트\n${list}\n11월 1일(월) ~ 11월 30일(화)\n첫 방문 여성 고객\n전화 예약 051-765-4321`, hashtags: ["#브라질리언왁싱", "#왁싱", "#서면왁싱", "#서면브라질리언", "#서면왁싱샵"], careSteps: [] },
    ig_story: { headline: "첫 방문 9,900원부터", sub: ["11월 30일(화)까지", "전화 예약"] },
    naver_booking: { productName: "첫 방문 왁싱 이벤트", description: `${list}\n11월 1일(월) ~ 11월 30일(화)\n첫 방문 여성 고객` },
    naver_place_news: { body: `${list}\n11월 1일(월) ~ 11월 30일(화) · 첫 방문 여성 고객\n전화 예약 051-765-4321` },
  };
}

// ── 2.1: 선택 항목을 채운 입력 (skin-basic-full: 60분 · 꼼꼼한 클렌징 → 수분 앰플 흡수 관리 → 쿨링 진정 팩 · 특징 "1인 원장 운영", "관리 후 차 한 잔") ──
const full = (): PlanOutput => ({
  ...good1(),
  ig_feed: {
    caption:
      "날이 차가워지면 피부도 금세 당기죠.\n\n첫 방문 고객, 1인 1회 수분 진정 관리 39,000원 (44%)\n\n60분 동안\n꼼꼼한 클렌징 → 수분 앰플 흡수 관리 → 쿨링 진정 팩\n\n✔ 정가 70,000원 → 39,000원\n📅 12월 31일(금)까지\n⚠ 다른 할인과 중복 불가\n\n1인 원장 운영 · 관리 후 차 한 잔\n네이버 예약 · 용호동",
    hashtags: ["#수분관리", "#피부관리", "#부산피부관리", "#부산수분관리", "#용호동피부관리"],
    careSteps: ["꼼꼼한 클렌징", "수분 앰플 흡수 관리", "쿨링 진정 팩"],
  },
});
const fullCodes = (p: PlanOutput) => verifyPlan(p, basisOf(3)).map((f) => `${f.code}:${f.detail}`);

describe("2.1 입력에 없는 관리 정보·특징 검사", () => {
  it("입력한 관리 순서·소요 시간·가게 특징만 쓰면 통과 (가격 화살표 줄은 관리 순서로 보지 않음)", () => {
    expect(verifyPlan(full(), basisOf(3))).toEqual([]);
  });

  it("입력에 없는 소요 시간·횟수는 실패", () => {
    const p = full();
    p.ig_feed!.caption = (p.ig_feed!.caption as string).replace("60분 동안", "90분 동안 5단계로");
    expect(fullCodes(p)).toEqual(expect.arrayContaining(["invented_number:90분", "invented_number:5"]));
    // 관리 순서 줄 수(3)와 같은 "3단계"는 입력에서 나온 숫자
    const q = full();
    q.ig_feed!.caption = (q.ig_feed!.caption as string).replace("60분 동안", "60분 동안 3단계로");
    expect(verifyPlan(q, basisOf(3))).toEqual([]);
  });

  it("근거 칸: 입력에 없는 줄이면 invented_steps, 본문에 없으면 step_not_in_caption", () => {
    const p = full();
    p.ig_feed!.careSteps = ["꼼꼼한 클렌징", "고주파 리프팅"];
    expect(fullCodes(p)).toContain("invented_steps:고주파 리프팅");
    const q = full();
    q.ig_feed!.caption = (q.ig_feed!.caption as string).replace(" → 쿨링 진정 팩", "");
    expect(fullCodes(q)).toContain("step_not_in_caption:쿨링 진정 팩");
  });

  it("본문의 화살표 줄에 입력에 없는 단계가 있으면 실패, 관리 순서를 입력하지 않았는데 화살표 줄이 나와도 실패", () => {
    const p = full();
    p.ig_feed!.caption = (p.ig_feed!.caption as string).replace("쿨링 진정 팩", "쿨링 진정 팩 → 모델링 팩");
    expect(fullCodes(p)).toContain("invented_steps:모델링 팩");
    const base = good1();
    base.ig_feed!.caption = `${base.ig_feed!.caption}\n클렌징 → 각질 정리 → 수분 팩`;
    expect(verifyPlan(base, basisOf(0)).map((f) => f.code)).toContain("invented_steps");
  });

  it("입력에 없는 가게 특징 낱말(주차·여성 전용 등)은 실패, 입력에 있으면 통과", () => {
    const p = full();
    p.ig_feed!.caption = `${p.ig_feed!.caption}\n주차 가능해요`;
    expect(fullCodes(p)).toContain("invented_feature:주차");
    // waxing-three-full 은 가게 특징에 "여성 전용", "1인실" 이 있다
    const w = plan2();
    w.ig_feed!.caption = `${w.ig_feed!.caption}\n여성 전용 · 1인실`;
    expect(verifyPlan(w, basisOf(4)).map((f) => f.code)).not.toContain("invented_feature");
    expect(verifyPlan(w, basisOf(1)).map((f) => f.code)).toContain("invented_feature");
  });

  it("효과를 약속하는 기본 금지 표현은 실패", () => {
    const p = full();
    p.ig_feed!.caption = `${p.ig_feed!.caption}\n피부 재생에 좋아요`;
    expect(fullCodes(p)).toContain("banned:피부 재생");
  });
});
