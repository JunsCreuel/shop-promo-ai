import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("./analyze", () => ({ AUTO_MODEL: "test", getClient: () => ({ messages: { create } }) }));
vi.mock("./costMeter", () => ({ meterClaude: () => undefined }));

import { strayLines, strayProblems } from "./strayLines";

/** 2026-11-24 헬스 체크·가격 줄 · 헬스 인스타: 숫자 없는 엉터리 줄 · 지어낸 주소가 글자 검사를 통과했음 */
const GYM = [
  "회원권 할인",
  "회원권 3개월",
  "159,000원",
  "회원권 6개월",
  "279,000원",
  "등록하면 PT 1회 무료",
  "1월 2일 ~ 1월 31일",
  "단단 피트니스",
  "02-000-0000",
];

describe("사장님이 적지 않은 줄 고르기", () => {
  it("엉터리 줄 · 지어낸 주소 · 구역 이름은 고르고, 사장님 글은 고르지 않는다", () => {
    const seen = [
      "회원권 할인",
      "✓ 부록하면 토링히",
      "회원권 3개월 159,000원",
      "회원권 6개월 279,000원",
      "이벤트 혜택",
      "단단 피트니스",
      "서울 강남구 테헤란로",
      "02-000-0000",
    ];
    expect(strayLines(GYM, seen)).toEqual([
      "✓ 부록하면 토링히",
      "이벤트 혜택",
      "서울 강남구 테헤란로",
    ]);
  });

  it("사장님이 직접 쓴 감성 문구는 고르지 않는다 (판단에 보내지 않음)", () => {
    const own = ["몸과 마음을 녹이는 한 그릇", "왕갈비탕", "10,000원", "온기 국밥"];
    expect(
      strayLines(own, [
        "몸과 마음을 녹이는",
        "한 그릇",
        "왕갈비탕",
        "10,000원",
        "깊고 진한 맛의 위로",
        "온기 국밥",
      ]),
    ).toEqual(["깊고 진한 맛의 위로"]);
  });

  it("두 줄로 꺾인 글 · 띄어쓰기가 다른 글 · 기호만 붙은 글 · 취소선 표시는 사장님 글", () => {
    const seen = [
      "✓ 등록하면 PT",
      "1회 무료",
      "1월 2일~1월 31일",
      "단단피트니스",
      "~279,000원",
      "☎ 02-000-0000",
    ];
    expect(strayLines(GYM, seen)).toEqual([]);
  });

  it("사장님 글에 낱말을 덧붙인 줄은 고른다", () => {
    expect(strayLines(GYM, ["등록하면 PT 1회 무료 이벤트 진행중"])).toEqual([
      "등록하면 PT 1회 무료 이벤트 진행중",
    ]);
  });

  it("못 읽은 글자(?)가 있는 줄 · 숫자만 남는 줄 · 같은 줄 두 번은 고르지 않는다", () => {
    expect(
      strayLines(GYM, ["??? ??", "회원권 1?개월", "3개월 159,000원", "이벤트 혜택", "이벤트 혜택"]),
    ).toEqual(["이벤트 혜택"]);
  });
});

