import { describe, expect, it } from "vitest";
import { DRAFT_PALETTES, draftTexts, layoutDraft } from "@/components/admin/fullDraft";
import { EMPTY_SHOP } from "./options";
import { ownCopy, EMPTY_OWN } from "./brief";
import { existsSync } from "node:fs";
import {
  addsNothing,
  photoFirstLooks,
  CUSTOMER_LOOKS,
  DEFAULT_LOOKS,
  FULL_SIZE_ASPECT,
  FULL_SIZE_IDS,
  EXTRA_LOOKS,
  INDUSTRY_AVOID,
  INDUSTRY_LOOKS,
  INDUSTRY_LOOK_REFS,
  INDUSTRY_PREFER,
  LOOK_FAMILY,
  LOOK_INFO,
  gridItems,
  gridTexts,
  lookChoices,
  lookTexts,
  draftFrom,
  isCustomerLook,
  isFullSize,
  lookImage,
  briefLooks,
  ownerLines,
  pickTitle,
  SITUATION_REFS,
  slotLooks,
} from "./fullEngine";
import { TECH_LOOKS } from "@/components/admin/fullDraft";
import { DRAFT_SIZES } from "@/components/admin/fullDraft";
import { sizeById } from "@/components/banner-editor/templates";
import { FULL_ASPECTS } from "@/lib/auto/fullRender";

/** 새 엔진 손님 화면 연결 (2026-11-19) */
describe("기법 채우기", () => {
  it("안 고르면 짜임이 서로 다른 넷 1장씩, 무료 체험(2장)은 매거진 커버(누끼) + 풀 사진(사진이 배경) — 2026-11-20 테스터 의견", () => {
    expect(slotLooks([], 4)).toEqual([...DEFAULT_LOOKS]);
    expect(slotLooks([], 4)).toEqual(["studio", "retro", "arch", "sticker"]);
    expect(slotLooks([], 2)).toEqual(["studio", "bleed"]);
  });
  it("고르는 칸 = 매거진 커버 + 레트로 + 기법 5가지 + 풀 사진·컬러 블록·미니멀 (2026-11-20 기법 8가지 중 스플릿·벤토·영수증은 사용자가 뺌, 레트로는 디자이너 추천)", () => {
    expect(CUSTOMER_LOOKS).toHaveLength(10);
    expect((CUSTOMER_LOOKS as readonly string[]).includes("retro")).toBe(true);
    const dropped = ["halves", "bento", "receipt"];
    for (const t of TECH_LOOKS)
      expect((CUSTOMER_LOOKS as readonly string[]).includes(t), t).toBe(!dropped.includes(t));
    for (const l of CUSTOMER_LOOKS) expect(LOOK_INFO[l].name, l).toBeTruthy();
    expect(new Set(CUSTOMER_LOOKS.map((l) => LOOK_INFO[l].name)).size).toBe(10);
    // 뺀 셋도 예전에 만든 것 다시 열기·다시 그리기는 된다
    for (const d of dropped) expect(isCustomerLook(d), d).toBe(true);
  });
  it("예전 디자인(감성 사진·콜라주·사진 콜라주)은 고르는 칸에는 없지만 다시 열기·다른 디자인 받기용으로 알아본다", () => {
    for (const old of ["free", "now", "real"]) {
      expect((CUSTOMER_LOOKS as readonly string[]).includes(old)).toBe(false);
      expect(isCustomerLook(old)).toBe(true);
      expect(LOOK_INFO[old as "free"].name).toBeTruthy();
    }
    expect(isCustomerLook("plain")).toBe(false);
  });
  // 2026-11-22 사용자 결정 13 ① 4칸 규칙: 같은 디자인으로 칸을 채우지 않는다 (예전: 돌아가며 되풀이)
  it("고른 게 장수보다 적으면 되풀이하지 않고 다른 디자인으로 채운다", () => {
    expect(slotLooks(["studio"], 4)).toEqual(["studio", "retro", "arch", "sticker"]);
    expect(slotLooks(["now", "real"], 4)).toEqual(["now", "real", "studio", "retro"]);
    for (const n of [2, 4]) expect(new Set(slotLooks(["sticker"], n)).size).toBe(n);
  });
  it("고를 수 있는 디자인이 칸보다 적을 때만 되풀이", () => {
    expect(
      slotLooks([], 3, { looks: ["minimal", "minimal", "minimal", "minimal"] }, ["minimal"]),
    ).toEqual(["minimal", "minimal", "minimal"]);
  });
  it("새 엔진 상품은 포스터 A2 · SNS 피드만", () => {
    expect(isFullSize("a2")).toBe(true);
    expect(isFullSize("sns")).toBe(true);
    expect(isFullSize("web")).toBe(true);
    expect(isFullSize("story")).toBe(true);
    expect(isFullSize("xbanner")).toBe(false);
  });
});

