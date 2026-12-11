import { describe, expect, it } from "vitest";
import {
  EMPTY_BRIEF,
  EMPTY_OWN,
  briefForm,
  briefSituationText,
  briefText,
  missingOf,
  ownCopy,
  type Brief,
} from "./brief";
import { buildContent } from "./copy";
import { DEFAULT_OPTIONS, EMPTY_SHOP } from "./options";

/** 문구 자동 생성 / 직접 넣기 (2026-11-19 사용자 "두 가지 조건을 줘서 선택의 폭을 넓게") */
const shop = { ...EMPTY_SHOP, name: "오후 세시 카페", phone: "02-123-4567" };
const own = (patch: Partial<Brief["own"]>): Brief => ({
  ...EMPTY_BRIEF,
  industry: "cafe",
  copyMode: "own",
  own: { ...EMPTY_OWN, ...patch },
});

describe("빠진 칸", () => {
  it("자동 생성은 알릴 내용이 꼭 있어야 한다", () => {
    expect(missingOf(shop, { ...EMPTY_BRIEF, industry: "cafe" })).toEqual(["알릴 내용"]);
  });
  it("직접 넣기는 큰 제목이 꼭 있어야 하고 알릴 내용은 선택", () => {
    expect(missingOf(shop, own({}))).toEqual(["큰 제목"]);
    expect(missingOf(shop, own({ title: "생딸기 라떼" }))).toEqual([]);
  });
  // 2026-11-24 가게 ↔ 개인 탭: 개인은 업종을 고르지 않는다
  it("개인 탭은 업종이 없어도 된다, 가게 탭은 업종이 꼭 있어야 한다", () => {
    const b = { ...EMPTY_BRIEF, content: "주말 원데이 클래스" };
    expect(missingOf(shop, b)).toContain("업종");
    expect(missingOf(shop, b, 0, true)).not.toContain("업종");
  });
});

describe("직접 넣기 문구", () => {
  it("제목은 두 줄, 특징은 네 줄까지, 빈 줄은 뺀다", () => {
    const c = ownCopy({
      label: " 겨울 시즌 ",
      title: "생딸기\n\n라떼\n셋째 줄",
      sub: "",
      points: "논산 딸기\n\n12월 한정\n셋\n넷\n다섯",
    });
    expect(c).toEqual({
      label: "겨울 시즌",
      titles: ["생딸기\n라떼"],
      subs: [],
      points: ["논산 딸기", "12월 한정", "셋", "넷"],
      own: true,
    });
  });
  it("분석 AI 에게 적은 문구를 그대로 쓰라고 알린다 (자동 생성이면 안 넣음)", () => {
    const b = own({ title: "생딸기\n라떼", sub: "달콤한 겨울", points: "논산 딸기" });
    expect(briefText(shop, b, "event", "a2")).toContain(
      "문구 (사장님이 직접 씀, 고치지 말고 이것만 그대로): 큰 제목 생딸기 / 라떼 · 부제 달콤한 겨울 · 특징 논산 딸기",
    );
    expect(briefText(shop, { ...b, copyMode: "auto" }, "event", "a2")).not.toContain("문구 (");
  });
  it("비운 머리글·부제는 규칙 문구로 채우지 않는다 (AI 가 찾은 가게 소개도 부제로 안 씀)", () => {
    const c = buildContent(
      { ...shop, intro: "AI 가 찾은 소개" },
      DEFAULT_OPTIONS,
      0,
      new Date(),
      ownCopy(own({ title: "생딸기 라떼" }).own),
    );
    expect(c.title).toBe("생딸기 라떼");
    expect(c.label).toBe("");
    expect(c.sub).toBeUndefined();
    expect(c.points).toBeUndefined();
  });
  it("자동 생성은 예전처럼 비면 규칙 문구로 채운다", () => {
    const c = buildContent(shop, DEFAULT_OPTIONS, 0, new Date(), {
      label: "",
      titles: ["AI 제목"],
      subs: [],
    });
    expect(c.label).toBe("SPECIAL EVENT");
    expect(c.sub).toBeTruthy();
  });
});

/** 상황별 홍보물 (2026-11-20) */
describe("상황", () => {
  const staff: Brief = {
    ...EMPTY_BRIEF,
    industry: "hair",
    content: "새 디자이너가 왔어요",
    situation: "hair-staff",
    extra: { name: "김하늘" },
  };
  it("사람 소개는 사진이 없으면 '사진'이 빠진 칸", () => {
    expect(missingOf(shop, staff)).toEqual(["사진"]);
    expect(missingOf(shop, staff, 1)).toEqual([]);
    expect(missingOf(shop, { ...staff, situation: "hair-sale" })).toEqual([]);
  });
  it("분석 AI 에게 고른 상황을 알린다 (없으면 안 넣음)", () => {
    expect(briefText(shop, staff, "open", "a2")).toContain("상황: 새 디자이너 소개");
    expect(briefText(shop, { ...staff, situation: "" }, "open", "a2")).not.toContain("상황:");
  });
});

describe("상황별 칸", () => {
  const staff: Brief = {
    ...EMPTY_BRIEF,
    industry: "hair",
    situation: "hair-staff",
    copyMode: "own",
    own: { ...EMPTY_OWN, title: "새 얼굴" },
    extra: { name: "김하늘", career: "경력 8년" },
  };
  const withMenu = { ...shop, menus: [{ name: "커트", price: "20000" }], benefit: "첫 방문 10%" };
  it("필수 칸이 있는 상황은 그 칸이 빠진 칸, 알릴 내용은 선택", () => {
    expect(missingOf(shop, { ...staff, extra: {} }, 1)).toEqual(["이름"]);
    expect(missingOf(shop, staff, 1)).toEqual([]);
  });
  it("분석 AI 에게 상황 칸을 보내고, 숨긴 메뉴·혜택은 보내지 않는다", () => {
    const t = briefText(withMenu, staff, "open", "a2");
    expect(t).toContain("이름: 김하늘");
    expect(t).toContain("경력·자격: 경력 8년");
    expect(t).not.toContain("커트");
    expect(t).not.toContain("첫 방문 10%");
    expect(briefText(withMenu, { ...staff, situation: "hair-sale" }, "event", "a2")).toContain(
      "시술·가격: 커트 20000원",
    );
  });
});

/** 맡기기면 세부 칸을 묻지 않는다 (2026-11-20 사용자 "맡기기하면 맡기는 거니까 세부 사항을 안 물어봐야" → 선택 "필수 한 칸만") */
describe("맡기기 · 상황 칸", () => {
  const staff: Brief = {
    ...EMPTY_BRIEF,
    industry: "hair",
    situation: "hair-staff",
    extra: { name: "김하늘", career: "경력 8년", best: "레이어드 컷" },
  };
  it("맡기기면 필수 칸만, 직접 쓰기면 전부", () => {
    expect(briefForm(staff).extras.map((x) => x.key)).toEqual(["name"]);
    expect(briefForm({ ...staff, copyMode: "own" }).extras.map((x) => x.key)).toEqual([
      "name",
      "career",
      "best",
    ]);
  });
  it("맡기기면 숨긴 칸 값은 포스터 글·분석 글에 넣지 않는다", () => {
    expect(briefSituationText(staff)?.points).toEqual(["김하늘"]);
    expect(briefText(shop, staff, "open", "a2")).not.toContain("경력 8년");
  });
});