describe("적지 않은 줄 판단", () => {
  beforeEach(() => create.mockReset());
  const reply = (bad: { line: number; kind: string }[]) => ({
    content: [{ type: "text", text: JSON.stringify({ bad }) }],
    stop_reason: "end_turn",
    usage: null,
  });

  it("고를 줄이 없으면 글 AI 를 부르지 않는다", async () => {
    expect(await strayProblems(GYM, [])).toEqual([]);
    expect(create).not.toHaveBeenCalled();
  });

  it("엉터리 줄 · 넣지 않은 정보를 문제로 돌려준다", async () => {
    create.mockResolvedValue(
      reply([
        { line: 1, kind: "garbled" },
        { line: 3, kind: "fact" },
      ]),
    );
    expect(
      await strayProblems(GYM, ["✓ 부록하면 토링히", "이벤트 혜택", "서울 강남구 테헤란로"]),
    ).toEqual(["엉터리 줄: ✓ 부록하면 토링히", "넣지 않은 정보: 서울 강남구 테헤란로"]);
  });

  it("구역 이름뿐이면 통과", async () => {
    create.mockResolvedValue(reply([]));
    expect(await strayProblems(GYM, ["이벤트 혜택"])).toEqual([]);
  });

  /** P-017 (2026-11-28 카피·디자인 기준집 3장 · 5장): 어느 가게에나 붙는 칭찬 줄 · 주문에 없는 원산지·품질 주장 */
  it("지어 넣은 칭찬 줄 · 지어낸 원산지·시설 주장을 문제로 돌려준다", async () => {
    create.mockResolvedValue(
      reply([
        { line: 1, kind: "filler" },
        { line: 2, kind: "fact" },
        { line: 3, kind: "fact" },
      ]),
    );
    expect(
      await strayProblems(GYM, [
        "오늘부터 달라지는 나",
        "국내산 장비만 사용",
        "최고급 운동 시설 완비",
        "이벤트 혜택",
      ]),
    ).toEqual([
      "지어 넣은 문구: 오늘부터 달라지는 나",
      "넣지 않은 정보: 국내산 장비만 사용",
      "넣지 않은 정보: 최고급 운동 시설 완비",
    ]);
  });

  it("판단 지시문이 칭찬·분위기 줄과 원산지·만드는 방식·시설 주장을 고르게 하고, 감성 문구를 봐주지 않는다", async () => {
    create.mockResolvedValue(reply([]));
    await strayProblems(GYM, ["이벤트 혜택"]);
    const prompt = create.mock.calls[0][0].messages[0].content as string;
    expect(prompt).toContain("- filler:");
    expect(prompt).toMatch(/원산지·재료·만드는 방식/);
    expect(prompt).toMatch(/시설·품질 주장/);
    expect(prompt).not.toContain("짧은 감성 문구");
    expect(
      create.mock.calls[0][0].output_config.format.schema.properties.bad.items.properties.kind.enum,
    ).toEqual(["garbled", "fact", "filler", "added"]);
  });

  /** P-031 ② (2026-12-01): 웹배너 B3 제목 "피부에 닿는 첫 비타민" 옆 빈칸에 지어 넣은 "세럼"이 세 종류 어디에도 안 들어 통과 */
  it("지어 넣은 낱말 · 상품 이름은 고를 줄에 들어가고, 판단이 added 면 문제로 돌려준다", async () => {
    const given = ["신제품 출시", "피부에 닿는 첫 비타민", "온유 뷰티"];
    expect(
      strayLines(given, ["온유 뷰티", "피부에", "닿는", "첫 비타민", "세럼", "신제품 출시"]),
    ).toEqual(["세럼"]);
    create.mockResolvedValue(reply([{ line: 1, kind: "added" }]));
    expect(await strayProblems(given, ["세럼"])).toEqual(["지어 넣은 낱말: 세럼"]);
    const prompt = create.mock.calls[0][0].messages[0].content as string;
    expect(prompt).toContain("- added:");
    expect(prompt).toMatch(/띄어쓰기만 다르게 쓴 것/);
  });

  it("모르는 종류는 버린다", async () => {
    create.mockResolvedValue(reply([{ line: 1, kind: "mood" }]));
    expect(await strayProblems(GYM, ["이벤트 혜택"])).toEqual([]);
  });

  it("판단하지 못하면 통과시키지 않는다 (글자 검사 없이 통과 금지)", async () => {
    create.mockRejectedValue(new Error("network"));
    expect(await strayProblems(GYM, ["이벤트 혜택"])).toEqual(["적지 않은 줄을 검사하지 못함"]);
    create.mockResolvedValue({
      content: [{ type: "text", text: "not json" }],
      stop_reason: "end_turn",
      usage: null,
    });
    expect(await strayProblems(GYM, ["이벤트 혜택"])).toEqual(["적지 않은 줄을 검사하지 못함"]);
  });
});