describe("밑그림 글", () => {
  const shop = {
    ...EMPTY_SHOP,
    name: "오후 세시 카페",
    benefit: "첫 방문 20% 할인",
    menus: [{ name: "생딸기 라떼", price: "6500" }],
  };
  it("자동 생성: 머리글은 한국어 tag (영문 label 은 글자 검사가 못 읽어 쓰지 않음), 가격은 첫 메뉴 가격, 적은 혜택이 특징 줄 맨 앞", () => {
    const d = draftFrom(
      shop,
      {
        label: "WINTER MENU",
        tag: "겨울 시즌 메뉴",
        titles: ["생딸기\\n라떼"],
        subs: [],
        points: ["논산 딸기 사용", "12월 한정 판매", "셋째"],
      },
      "생딸기\\n라떼",
    );
    expect(d).toEqual({
      shop: "오후 세시 카페",
      label: "겨울 시즌 메뉴",
      headline: "생딸기\n라떼",
      points: "첫 방문 20% 할인\n논산 딸기 사용\n12월 한정 판매",
      price: "6,500원",
      was: "",
    });
  });
  // 2026-11-24 피부·헬스 시험: 메뉴 셋 + 혜택 + 기간이면 기간이 잘려 날짜가 포스터에서 빠짐
  it("메뉴가 많아도 혜택·기간은 특징 줄에 남고, 메뉴 줄이 남은 자리만 (격자·정보 패널은 메뉴를 따로 받음)", () => {
    const many = {
      ...shop,
      period: "12월 1일 ~ 12월 31일",
      menus: [
        { name: "수분 진정 관리", price: "59000" },
        { name: "각질 정돈 케어", price: "45000" },
        { name: "탄력 리프팅 관리", price: "89000" },
      ],
    };
    const d = draftFrom(
      many,
      { label: "", tag: "첫 방문 혜택", titles: ["첫 방문이면"], subs: [], points: [] },
      "첫 방문이면",
    );
    expect(d.points.split("\n")).toEqual([
      "수분 진정 관리 59,000원",
      "각질 정돈 케어 45,000원",
      "첫 방문 20% 할인",
      "12월 1일 ~ 12월 31일",
    ]);
    const t = gridTexts(d, gridItems(many));
    for (const w of ["탄력 리프팅 관리", "89,000원", "12월 1일 ~ 12월 31일", "첫 방문 20% 할인"])
      expect(t).toContain(w);
  });
  // 2026-11-24 헤어·헬스 시험: 큰 제목이 혜택 줄을 그대로 품어 같은 글이 두 번
  it("큰 제목에 이미 들어간 사장님 줄은 특징 줄에 다시 넣지 않는다", () => {
    const hair = {
      ...shop,
      benefit: "펌·염색 20% 할인",
      period: "12월 한 달",
      menus: [
        { name: "레이어드 C컬 펌", price: "89000" },
        { name: "뿌리 염색", price: "55000" },
      ],
    };
    const d = draftFrom(
      hair,
      { label: "", tag: "겨울 시즌 이벤트", titles: [], subs: [], points: [] },
      "펌·염색\\n20% 할인",
    );
    expect(d.points.split("\n")).toEqual([
      "레이어드 C컬 펌 89,000원",
      "뿌리 염색 55,000원",
      "12월 한 달",
    ]);
    const gym = { ...shop, benefit: "등록하면 PT 1회 무료", menus: [] };
    expect(
      draftFrom(
        gym,
        { label: "", tag: "새해 회원권 안내", titles: [], subs: [], points: [] },
        "회원권 등록하면\\nPT 1회 무료",
      ).points,
    ).not.toContain("등록하면 PT 1회 무료");
  });
  // P-022 (2026-11-29 대표 운영 디자인 "즈유"): 큰 제목 "오픈이벤트 오뎅탕 맛보기 / 2,000원" + 혜택 줄 "오픈이벤트 맛보기 오뎅탕 2000원" →
  // 낱말 순서·쉼표만 달라 위 규칙을 빠져나가 2,000원이 두 번 그려짐 (넣을 글에 두 번이라 글자 검사도 통과)
  it("낱말·금액이 모두 큰 제목에 있는 줄은 순서·쉼표가 달라도 특징 줄에 다시 넣지 않는다", () => {
    const oden = {
      ...shop,
      name: "즈유",
      benefit: "오픈이벤트 맛보기 오뎅탕 2000원",
      period: "2주동안",
      menus: [
        { name: "쯔유", price: "15000" },
        { name: "오뎅탕", price: "8900" },
      ],
    };
    const d = draftFrom(
      oden,
      { label: "", tag: "동네 신장개업 · 맛보기", titles: [], subs: [], points: [] },
      "오픈이벤트 오뎅탕 맛보기\\n2,000원",
    );
    expect(d.points.split("\n")).toEqual(["쯔유 15,000원", "오뎅탕 8,900원", "2주동안"]);
    // 큰 제목에 없는 낱말이 하나라도 있으면 그대로 (사장님 정보)
    const more = draftFrom(
      { ...oden, benefit: "오픈이벤트 맛보기 오뎅탕 2000원 선착순" },
      { label: "", tag: "", titles: [], subs: [], points: [] },
      "오픈이벤트 오뎅탕 맛보기\\n2,000원",
    );
    expect(more.points).toContain("오픈이벤트 맛보기 오뎅탕 2000원 선착순");
  });
  // P-023 1단계 뒤 사장님 글이 한 줄 제목으로 들어옴 → "쯔유 오뎅탕 2,000원 새로" 로 잘려 "나왔어요"가 빠졌음 (2026-11-29 팀장 "다른 게 실행되는 것")
  it("18자 넘는 한 줄 제목은 낱말 사이에서 두 줄로, 두 줄로도 안 들어가면 그때만 둘째 줄을 낱말 끝에서 자른다", () => {
    const copy = { label: "", tag: "", titles: [], subs: [], points: [] };
    const oden = {
      ...shop,
      name: "즈유",
      benefit: "",
      menus: [{ name: "쯔유 오뎅탕", price: "2000" }],
    };
    expect(draftFrom(oden, copy, "겨울 한정 쯔유 오뎅탕 2,000원 모밀 세트").headline).toBe(
      "겨울 한정 쯔유 오뎅탕\n2,000원 모밀 세트",
    );
    // P-026: 문장 끝맺음은 이름꼴로 바뀐 뒤 나눔 ("…새로 나왔어요" → "신메뉴 …", 18자라 한 줄)
    expect(draftFrom(oden, copy, "쯔유 오뎅탕 2,000원 새로 나왔어요").headline).toBe(
      "신메뉴 쯔유 오뎅탕 2,000원",
    );
    expect(draftFrom(oden, copy, "쯔유 오뎅탕 2,000원").headline).toBe("쯔유 오뎅탕 2,000원");
    const tooLong = draftFrom(
      oden,
      copy,
      "동네 신장개업 기념 쯔유 오뎅탕 맛보기 2,000원 이번 주 금요일까지만 드려요",
    ).headline.split("\n");
    expect(tooLong).toHaveLength(2);
    for (const l of tooLong) expect(l.length).toBeLessThanOrEqual(18);
    expect(tooLong.join(" ")).toMatch(/^동네 신장개업 기념 쯔유 오뎅탕 맛보기 2,000원/);
  });

  // P-026 (2026-11-29 대표 "포스터에는 문장을 넣지 마"): 사장님이 적은 제목 · 혜택 · 기간 · 상황 칸 · 직접 쓴 머리글·부제의 끝맺음을 이름꼴로
  it("사장님 문장이 그대로 포스터 글이 될 때 끝맺음은 이름꼴로 — 넣을 글 · 사장님 줄(once) 모두", () => {
    const own = {
      label: "맛보기 행사해요",
      tag: "",
      titles: [],
      subs: ["회식 20명까지 예약 받아요"],
      points: [],
      own: true,
    };
    const s = {
      ...shop,
      name: "즈유",
      benefit: "포장하면 2,000원 할인해 드려요",
      period: "12월 31일까지예요",
      menus: [],
    };
    const d = draftFrom(s, own, "12월 1일 오픈해요");
    expect(d.headline).toBe("12월 1일 오픈");
    expect(d.label).toBe("맛보기 행사");
    expect(d.points.split("\n")).toEqual(
      expect.arrayContaining(["회식 20명까지 예약 가능", "12월 31일까지"]),
    );
    expect(`${d.headline}\n${d.points}\n${d.price}`).not.toMatch(/(요|니다)(\n|$)/);
    expect(ownerLines(d, s)).toEqual(expect.arrayContaining(["12월 31일까지"]));
  });

  // P-023 1단계 (2026-11-29): "무엇을 알릴까요?"의 메뉴·가격이 메뉴 칸으로 옮겨짐 → 제목 "쯔유 오뎅탕 2,000원 새로 나왔어요" + 메뉴 "쯔유 오뎅탕 2000"
  it("제목과 메뉴 칸·혜택 줄에 같은 가격이 있어도 넣을 글에 그 금액은 한 번 (쉼표·'원'·낱말 순서 무시)", () => {
    const amount2000 = (d: {
      label: string;
      headline: string;
      points: string;
      price: string;
      was: string;
    }) =>
      ([d.label, d.headline, d.points, d.price, d.was].join("\n").match(/2,?000/g) ?? []).length;
    const copy = { label: "", tag: "", titles: [], subs: [], points: [] };
    const title = "쯔유 오뎅탕 2,000원\\n새로 나왔어요";
    for (const menus of [
      [{ name: "쯔유 오뎅탕", price: "2000" }],
      [
        { name: "쯔유 오뎅탕", price: "2000" },
        { name: "모밀", price: "9500" },
      ],
    ]) {
      const d = draftFrom({ ...shop, name: "즈유", benefit: "", menus }, copy, title);
      expect(amount2000(d), JSON.stringify(d)).toBe(1);
    }
    // 혜택 줄을 순서 바꾸고 '원' 없이 적어도
    const d = draftFrom(
      { ...shop, name: "즈유", benefit: "2000 쯔유 오뎅탕", menus: [] },
      copy,
      title,
    );
    expect(amount2000(d), JSON.stringify(d)).toBe(1);
  });
  // 2026-11-25 실제 사이트 닭볶음탕: 큰 제목 둘째 줄 "2인 한 냄비 29,000원"이 12자에서 잘려 "2인 한 냄비 29,0" → 그림은 끝까지 그려 "빠진 글"로 탈락
  it("큰 제목·특징 줄을 낱말·숫자 중간에서 자르지 않는다", () => {
    const dak = {
      ...shop,
      name: "골목솥 닭볶음탕",
      benefit: "",
      menus: [{ name: "감자 닭볶음탕", price: "29000" }],
    };
    expect(
      draftFrom(
        dak,
        { label: "", tag: "신메뉴", titles: [], subs: [], points: [] },
        "감자 닭볶음탕\\n2인 한 냄비 29,000원",
      ).headline,
    ).toBe("감자 닭볶음탕\n2인 한 냄비 29,000원");
    const long = draftFrom(
      dak,
      {
        label: "",
        tag: "",
        titles: [],
        subs: [],
        points: ["저녁 5시부터 하루 15냄비 한정 판매해요"],
      },
      "주말에만 굽는 바스크 치즈케이크 한정 판매 시작",
    );
    // 2026-11-29 팀장 결정: 18자 넘는 한 줄은 낱말 사이에서 두 줄로 (예전엔 첫 18자만 남기고 "한정 판매 시작"이 말없이 빠짐)
    expect(long.headline).toBe("주말에만 굽는 바스크 치즈케이크\n한정 판매 시작");
    expect(long.points).toContain("저녁 5시부터 하루 15냄비 한정");
  });
  // 2026-11-25 실제 사이트 3단계 확인 화면 (헬스 "새해 회원권 할인, 등록하면 PT 1회 무료"): 특징에 거의 같은 줄 두 개 · 업종 이름 줄 · 큰 제목과 가격 칸에 같은 가격
  it("거의 같은 특징 줄·업종 이름 줄은 빼고, 큰 제목에 있는 가격은 가격 칸에 또 넣지 않는다", () => {
    const gym = {
      ...EMPTY_SHOP,
      name: "단단 피트니스",
      benefit: "등록하면 PT 1회 무료",
      menus: [{ name: "3개월 회원권", price: "159000" }],
    };
    const d = draftFrom(
      gym,
      {
        label: "",
        tag: "새해 회원권 안내",
        titles: [],
        subs: [],
        points: ["등록 시 PT 1회 무료", "헬스·필라테스·요가", "락커·운동복 무료"],
      },
      "3개월 회원권\\n159,000원",
    );
    expect(d.points.split("\n")).toEqual(["등록하면 PT 1회 무료", "락커·운동복 무료"]);
    expect(d.price).toBe("");
    // 같은 날 실제 사이트 다시: "헬스·필라테스·요가 한곳에서" — 업종 칸 이름(여러 업종 묶음)을 이 가게가 다 하는 것처럼 씀 → 그 이름이 든 줄은 뺌
    const again = draftFrom(
      gym,
      {
        label: "",
        tag: "",
        titles: [],
        subs: [],
        points: ["헬스·필라테스·요가 한곳에서", "3개월 회원권 새해 할인"],
      },
      "3개월 회원권\\n159,000원",
    );
    expect(again.points.split("\n")).toEqual(["등록하면 PT 1회 무료", "3개월 회원권 새해 할인"]);
    // 같은 날 실제 사이트 세 번째: 큰 제목 "3개월 회원권 / 159,000원" 아래 특징 줄에 "3개월 회원권"이 또 → 큰 제목에 이미 든 AI 줄도 뺌
    const inTitle = draftFrom(
      gym,
      { label: "", tag: "", titles: [], subs: [], points: ["3개월 회원권", "락커·운동복 무료"] },
      "3개월 회원권\\n159,000원",
    );
    expect(inTitle.points.split("\n")).toEqual(["등록하면 PT 1회 무료", "락커·운동복 무료"]);
    // 숫자가 다르면 비슷해도 다른 줄
    const two = draftFrom(
      { ...gym, benefit: "등록하면 PT 1회 무료" },
      { label: "", tag: "", titles: [], subs: [], points: ["등록하면 PT 2회 무료"] },
      "회원권 할인",
    );
    expect(two.points.split("\n")).toContain("등록하면 PT 2회 무료");
    expect(two.price).toBe("159,000원");
  });
  // 2026-11-24 상업 레이아웃: 레퍼런스처럼 아래 띠에 전화·주소
  it("상업 레이아웃에만 전화·주소를 넣을 글에 더한다", () => {
    const d = draftFrom(
      shop,
      { label: "", tag: "겨울 시즌 메뉴", titles: [], subs: [], points: [] },
      "생딸기\\n라떼",
    );
    const contact = { phone: "02-000-0000", address: "연남동 2층" };
    expect(lookTexts("promohero", d, [], contact)).toEqual([
      ...draftTexts(d),
      "02-000-0000",
      "연남동 2층",
    ]);
    expect(lookTexts("minimal", d, [], contact)).toEqual(draftTexts(d));
    expect(lookTexts("promoband", d, [], { phone: "", address: "" })).toEqual(draftTexts(d));
  });
  it("직접 넣기: 적은 머리글 그대로, 메뉴 가격이 없으면 혜택", () => {
    const copy = ownCopy({ ...EMPTY_OWN, label: "이달의 이벤트", title: "첫 방문 혜택" });
    const d = draftFrom({ ...shop, menus: [] }, copy, copy.titles[0]);
    expect(d.label).toBe("이달의 이벤트");
    expect(d.price).toBe("첫 방문 20% 할인");
  });
  // 2026-11-25 사진 먼저 시험: 내가 쓴 문구의 부제 "2인 한 냄비 29,000원"이 포스터에서 빠짐 (새 엔진 밑그림이 부제를 받지 않았음 — 글자 검사도 모름)
  it("직접 넣기: 사장님이 쓴 부제가 들어갈 글에 그대로 (특징 줄 맨 앞)", () => {
    const copy = ownCopy({
      ...EMPTY_OWN,
      label: "저녁 5시부터",
      title: "감자 닭볶음탕",
      sub: "2인 한 냄비 29,000원",
      points: "하루 15냄비 한정",
    });
    const d = draftFrom(
      { ...shop, name: "골목솥 닭볶음탕", benefit: "", menus: [] },
      copy,
      copy.titles[0],
    );
    expect(d.points.split("\n").slice(0, 2)).toEqual(["2인 한 냄비 29,000원", "하루 15냄비 한정"]);
    expect(draftTexts(d)).toContain("2인 한 냄비 29,000원");
  });
  it("포스터 3:4 밑그림은 가격이 비어도 그릴 수 있고 글이 화면 안에 있다", () => {
    const d = draftFrom(
      { ...shop, menus: [], benefit: "" },
      ownCopy({ ...EMPTY_OWN, title: "가을 신메뉴" }),
      "가을 신메뉴",
    );
    const out = layoutDraft(
      d,
      "3:4",
      DRAFT_PALETTES.berry,
      (t, size) => t.length * size * 0.9,
      "right",
    );
    expect(out).toMatchObject({ width: 1080, height: 1440 });
    for (const op of out.ops) if (op.kind === "text") expect(op.y).toBeLessThanOrEqual(1440);
    expect(draftTexts(d)).not.toContain("");
  });
});

