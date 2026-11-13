import { describe, expect, it } from "vitest";
import { channelsFor } from "@/config/channels";
import { FEED_EXAMPLES } from "@/config/feed-examples";
import { extractorFor } from "@/lib/locale/extract";
import { plan0, plan1, plan3 } from "./__fixtures__/plans";
import { EVENT_FIXTURES, FIXTURE_TODAY } from "./fixtures";
import { buildFacts, validateEventForm } from "./schema";
import { longestCommon, parseOutput, similarity, stepMentioned, verifyPlan, type CheckBasis, type PlanOutput } from "./verify";

/** 세트 기획 결과 검사: 고정 시험 입력 0번(네이버 예약)·1번(전화 예약·정가 없는 시술)·3번(관리 정보를 채운 입력)으로 본다 */

function basisOf(i: number): CheckBasis {
  const fx = EVENT_FIXTURES[i];
  const r = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
  if (!r.ok) throw new Error(fx.id);
  return { country: "KR", industry: "beauty", facts: buildFacts(r.store, r.event), input: r.event, phoneDigits: r.store.phone };
}

const str = (v: string | string[] | undefined) => v as string;
const codes = (p: PlanOutput, i = 0) => verifyPlan(p, basisOf(i)).map((f) => `${f.code}:${f.channel}${f.field ? `.${f.field}` : ""}`);
const detailCodes = (p: PlanOutput, i = 0) => verifyPlan(p, basisOf(i)).map((f) => `${f.code}:${f.detail ?? ""}`);

