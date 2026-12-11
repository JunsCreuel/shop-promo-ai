import { describe, expect, it } from "vitest";
import { hasPlaceholder, scrubSlides, type ScrubSlide } from "./cardScrub";

/**
 * P-006 (2026-11-25 서비스기획팀 재현, 헬스 카드뉴스 6장 "포토 엽서"): 사장님 글에 혜택·대상·기간이 없으니
 * 글 AI 가 "혜택 내용 입력 필요" · "대상 확인 필요 / 기간 확인 필요" · "구체적인 혜택 내용은 사장님이 확정해 안내해 주세요." 를 카드에 써서 그대로 그려졌다 → 게시 불가.
 * 손님이 보는 카드(title·body·points)에는 빈칸 표시·사장님께 하는 말을 남기지 않는다 (사장님께 할 말은 notes 로).
 */
const slide = (s: Partial<ScrubSlide>): ScrubSlide => ({
  kind: "content",
  tag: "",
  title: "제목",
  body: "",
  points: [],
  checklist: false,
  subject: "",
  ...s,
});

describe("빈칸 표시·사장님께 하는 말 알아보기", () => {
  it.each([
    "혜택 내용 입력 필요",
    "대상 확인 필요",
    "기간 확인 필요",
    "구체적인 혜택 내용은 사장님이 확정해 안내해 주세요.",
    "가격 미정",
    "기간: ○○월 ○○일",
    "OO 할인",
    "[혜택 내용]",
    "추후 공지",
  ])("%s", (t) => {
    expect(hasPlaceholder(t)).toBe(true);
  });
  it.each([
    "사장님이 직접 고른 원두",
    "3개월 회원권 159,000원",
    "확인해 보세요, 이런 분께 추천해요",
    "예약은 전화로 확인해 드려요",
    "PT 1회 무료",
  ])("손님에게 하는 말은 그대로: %s", (t) => {
    expect(hasPlaceholder(t)).toBe(false);
  });
});

describe("카드에서 빈칸 표시 지우기", () => {
  it("항목·문장 단위로 지우고 나머지는 그대로", () => {
    const out = scrubSlides([
      slide({ kind: "cover", title: "이번 시즌,\n운동 시작할까요?" }),
      slide({
        tag: "이벤트 혜택",
        title: "시즌 등록 혜택",
        body: "새 시즌을 맞아 준비했어요. 구체적인 혜택 내용은 사장님이 확정해 안내해 주세요.",
        points: ["혜택 내용 입력 필요", "PT 1회 무료"],
      }),
      slide({
        tag: "대상·기간",
        title: "누가, 언제?",
        points: ["대상 확인 필요", "기간 확인 필요"],
      }),
      slide({ kind: "cta", title: "우리 센터에서\n시즌을 시작해요" }),
    ]);
    expect(out[1].body).toBe("새 시즌을 맞아 준비했어요.");
    expect(out[1].points).toEqual(["PT 1회 무료"]);
    // 항목이 다 빠진 장은 통째로 뺀다 (제목만 남은 "누가, 언제?" 는 내용이 없음)
    expect(out.map((s) => s.title)).toEqual([
      "이번 시즌,\n운동 시작할까요?",
      "시즌 등록 혜택",
      "우리 센터에서\n시즌을 시작해요",
    ]);
  });

  it("제목에 빈칸 표시가 있으면 그 장을 뺀다, 표지·마지막 장은 남기고 글만 지운다", () => {
    const out = scrubSlides([
      slide({ kind: "cover", title: "○○ 이벤트", body: "기간 확인 필요" }),
      slide({ title: "혜택 입력 필요", body: "좋아요" }),
      slide({ title: "이렇게 진행돼요", points: ["방문", "상담"] }),
      slide({ kind: "cta", title: "예약하세요", body: "연락처 입력 필요" }),
    ]);
    expect(out).toHaveLength(3);
    expect(out[0].kind).toBe("cover");
    expect(out[0].title).toBe("이벤트");
    expect(out[0].body).toBe("");
    expect(out[2].kind).toBe("cta");
    expect(out[2].body).toBe("");
  });

  it("실제 세트 그대로: 절반 넘게 빈칸 표시였던 장은 뺀다 (혜택 장·대상·기간 장)", () => {
    // 내 디자인 "카드뉴스 6장"(2026-11-24 헬스) 의 글 그대로
    const out = scrubSlides([
      slide({
        kind: "cover",
        title: "이번 시즌,\n운동 시작할까요?",
        body: "시즌 이벤트 소식을 전해요",
      }),
      slide({
        title: "시즌 한정\n혜택을 준비했어요",
        body: "구체적인 혜택 내용은 사장님이 확정해 안내해 주세요.",
        points: ["혜택 내용 입력 필요", "수업 종류별 안내"],
      }),
      slide({
        title: "누가, 언제까지\n참여할 수 있나요?",
        body: "대상과 기간은 확정된 내용으로 안내할게요.",
        points: ["대상 | 확인 필요", "기간 | 확인 필요"],
      }),
      slide({
        title: "참여는\n이렇게 간단해요",
        body: "순서대로 따라 오시면 돼요.",
        points: ["1단계 문의·예약하기", "2단계 상담 받기", "3단계 수업 시작하기"],
      }),
      slide({
        title: "이런 분께\n추천해요",
        body: "운동이 처음이어도 부담 없이 시작할 수 있어요.",
        points: ["운동을 시작하고 싶은 분"],
      }),
      slide({
        kind: "cta",
        title: "우리 센터에서\n시즌을 시작해요",
        body: "지금 문의하고 이벤트 혜택 확인해 보세요.",
      }),
    ]);
    expect(out.map((s) => s.title.split("\n")[0])).toEqual([
      "이번 시즌,",
      "참여는",
      "이런 분께",
      "우리 센터에서",
    ]);
    expect(out[3].body).toBe("지금 문의하고 이벤트 혜택 확인해 보세요.");
  });

  it("손님 안내로 쓰인 '확정되면 문자로 알려 드려요'는 그대로, '확정된 내용으로 안내할게요'·'확정되는 대로 안내'는 빈칸 표시", () => {
    expect(hasPlaceholder("예약이 확정되면 문자로 알려 드려요")).toBe(false);
    expect(hasPlaceholder("대상과 기간은 확정된 내용으로 안내할게요.")).toBe(true);
    expect(hasPlaceholder("일정은 확정되는 대로 안내드릴게요")).toBe(true);
  });

  it("빈칸 표시가 없으면 그대로 (같은 내용)", () => {
    const s = [
      slide({ kind: "cover" }),
      slide({ title: "꿀팁", body: "물은 하루 2L.", points: ["아침 한 잔"] }),
      slide({ kind: "cta" }),
    ];
    expect(scrubSlides(s)).toEqual(s);
  });
});