/**
 * 업종별 레퍼런스 (2026-11-20 테스터 의견 "업종을 고르면 디자인을 고를 때 그 업종에서 쓴 레퍼런스가 보여야 하고 싶은 생각이 든다"):
 * 고른 업종의 그 기법 레퍼런스가 있으면 그것, 없으면 기본 레퍼런스.
 */
describe("업종별 레퍼런스", () => {
  it('업종을 골랐으면 그 업종 그림, 없으면 짜임 그림(null) — 다른 업종 그림을 보여 주지 않는다 (2026-11-20 사용자 "네일을 고르면 매거진으로 정해지면 안 된다")', () => {
    expect(lookImage("studio", "nail")).toBe("/create/looks/nail/studio.webp");
    const missing = CUSTOMER_LOOKS.find((l) => !INDUSTRY_LOOK_REFS.clinic?.includes(l));
    if (missing) expect(lookImage(missing, "clinic")).toBeNull();
    // 매거진 커버 기본 그림(네일)을 카페에서 보여 주지 않는다
    if (!INDUSTRY_LOOK_REFS.cafe?.includes("studio"))
      expect(lookImage("studio", "cafe")).toBeNull();
  });
  it("업종을 안 골랐거나 기타면 기본 그림", () => {
    expect(lookImage("studio", "")).toBe(LOOK_INFO.studio.img);
    expect(lookImage("studio", "etc")).toBe(LOOK_INFO.studio.img);
    expect(lookImage("arch", "")).toBe(LOOK_INFO.arch.img);
  });

  it("기본 레퍼런스 그림이 적혀 있으면 실제 파일이 있다 (없으면 짜임 그림), 매거진 커버는 그림이 있다", () => {
    for (const look of CUSTOMER_LOOKS) {
      const img = LOOK_INFO[look].img;
      if (img) expect(existsSync(`public${img}`), look).toBe(true);
    }
    expect(LOOK_INFO.studio.img).toBeTruthy();
  });

  it("목록에 적힌 레퍼런스 그림은 모두 실제 파일이 있다", () => {
    for (const [industry, looks] of Object.entries(INDUSTRY_LOOK_REFS)) {
      for (const look of looks ?? [])
        expect(
          existsSync(`public/create/looks/${industry}/${look}.webp`),
          `${industry}/${look}`,
        ).toBe(true);
    }
  });
});