describe("세트 기획 결과 검사", () => {
  it("모든 값이 맞으면 통과 (0번·1번·3번)", () => {
    expect(verifyPlan(plan0(), basisOf(0))).toEqual([]);
    expect(verifyPlan(plan1(), basisOf(1))).toEqual([]);
    expect(verifyPlan(plan3(), basisOf(3))).toEqual([]);
  });

  it("형식이 틀리면 format 실패, 해시태그는 # 하나로 정리", () => {
    const r = parseOutput({ ig_feed: { captionA: "x" } }, channelsFor("KR"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.failures[0].code).toBe("format");
    const ok = parseOutput({ ...plan0(), ig_feed: { ...plan0().ig_feed, hashtags: ["용호동 피부관리", "##수분"] } }, channelsFor("KR"));
    expect(ok.ok && ok.plan.ig_feed!.hashtags).toEqual(["#용호동피부관리", "#수분"]);
  });

  it("글자 수·개수 (해시태그는 정확히 5개)", () => {
    const p = plan0();
    p.naver_booking!.productName = "가".repeat(26);
    p.ig_feed!.hashtags = ["#용호동", "#a", "#b", "#c", "#d", "#e"];
    expect(codes(p)).toEqual(expect.arrayContaining(["too_long:naver_booking.productName", "too_many:ig_feed.hashtags"]));
    p.ig_feed!.hashtags = ["#용호동", "#a", "#b", "#c"];
    expect(codes(p)).toContain("too_few:ig_feed.hashtags");
  });

  it("꼭 들어갈 값이 빠지면 실패 (가격·기간·대상·주의사항·시술 이름·예약 방법·동네 태그)", () => {
    const p = plan0();
    p.naver_place_news!.body = "첫 방문 이벤트를 열어요. 많이 와 주세요.";
    p.ig_feed!.hashtags = ["#피부관리", "#수분관리", "#첫방문", "#부산피부관리", "#남구피부관리"];
    const c = codes(p);
    for (const code of ["missing_name", "missing_price", "missing_date", "missing_target", "missing_notice", "missing_booking"]) expect(c).toContain(`${code}:naver_place_news.body`);
    expect(c).toContain("missing_area_tag:ig_feed.hashtags");
  });

  it("대상·조건·시술 이름은 띄어쓰기만 달라도 통과", () => {
    const p = plan0();
    p.naver_booking!.description = str(p.naver_booking!.description).replace("첫 방문 고객, 1인 1회", "첫방문 고객,1인 1회").replace("수분 진정 관리", "수분진정 관리");
    expect(verifyPlan(p, basisOf(0))).toEqual([]);
  });

  it("A. 할인율: 정가·행사가로 계산한 반올림 값과 같아야 하고, 정가가 없는 시술에 % 가 나오면 실패", () => {
    const p = plan0();
    p.ig_feed!.captionA = str(p.ig_feed!.captionA).replace("(44%)", "(45%)");
    expect(codes(p)).toContain("wrong_percent:ig_feed.captionA");
    const p2 = plan1();
    expect(verifyPlan(p2, basisOf(1))).toEqual([]);
    p2.naver_booking!.productName = "최대 50% 할인";
    expect(verifyPlan(p2, basisOf(1)).map((f) => f.code)).toContain("wrong_percent");
  });

  it("A. 정가가 하나도 없으면 할인율이 나오면 실패", () => {
    const b = basisOf(0);
    b.input = { ...b.input, treatments: [{ ...b.input.treatments[0], regularPrice: null }] };
    b.facts = { ...b.facts, treatments: [{ ...b.facts.treatments[0], regularPrice: null, discount: null }] };
    const f = verifyPlan(plan0(), b).map((x) => x.code);
    expect(f).toContain("wrong_percent");
    expect(f).toContain("wrong_price"); // 정가 70,000원도 입력에 없는 금액
  });

  it("입력에 없는 금액·날짜·전화번호는 실패", () => {
    const p = plan0();
    p.ig_feed!.captionA = `${p.ig_feed!.captionA}\n지금 예약하면 31,000원 할인! 12월 24일(금) 마감 · 010-9999-8888`;
    const c = codes(p);
    expect(c).toContain("wrong_price:ig_feed.captionA");
    expect(c).toContain("wrong_date:ig_feed.captionA");
    expect(c).toContain("wrong_phone:ig_feed.captionA");
  });

  it("B. 날짜·가격은 표기가 달라도 숫자가 같으면 통과, 요일이 틀리면 실패", () => {
    const p = plan0();
    p.naver_booking!.description = str(p.naver_booking!.description).replace("39,000원", "3만 9천원").replace("12월 31일(금)까지", "~12.31(금)");
    expect(verifyPlan(p, basisOf(0))).toEqual([]);
    p.naver_booking!.productName = "~12월 31일(토)까지";
    expect(codes(p)).toContain("wrong_weekday:naver_booking.productName");
  });

  it("B. 전화번호는 하이픈·띄어쓰기와 상관없이 숫자로 비교 (전화 예약이면 꼭 들어감)", () => {
    const p = plan1();
    p.naver_place_news!.body = str(p.naver_place_news!.body).replace("051-765-4321", "051 765 4321");
    expect(verifyPlan(p, basisOf(1))).toEqual([]);
    p.naver_place_news!.body = str(p.naver_place_news!.body).replace("051 765 4321", "");
    expect(verifyPlan(p, basisOf(1)).map((f) => f.code)).toContain("missing_phone");
  });

  it("가격·날짜·전화 표기 여러 가지를 같은 숫자로 읽는다", () => {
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

describe("2.1 입력에 없는 관리 정보·특징 검사 (3번: 60분 · 꼼꼼한 클렌징 → 수분 앰플 흡수 관리 → 쿨링 진정 팩)", () => {
  it("입력에 없는 소요 시간·횟수·사람 수는 실패, 관리 순서 줄 수와 같은 숫자는 통과", () => {
    const p = plan3();
    p.ig_feed!.captionA = str(p.ig_feed!.captionA).replace("넉넉하게 60분이에요", "넉넉하게 90분이에요, 5단계로 100명이 받았어요");
    expect(detailCodes(p, 3)).toEqual(expect.arrayContaining(["invented_number:90분", "invented_number:5", "invented_number:100"]));
    const q = plan3();
    q.ig_feed!.captionA = str(q.ig_feed!.captionA).replace("넉넉하게 60분이에요", "넉넉하게 60분, 3단계로 진행해요");
    expect(verifyPlan(q, basisOf(3))).toEqual([]);
  });

  it("근거 칸: 입력에 없는 줄이면 invented_steps, 본문에 없으면 step_not_in_caption", () => {
    const p = plan3();
    p.ig_feed!.careSteps = ["꼼꼼한 클렌징", "고주파 리프팅"];
    expect(detailCodes(p, 3)).toContain("invented_steps:고주파 리프팅");
    const q = plan3();
    q.ig_feed!.captionA = str(q.ig_feed!.captionA).replace("마지막에 쿨링 진정 팩을 올려 차분하게 정리해요.", "");
    q.ig_feed!.captionB = str(q.ig_feed!.captionB).replace(" → 쿨링 진정 팩", "");
    expect(detailCodes(q, 3)).toContain("step_not_in_caption:쿨링 진정 팩");
  });

  it("본문 화살표 줄에 입력에 없는 단계가 있으면 실패, 관리 순서를 입력하지 않았는데 화살표 줄이 나와도 실패", () => {
    const p = plan3();
    p.ig_feed!.captionB = str(p.ig_feed!.captionB).replace("→ 쿨링 진정 팩 순서로", "→ 모델링 팩 → 쿨링 진정 팩 순서로");
    expect(verifyPlan(p, basisOf(3)).map((f) => f.code)).toContain("invented_steps");
    const base = plan0();
    base.ig_feed!.captionA = `${base.ig_feed!.captionA}\n클렌징 → 각질 정리 → 수분 팩`;
    expect(verifyPlan(base, basisOf(0)).map((f) => f.code)).toContain("invented_steps");
  });

  it("입력에 없는 가게 특징 낱말(주차·여성 전용 등)은 실패, 입력에 있으면 통과", () => {
    const p = plan3();
    p.ig_feed!.captionA = `${p.ig_feed!.captionA}\n주차 가능해요`;
    expect(detailCodes(p, 3)).toContain("invented_feature:주차");
    // waxing-three-full(4번)은 가게 특징에 "여성 전용", "1인실" 이 있다
    const w = plan1();
    w.naver_place_news!.body = `${w.naver_place_news!.body}\n여성 전용 · 1인실`;
    expect(verifyPlan(w, basisOf(4)).map((f) => f.code)).not.toContain("invented_feature");
    expect(verifyPlan(w, basisOf(1)).map((f) => f.code)).toContain("invented_feature");
  });

  it("효과를 약속하는 기본 금지 표현은 실패", () => {
    const p = plan3();
    p.ig_feed!.captionA = str(p.ig_feed!.captionA).replace("차분하게 정리해요", "피부 재생까지 챙겨요");
    expect(detailCodes(p, 3)).toContain("banned:피부 재생");
  });
});

describe("소통형 피드 검사 (2026-11-13)", () => {
  it("구분선이 없으면, 대화 마지막이 질문이 아니면, 공지체·URL·이모지 남용이면 실패", () => {
    const noDiv = plan0();
    noDiv.ig_feed!.captionA = str(noDiv.ig_feed!.captionA).replace("━━━━━━━━━━\n", "");
    expect(codes(noDiv)).toContain("no_divider:ig_feed.captionA");

    const noQ = plan0();
    noQ.ig_feed!.captionA = str(noQ.ig_feed!.captionA).replace("건조한 날 꼭 챙기는 나만의 습관 있으세요? 💧", "편하게 들러 주세요 💧");
    expect(codes(noQ)).toContain("no_closing_question:ig_feed.captionA");

    const formal = plan0();
    formal.ig_feed!.captionA = str(formal.ig_feed!.captionA).replace("가볍게 경험해 보시라고 준비했어요.", "가볍게 경험해 보시도록 준비했습니다.");
    expect(detailCodes(formal)).toContain("formal_tone:습니다");

    const url = plan0();
    url.ig_feed!.captionA = str(url.ig_feed!.captionA).replace("예약: 네이버에서 '라온 에스테틱' 검색", "예약: https://naver.me/abcd1234");
    expect(codes(url)).toContain("has_url:ig_feed.captionA");

    const emoji = plan0();
    emoji.ig_feed!.captionA = str(emoji.ig_feed!.captionA).replace("습관 있으세요? 💧", "습관 있으세요? 💧✨");
    expect(codes(emoji)).toContain("too_many_emoji:ig_feed.captionA");
  });

  it("시술 설명을 입력했으면 350자 이상 (설명이 없으면 짧아도 통과)", () => {
    const p = plan3();
    p.ig_feed!.captionA = `피부 당기지 않으세요?\n\n수분 진정 관리 준비했어요. 꼼꼼한 클렌징 → 수분 앰플 흡수 관리 → 쿨링 진정 팩, 60분이에요.\n\n어떠세요?\n\n${str(p.ig_feed!.captionA).split("━━━━━━━━━━")[1].replace(/^/, "━━━━━━━━━━")}`;
    expect(codes(p, 3)).toContain("too_short:ig_feed.captionA");
    expect(verifyPlan(plan0(), basisOf(0))).toEqual([]);
  });

  it("업종 예시 문장과 12자 이상 똑같으면 실패, 입력에서 온 글이 겹치는 것은 괜찮음", () => {
    const p = plan0();
    p.ig_feed!.captionA = str(p.ig_feed!.captionA).replace("요즘 세안하고 나면 얼굴이 금방 당기지 않으세요?", "히터 켜 둔 사무실에서 오후만 되면 화장이 들뜨지 않으세요?");
    expect(codes(p)).toContain("example_copy:ig_feed.captionA");
    expect(longestCommon("가나다 라마바사", "xx가나다  라마yy")).toBe("가나다 라마");
  });

  it("가게 이름 해시태그는 실패", () => {
    const p = plan0();
    p.ig_feed!.hashtags = ["#수분관리", "#피부관리", "#부산피부관리", "#라온에스테틱", "#용호동피부관리"];
    expect(codes(p)).toContain("store_tag:ig_feed.hashtags");
  });

  it("본문 A·B 첫 세 문장이 비슷하면 실패", () => {
    const p = plan0();
    p.ig_feed!.captionB = p.ig_feed!.captionA;
    expect(codes(p)).toContain("ab_similar:ig_feed");
    expect(similarity("요즘 피부가 당기지 않으세요?", "요즘 피부가 당기지 않으신가요?")).toBeGreaterThan(0.5);
    expect(similarity("요즘 피부가 당기지 않으세요?", "올해 처음으로 목도리를 꺼냈어요.")).toBeLessThan(0.3);
  });

  it("손님 이야기·후기 낱말은 원장님 한마디 등 입력에 없으면 실패", () => {
    const p = plan0();
    p.ig_feed!.captionB = str(p.ig_feed!.captionB).replace("요즘 피부 컨디션은 어떠세요?", "어제 오신 손님도 좋아하셨어요. 요즘 피부 컨디션은 어떠세요?");
    expect(detailCodes(p)).toContain("invented_story:손님");
    const b = basisOf(0);
    b.input = { ...b.input, ownerNote: "건조하다는 손님이 많이 찾아오세요" };
    expect(verifyPlan(p, b).map((f) => f.code)).not.toContain("invented_story");
  });
});

/**
 * 사용자가 준 좋은 예시 5개(config/feed-examples/aesthetic.json)는 우리 검사를 통과해야 한다 (2026-11-13 사용자: "이런 내용이 들어가 줘야 한다").
 * 검사가 이런 글(관리 순서를 말로 풀기, "프로필 링크에서" 예약, "댓글로 나눠 주세요!" 마무리)을 막으면 AI 가 다시 딱딱한 글로 돌아간다.
 * 예시의 "가정한 입력"을 입력 양식으로 옮겨 본문 하나(captionA 칸)씩 검사한다. 예시 자기 자신과 같다는 example_copy 는 당연하므로 뺀다.
 */
describe("사용자 예시 5개는 검사를 통과한다", () => {
  const S = (area: string, address: string, features: string[]) => ({ name: "OO에스테틱", area, phone: "010-2222-3333", address, naverBookingUrl: "https://naver.me/abcd1234", features });
  const E = (treatment: Record<string, string>, startDate: string, endDate: string, notice: string, ownerNote = "") => ({
    treatments: [treatment as never],
    target: "첫 방문, 1인 1회",
    startDate,
    endDate,
    booking: "naver" as const,
    intro: "",
    notice,
    ownerNote,
  });
  const T = (name: string, regularPrice: string, eventPrice: string, duration: string, steps: string, recommend: string) => ({ name, regularPrice, eventPrice, duration, steps, recommend });
  const CASES: Record<string, { store: ReturnType<typeof S>; event: ReturnType<typeof E> }> = {
    "aesthetic-1": { store: S("광안동", "부산 수영구 광안로 1", ["1인 프라이빗 룸", "주차 가능"]), event: E(T("수분 진정 관리", "80,000", "52,000", "60", "각질 정리\n수분 앰플\n진정 팩", "화장이 자주 들뜨는 분"), "2026-12-01", "2026-12-31", "당일 취소 시 다음 예약이 어려워요") },
    "aesthetic-2": {
      store: S("범어동", "대구 수성구 범어로 1", ["여성 전용", "1인실"]),
      event: E(T("고보습 관리", "70,000", "45,000", "50", "클렌징\n고보습 앰플 2회\n모델링팩", "겨울마다 각질이 일어나는 분"), "2026-12-07", "2026-12-27", "예약 시간 10분 이상 늦으시면 관리 시간이 줄어요", "얼굴이 푸석하다는 상담이 늘었어요"),
    },
    "aesthetic-3": { store: S("우동", "부산 해운대구 우동 1", ["1인 프라이빗 룸", "주차 가능"]), event: E(T("수기 윤곽 관리", "100,000", "69,000", "60", "목·어깨 풀기\n턱선\n광대, 기계 없이 손으로만", "연말 모임·사진 일정이 있는 분"), "2026-12-01", "2026-12-20", "당일 취소 시 다음 예약이 어려워요") },
    "aesthetic-4": { store: S("잠실동", "서울 송파구 잠실로 1", ["1인실", "샤워 시설"]), event: E(T("두피 스케일링 헤드스파", "90,000", "59,000", "70", "스팀으로 두피 데우기\n스케일링\n목·어깨 이어서", "오래 앉아서 일하는 분"), "2026-12-01", "2027-01-10", "시술 당일 헤어 스타일링 제품은 피해 주세요") },
    "aesthetic-5": { store: S("치평동", "광주 서구 치평로 1", []), event: E(T("트러블 진정 관리", "60,000", "39,000", "50", "클렌징\n진정 앰플\n쿨링 팩", ""), "2026-12-01", "2026-12-31", "당일 취소 시 다음 예약이 어려워요") },
  };
  // 본문 하나만 검사하는 피드 채널 (captionB 칸과 다른 채널은 뺌)
  const feedOnly = channelsFor("KR")
    .filter((c) => c.id === "ig_feed")
    .map((c) => ({ ...c, fields: c.fields.filter((f) => f.key !== "captionB") }));

  for (const ex of FEED_EXAMPLES.KR.beauty) {
    it(`${ex.id} (${ex.type}형)`, () => {
      const c = CASES[ex.id];
      const r = validateEventForm(c, FIXTURE_TODAY);
      if (!r.ok) throw new Error(JSON.stringify(r));
      const basis: CheckBasis = { country: "KR", industry: "beauty", facts: buildFacts(r.store, r.event), input: r.event, phoneDigits: r.store.phone };
      const [body, tagLine] = ex.body.split(/\n\n(?=#)/);
      const plan: PlanOutput = { ig_feed: { captionA: body, hashtags: tagLine.split(/\s+/), careSteps: r.event.treatments[0].steps } };
      expect(verifyPlan(plan, basis, feedOnly).filter((f) => f.code !== "example_copy")).toEqual([]);
    });
  }

  it("관리 순서를 말로 풀어도 본문에 들어간 것으로 본다, 빠지면 실패", () => {
    expect(stepMentioned("고보습 앰플 2회", "고보습 앰플을 두 번에 나눠 충분히 바르고")).toBe(true);
    expect(stepMentioned("스팀으로 두피 데우기", "따뜻한 스팀으로 두피를 먼저 데우고")).toBe(true);
    expect(stepMentioned("각질 정리", "먼저 묵은 각질을 부드럽게 정리하고")).toBe(true);
    expect(stepMentioned("꼼꼼한 클렌징", "꼼꼼하게 클렌징하고")).toBe(true);
    expect(stepMentioned("수분 앰플 흡수 관리", "클렌징하고 쿨링 팩으로 마무리해요")).toBe(false);
    expect(stepMentioned("모델링팩", "진정 팩으로 마무리해요")).toBe(false);
  });
});

describe("이미지 큰 문구 (③, 2026-11-13 사용자 선택 가)", () => {
  it("숫자·가게 이름이 들어가면 실패, 14자 넘으면 실패", () => {
    const p = plan0();
    p.ig_feed!.imageHeadline = "첫 방문 39,000원";
    expect(codes(p)).toContain("image_number:ig_feed.imageHeadline");
    p.ig_feed!.imageHeadline = "라온 에스테틱 수분";
    expect(codes(p)).toContain("image_store:ig_feed.imageHeadline");
    p.ig_feed!.imageHeadline = "건조한 겨울엔 꼭 수분 관리부터";
    expect(codes(p)).toContain("too_long:ig_feed.imageHeadline");
  });
});

describe("지시문 속 예시 문장이 업종 예시와 겹치지 않는다", () => {
  // e 버전에서 지시문이 사용자 예시 2의 문장을 그대로 예로 들어, 따라 쓰면 "예시 베끼기"로 떨어졌다 (2026-11-13)
  it("지시문 안 어떤 구간도 업종 예시 본문과 12자 이상 같지 않다", async () => {
    const { SYSTEM, CHANNEL_TEXT, MUST_TEXT } = await import("./prompts/ko");
    const prompt = [SYSTEM, ...Object.values(CHANNEL_TEXT), ...Object.values(MUST_TEXT)].join("\n");
    for (const ex of FEED_EXAMPLES.KR.beauty) {
      const run = longestCommon(prompt, ex.body);
      expect(Array.from(run.replace(/[\s\p{P}\p{S}]/gu, "")).length, `${ex.id}: ${run}`).toBeLessThan(12);
    }
  });
});