/** 손님이 상황 칸에 적은 값은 포스터에 반드시 (2026-11-20 사용자 "입력한 정보가 명확하게 포스터에 드러나야") */
describe("상황 칸 값은 밑그림 글로 (글자 검사가 확인)", () => {
  const shop = { ...EMPTY_SHOP, name: "모아 헤어", menus: [{ name: "커트", price: "20000" }] };
  const ai = {
    label: "",
    tag: "NEW",
    titles: ["새 얼굴"],
    subs: [],
    points: ["AI 특징 하나", "AI 특징 둘"],
  };
  it("머리글 = 상황 이름, 특징 = 적은 값이 먼저 (세 줄까지), 그 값이 그대로 글자 검사 목록에", () => {
    const d = draftFrom(shop, ai, "새 얼굴", {
      label: "새 디자이너 소개",
      points: ["김하늘", "경력 8년", "레이어드 컷"],
      values: ["김하늘", "경력 8년", "레이어드 컷"],
    });
    expect(d.label).toBe("새 디자이너 소개");
    expect(d.points).toBe("김하늘\n경력 8년\n레이어드 컷");
    expect(draftTexts(d)).toEqual(
      expect.arrayContaining(["새 디자이너 소개", "김하늘", "경력 8년", "레이어드 컷"]),
    );
  });
  it("적은 값이 적으면 AI 특징으로 채운다", () => {
    expect(
      draftFrom(shop, ai, "새 얼굴", {
        label: "휴무 안내",
        points: ["휴무 12월 24일"],
        values: ["12월 24일"],
      }).points,
    ).toBe("휴무 12월 24일\nAI 특징 하나\nAI 특징 둘");
  });
});

/** 사장님이 적은 혜택·기간은 포스터에 반드시 (2026-11-20 상황별 시험: 신메뉴 할인에 "3,000원 할인"·"11월 30일까지"가 빠짐) */
describe("혜택·기간은 밑그림 글로", () => {
  const shop = {
    ...EMPTY_SHOP,
    name: "바삭공장 치킨",
    menus: [{ name: "마늘간장 치킨", price: "17900" }],
    benefit: "출시 기념 3,000원 할인",
    period: "11월 30일까지",
  };
  const ai = {
    label: "",
    tag: "신메뉴 출시 기념",
    titles: ["마늘간장\n치킨 출시"],
    subs: [],
    points: ["국내산 닭 사용", "통마늘 소스"],
  };
  it("메뉴 가격이 가격 자리, 혜택·기간은 특징 줄 앞자리 (세 줄까지)", () => {
    const d = draftFrom(shop, ai, "마늘간장\n치킨 출시");
    expect(d.price).toBe("17,900원");
    expect(d.points).toBe("출시 기념 3,000원 할인\n11월 30일까지\n국내산 닭 사용");
    expect(draftTexts(d)).toEqual(
      expect.arrayContaining(["출시 기념 3,000원 할인", "11월 30일까지"]),
    );
  });
  it("메뉴 가격이 없으면 혜택이 가격 자리 (두 번 넣지 않음)", () => {
    // 15자 넘는 혜택은 잘리지 않게 가격 자리 대신 특징 줄로
    const long = draftFrom({ ...shop, menus: [] }, ai, "새 메뉴");
    expect(long.price).toBe("");
    expect(long.points.split("\n")[0]).toBe("출시 기념 3,000원 할인");
    const d = draftFrom({ ...shop, menus: [], benefit: "3,000원 할인" }, ai, "새 메뉴");
    expect(d.price).toBe("3,000원 할인");
    expect(d.points.split("\n")).not.toContain("3,000원 할인");
    expect(d.points.split("\n")[0]).toBe("11월 30일까지");
  });
  it("사장님이 적은 줄 목록 (같은 줄 되풀이 검사용)", () => {
    expect(ownerLines(draftFrom(shop, ai, "새 메뉴"), shop, null)).toEqual([
      "출시 기념 3,000원 할인",
      "11월 30일까지",
    ]);
  });
});

/** 병원 시험 뒤 고침: AI 특징 줄이 사장님 줄을 쪼개 되풀이 (docs/compare/54) · 되풀이 검사에 적은 값 그대로 */
describe("사장님 줄과 겹치는 AI 특징은 뺀다", () => {
  const shop = { ...EMPTY_SHOP, name: "한빛 내과의원" };
  const ai = {
    label: "",
    tag: "",
    titles: ["건강검진 안내"],
    subs: [],
    points: ["국가 건강검진", "위내시경", "12월 31일까지"],
  };
  it("사장님 줄에 이미 있는 AI 특징은 빼고, 남은 것만", () => {
    const d = draftFrom(shop, ai, "건강검진 안내", {
      label: "건강검진 안내",
      points: ["국가 건강검진 · 위내시경 · 대장내시경"],
      values: ["국가 건강검진 · 위내시경 · 대장내시경"],
    });
    expect(d.points).toBe("국가 건강검진 · 위내시경 · 대장내시경\n12월 31일까지");
  });
  it("되풀이 검사 목록 = 사장님 줄 + 적은 값 그대로", () => {
    const sit = {
      label: "휴진·진료 시간 변경",
      points: ["휴진 12월 24일(수) ~ 26일(금)"],
      values: ["12월 24일(수) ~ 26일(금)"],
    };
    const d = draftFrom(shop, ai, "연말 휴진", sit);
    expect(ownerLines(d, shop, sit)).toEqual([
      "휴진 12월 24일(수) ~ 26일(금)",
      "12월 24일(수) ~ 26일(금)",
    ]);
  });
});

/** 메뉴판 예시 시험(2026-11-20): 메뉴 셋을 적었는데 첫 메뉴 가격만 나옴 → 메뉴가 둘 넘으면 "이름 가격" 줄로 모두 */
describe("메뉴 여러 개는 특징 줄로", () => {
  const shop = {
    ...EMPTY_SHOP,
    name: "모퉁이 버거",
    menus: [
      { name: "클래식 버거", price: "6900" },
      { name: "더블 치즈버거", price: "8900" },
      { name: "감자튀김", price: "2500" },
    ],
  };
  it("가격 자리는 비우고, 메뉴마다 한 줄", () => {
    const d = draftFrom(shop, null, "메뉴판");
    expect(d.price).toBe("");
    expect(d.points).toBe("클래식 버거 6,900원\n더블 치즈버거 8,900원\n감자튀김 2,500원");
  });
  it("메뉴가 하나면 예전처럼 가격 자리", () => {
    expect(draftFrom({ ...shop, menus: shop.menus.slice(0, 1) }, null, "신메뉴").price).toBe(
      "6,900원",
    );
  });
});

describe("상황별 예시 그림 파일", () => {
  it("SITUATION_REFS 의 그림이 모두 있다", () => {
    for (const id of SITUATION_REFS)
      expect(existsSync(`public/create/situations/${id}.webp`), id).toBe(true);
  });
});

describe("새 엔진 크기 (2026-11-20 P-031 온라인 크기)", () => {
  it("크기마다 편집기 크기 목록에 있고, 그 크기·밑그림·그림 엔진 비율이 같다", () => {
    for (const id of FULL_SIZE_IDS) {
      const size = sizeById(id);
      expect(size, id).not.toBeNull();
      const aspect = FULL_SIZE_ASPECT[id];
      const [w, h] = aspect.split(":").map(Number);
      const draft = DRAFT_SIZES[aspect];
      expect(Math.abs(draft.width / draft.height - w / h), id).toBeLessThan(0.01);
      if (id !== "a2") expect(Math.abs(size!.width / size!.height - w / h), id).toBeLessThan(0.01); // 포스터 A2(종이 비율)는 3:4 로 그린다
      expect(FULL_ASPECTS as readonly string[], id).toContain(aspect);
    }
  });
});

// 2026-11-22 사용자 결정 12 ①: 결과물 제목은 상황 이름이 아니라 내용에서
describe("큰 제목 고르기", () => {
  it("상황 이름과 같은 후보는 건너뛴다 (띄어쓰기·줄바꿈 무시)", () => {
    expect(pickTitle(["첫 방문 할인", "처음 오신 날\n커트 5,000원 할인"], "첫 방문 할인")).toBe(
      "처음 오신 날\n커트 5,000원 할인",
    );
    expect(pickTitle(["첫방문\n할인", "오늘만 커트 반값"], "첫 방문 할인")).toBe(
      "오늘만 커트 반값",
    );
  });
  it("상황이 없거나 모두 같으면 첫 후보", () => {
    expect(pickTitle(["겨울 굴국밥 출시", "따끈한 한 그릇"])).toBe("겨울 굴국밥 출시");
    expect(pickTitle(["휴무 안내"], "휴무 안내")).toBe("휴무 안내");
    expect(pickTitle([], "휴무 안내")).toBe("");
  });
});

// 2026-11-22 사용자 결정 14 ③: 분위기 단어로 고르기
// 2026-11-25 실제 사이트 사진 먼저 두 번 다: 미니멀 + 고른 사진이면 글을 하나도 그리지 않아 탈락 (머리글·제목·특징·가게 이름 모두 빠짐)
describe("사진 먼저 디자인", () => {
  it("미니멀은 그 업종의 다른 디자인으로 바꾸고 나머지는 그대로", () => {
    expect(photoFirstLooks(["minimal", "bleed"], "food")).toEqual(["block", "bleed"]);
    expect(photoFirstLooks(["studio", "macro"], "cafe")).toEqual(["studio", "macro"]);
    expect(photoFirstLooks(["minimal", "block", "darktable", "callout"], "food")).not.toContain(
      "minimal",
    );
  });
});

describe("업종별 디자인 규칙 (2026-11-22 밤샘 리서치)", () => {
  it("피할 기법은 고르는 칸에서 빠지고, 새 기법은 그 업종에만", () => {
    for (const [ind, avoid] of Object.entries(INDUSTRY_AVOID)) {
      const choices = lookChoices(ind as keyof typeof INDUSTRY_AVOID, undefined);
      for (const l of avoid ?? []) expect(choices, `${ind} ${l}`).not.toContain(l);
    }
    expect(lookChoices("food", undefined)).toEqual(
      expect.arrayContaining(["darktable", "callout"]),
    );
    expect(lookChoices("cafe", undefined)).toContain("callout");
    expect(lookChoices("skin", undefined)).not.toContain("darktable");
    expect(lookChoices("etc", undefined)).not.toContain("callout");
  });
  // 2026-11-22 사용자 "레퍼런스를 하나하나 읽고 기법을 정리해서 포스터 디자인을 더 다양하게 · 업종마다 디자인 규칙이 정해져 있어야"
  it("업종마다 정해 둔 디자인: 레퍼런스 기법이 모두 어느 업종엔가 나오고, 업종마다 네 계열 중 셋 이상", () => {
    const used = new Set(Object.values(INDUSTRY_LOOKS).flat());
    for (const l of EXTRA_LOOKS) {
      expect(used.has(l), l).toBe(true);
      expect(LOOK_INFO[l].name, l).toBeTruthy();
    }
    for (const [ind, looks] of Object.entries(INDUSTRY_LOOKS)) {
      expect(new Set(looks).size, ind).toBe(looks?.length);
      expect(new Set((looks ?? []).map((l) => LOOK_FAMILY[l])).size, ind).toBeGreaterThanOrEqual(3);
      expect(looks?.length, ind).toBeGreaterThanOrEqual(10);
    }
    // 업종에 맞지 않는 새 기법은 그 업종에 안 나온다
    expect(lookChoices("food", undefined)).not.toContain("riso");
    expect(lookChoices("skin", undefined)).not.toContain("glyph");
    expect(lookChoices("hair", undefined)).not.toContain("darktable");
    expect(lookChoices("clinic", undefined)).not.toContain("artgrid");
  });
  it("알아서 4칸은 계열이 섞인다 (사진·글자·그래픽·정보 중 셋 이상)", () => {
    for (const [ind, prefer] of Object.entries(INDUSTRY_PREFER))
      expect(new Set((prefer ?? []).map((l) => LOOK_FAMILY[l])).size, ind).toBeGreaterThanOrEqual(
        3,
      );
  });
  it("업종 추천 디자인은 그 업종에서 고를 수 있는 것, 상황 없이 4칸이면 추천 순서", () => {
    for (const [ind, prefer] of Object.entries(INDUSTRY_PREFER)) {
      const id = ind as keyof typeof INDUSTRY_PREFER;
      for (const l of prefer ?? []) expect(lookChoices(id, undefined), `${ind} ${l}`).toContain(l);
      expect(briefLooks([], 4, id)).toEqual([...(prefer ?? [])]);
    }
  });
});

// 2026-11-22 이달의 아트 그리드 (리서치 2-2-6): 칸마다 이름·가격을 따로 넣어야 글자 검사가 맞게 본다
describe("격자 카탈로그", () => {
  const shop = {
    menus: [
      { name: "레드 체크", price: "55000" },
      { name: "누드 그라데이션", price: "45000" },
      { name: "진주 포인트", price: "55000" },
      { name: "가격 없음", price: "" },
    ],
  };
  it("이름과 가격을 둘 다 적은 메뉴만, 6칸까지", () => {
    expect(gridItems(shop)).toEqual([
      { name: "레드 체크", price: "55,000원" },
      { name: "누드 그라데이션", price: "45,000원" },
      { name: "진주 포인트", price: "55,000원" },
    ]);
    expect(
      gridItems({
        menus: Array.from({ length: 9 }, (_, i) => ({ name: `메뉴${i}`, price: "1000" })),
      }),
    ).toHaveLength(6);
  });
  it("넣을 글: '이름 가격' 줄 대신 이름·가격을 따로, 같은 가격은 한 번", () => {
    const d = {
      shop: "손끝 노트",
      label: "",
      headline: "이달의 아트",
      points: "레드 체크 55,000원\n누드 그라데이션 45,000원\n12월 31일까지",
      price: "",
      was: "",
    };
    const t = gridTexts(d, gridItems(shop));
    expect(t).not.toContain("레드 체크 55,000원");
    expect(t).toEqual(
      expect.arrayContaining([
        "이달의 아트",
        "12월 31일까지",
        "레드 체크",
        "누드 그라데이션",
        "진주 포인트",
        "55,000원",
        "45,000원",
        "손끝 노트",
      ]),
    );
    expect(t.filter((x) => x === "55,000원")).toHaveLength(1);
    expect(gridTexts(d, [])).toContain("레드 체크 55,000원");
  });
});

/** P-018 C12 (2026-11-28 팀장 점검, 기준집 3장 "뜻 중복"): 머리글 · 큰 제목 · 특징이 같은 뜻("신메뉴")을 세 번 */
describe("머리글·제목·특징이 같은 뜻을 되풀이하지 않는다", () => {
  const shop = {
    ...EMPTY_SHOP,
    name: "골목솥",
    menus: [{ name: "감자 닭볶음탕", price: "29000" }],
  };
  it("분석 머리글 '시즌 신메뉴' · 특징 '감자 닭볶음탕 신메뉴'는 제목 '새로 나왔어요'와 같은 뜻이라 빼고, 새 정보 줄은 남긴다", () => {
    const d = draftFrom(
      shop,
      {
        label: "",
        tag: "시즌 신메뉴",
        titles: ["감자 닭볶음탕\n새로 나왔어요"],
        subs: [],
        points: ["감자 닭볶음탕 신메뉴", "2인 기준 한 냄비"],
      },
      "감자 닭볶음탕\n새로 나왔어요",
    );
    expect(d.label).toBe("");
    expect(d.headline).toBe("감자 닭볶음탕\n새로 나왔어요");
    expect(d.points).toBe("2인 기준 한 냄비");
    expect(
      draftTexts(d)
        .join(" ")
        .match(/신메뉴|새로 나왔/g),
    ).toHaveLength(1);
  });
  it("상황 이름 머리글도 제목과 같은 뜻이면 빼고, 다른 정보가 있으면 남긴다", () => {
    const sit = (label: string) => ({ label, points: [], values: [] });
    expect(draftFrom(shop, null, "감자 닭볶음탕\n새로 나왔어요", sit("신메뉴 출시")).label).toBe(
      "",
    );
    expect(draftFrom(shop, null, "감자 닭볶음탕\n3,000원 할인", sit("신메뉴 할인")).label).toBe(
      "신메뉴 할인",
    );
  });
  it("기준집 예시: 둘째 줄이 첫 줄을 다시 읽으면 더하는 것 없음, 새 정보(수용 인원)가 있으면 남김", () => {
    expect(addsNothing("배달·포장 안내", ["배달·포장 주문 받아요"])).toBe(true);
    expect(addsNothing("단체·회식 예약", ["회식 20명까지 예약 받아요"])).toBe(false);
    expect(addsNothing("2인 기준 한 냄비", ["감자 닭볶음탕 새로 나왔어요"])).toBe(false);
    expect(addsNothing("12월 한정", ["생딸기 라떼"])).toBe(false);
    expect(addsNothing("", ["생딸기 라떼"])).toBe(false);
  });
  it("사장님이 직접 쓴 머리글은 제목과 같은 뜻이어도 그대로", () => {
    const own = ownCopy({ ...EMPTY_OWN, label: "신메뉴", title: "감자 닭볶음탕\n새로 나왔어요" });
    expect(draftFrom(shop, own, own.titles[0] ?? "").label).toBe("신메뉴");
  });
});

/** P-029 B (2026-12-01 운영 국밥 포스터 e22jv7jcpAGZ5NtyPxDE: 그림에 넘긴 글 "오픈 안내 · 순대국밥 · 8,000원 · 다음 주 월요일 오픈 · 오픈 기념 순대국밥 9,000원 → 8,000원 · 오픈 기념 할인 · 온기 국밥", 가격·정가 칸 빈 채) */
describe("정가 → 판매가 · 겹치는 줄 (P-029 B)", () => {
  const sit = { label: "오픈 안내", points: ["다음 주 월요일 오픈"], values: ["다음 주 월요일"] };
  const gukbap = {
    ...EMPTY_SHOP,
    name: "온기 국밥",
    benefit: "오픈 기념 순대국밥 9,000원 → 8,000원",
  };
  const copy = {
    label: "",
    tag: "오픈 안내",
    titles: ["순대국밥\n8,000원"],
    subs: [],
    points: ["오픈 기념 할인"],
  };

  it("'A원 → B원'은 정가 · 판매가로 나눠 가격 칸에 (줄 긋기 규칙이 붙게)", () => {
    const d = draftFrom(gukbap, copy, "순대국밥\n8,000원", sit);
    expect(d.price).toBe("8,000원");
    expect(d.was).toBe("9,000원");
    // 큰 제목의 가격 줄은 가격 칸으로 옮겨 두 번 나오지 않게
    expect(d.headline).toBe("순대국밥");
    expect(d.points).not.toMatch(/→|9,000원|8,000원/);
  });

  it("같은 앞 낱말('오픈 기념')이 겹치는 줄은 한 번만, 사장님 날짜 줄은 그대로", () => {
    const d = draftFrom(gukbap, copy, "순대국밥\n8,000원", sit);
    const lines = d.points.split("\n");
    expect(lines).toContain("다음 주 월요일 오픈");
    expect(lines).toContain("오픈 기념 순대국밥");
    expect(lines).not.toContain("오픈 기념 할인");
  });

  it("'A원에서 B원'도, 분석 특징 줄에 있어도 같게 · 메뉴 가격이 판매가면 정가만 더함", () => {
    const d = draftFrom(
      { ...EMPTY_SHOP, name: "온기 국밥", menus: [{ name: "순대국밥", price: "8000" }] },
      { ...copy, points: ["오픈 기념 9,000원에서 8,000원"] },
      "순대국밥 오픈",
      sit,
    );
    expect(d.price).toBe("8,000원");
    expect(d.was).toBe("9,000원");
    expect(d.points).not.toMatch(/9,000원|8,000원/);
  });

  it("정가가 판매가보다 작으면(오른 가격 · 다른 뜻) 나누지 않는다", () => {
    expect(
      draftFrom(
        { ...EMPTY_SHOP, name: "가게", benefit: "8,000원 → 9,000원 인상" },
        null,
        "순대국밥",
        null,
      ).was,
    ).toBe("");
  });
});

describe("넣을 글의 정가 → 판매가 (P-029 A 후속 3)", () => {
  it("정가가 손님 글에만 있어도 정가 칸에 (메뉴 가격 = 판매가)", () => {
    const shop = { ...EMPTY_SHOP, name: "온기 국밥", menus: [{ name: "순대국밥", price: "8000" }] };
    const d = draftFrom(
      shop,
      { label: "", tag: "", titles: ["순대국밥 가격 인하"], subs: [], points: [] },
      "순대국밥 가격 인하",
      null,
      ["순대국밥 9,000원에서 8,000원으로 내렸어요"],
    );
    expect(d.price).toBe("8,000원");
    expect(d.was).toBe("9,000원");
  });
});

describe("손님 글을 그대로 붙이지 않는다 (2026-12-07 대표 '내용을 읽고 포스터에 어울리는 문구로')", () => {
  const skin = {
    name: "예쁜 관리실",
    category: "skin",
    menus: [{ name: "두피관리", price: "65000" }],
    benefit: "",
    period: "",
    phone: "",
    address: "",
  } as unknown as Parameters<typeof draftFrom>[0];
  const ai = {
    label: "",
    tag: "연말 시즌 관리",
    titles: [],
    subs: [],
    points: ["연말 한정 50% 할인", "기존가 13만원"],
  };
  it("문장으로 쓴 줄은 PROMO 문구가 숫자를 다 담았으면 빼고, 빠지는 숫자가 있으면 남긴다", () => {
    const d = draftFrom(skin, ai, "두피관리\n65,000원", {
      label: "",
      points: ["두피관리 할인 안내. 기존가 13만원", "연말 할인 이벤트로 50% 할인해 65,000원"],
    } as never);
    expect(d.points).not.toContain("안내.");
    expect(d.points).not.toContain("할인해");
    expect(d.points).toContain("연말 한정 50% 할인");
    const kept = draftFrom(skin, { ...ai, points: [] }, "두피관리\n65,000원", {
      label: "",
      points: ["12월 31일까지 하는 연말 할인이에요"],
    } as never);
    expect(kept.points).toContain("12월 31일까지");
  });
});

describe("기간 '연말' 하나가 세 번 나오지 않게 (실서버 '연말 시즌 관리 · 연말 한정 · 연말 기간 진행')", () => {
  const skin = {
    name: "예쁜 관리실",
    category: "skin",
    menus: [{ name: "보습 관리", price: "59000" }],
    benefit: "",
    period: "연말",
    phone: "",
    address: "",
  } as unknown as Parameters<typeof draftFrom>[0];
  const ai = { label: "", tag: "", titles: [], subs: [], points: ["연말 기간 진행", "연말 한정"] };
  it("머리글에 연말이 있으면 기간 줄 · 채우기 줄을 빼고 '한정'을 붙이지 않는다", () => {
    const d = draftFrom(skin, ai, "보습 관리", { label: "연말 시즌 관리", points: [], values: [] });
    expect(d.label).toBe("연말 시즌 관리");
    expect(d.points).not.toContain("연말");
    expect(d.points).not.toContain("한정");
  });
  it("어디에도 없으면 '연말 기간' 한 줄만", () => {
    const d = draftFrom(skin, { ...ai, points: [] }, "보습 관리", {
      label: "시즌 관리",
      points: [],
      values: [],
    });
    expect(d.points).toContain("연말 기간");
    expect(d.points).not.toContain("한정");
  });
});
