import { describe, expect, it } from "vitest";
import { INDUSTRIES } from "./brief";
import { CUSTOMER_LOOKS, MEDICAL_LOOKS, briefLooks, lookChoices, slotLooks } from "./fullEngine";
import {
  CLOSED_INDUSTRIES,
  SITUATIONS,
  exampleDateClash,
  familyOf,
  formFor,
  isOpenIndustry,
  monthPicks,
  situationById,
  situationText,
  situationsFor,
} from "./situations";

/** 상황 목록 (docs/agents/situations.md, 2026-11-20 사용자 확정) */
describe("상황 목록", () => {
  // 에스테틱은 11개 (2026-12-08 "관리 할인" 더함 — 할인 글이 다른 홍보로 잡히지 않게)
  it('업종마다 상황 8~11개 (2026-11-20 사용자 "표대로 늘려", situations.md 5장)', () => {
    // 표에 있는 상황 수 (손님에게 닫은 상황 포함 — 병원은 2026-11-22 부터 4개만 열림, 아래 테스트)
    for (const { id } of INDUSTRIES) {
      const n = SITUATIONS.filter((s) => s.industry === id).length;
      expect(n, id).toBeGreaterThanOrEqual(8);
      expect(n, id).toBeLessThanOrEqual(11);
    }
  });

  it("원가: 안내문(휴무·시간표·가격표·진료 시간·오시는 길·셔틀·배달·배송)은 2장, 나머지는 4장", () => {
    const two = SITUATIONS.filter((s) => s.renders === 2).map((s) => s.id.split("-")[1]);
    expect(new Set(two)).toEqual(
      new Set([
        "holiday",
        "timetable",
        "price",
        "hours",
        "parking",
        "shuttle",
        "delivery",
        "shipping",
      ]),
    );
    for (const s of SITUATIONS) expect([2, 4], s.id).toContain(s.renders);
    // 2장 상황은 주인공이 안내 글
    for (const s of SITUATIONS.filter((x) => x.renders === 2)) expect(s.hero, s.id).toBe("info");
  });

  it("새 상황 칸: 이전 안내·배달·검진·접종·오시는 길·셔틀", () => {
    const keys = (id: string) =>
      formFor(situationById(id), situationById(id)!.industry)
        .extras.filter((x) => x.required)
        .map((x) => x.key);
    expect(keys("hair-move")).toEqual(["moveDate", "newAddress"]);
    expect(keys("food-delivery")).toEqual(["order"]);
    expect(keys("clinic-checkup")).toEqual(["checkup"]);
    expect(keys("clinic-vaccine")).toEqual(["vaccine", "period"]);
    expect(keys("clinic-parking")).toEqual(["way"]);
    expect(keys("academy-shuttle")).toEqual(["route"]);
  });

  it("id 가 겹치지 않고, 상황마다 서로 다른 지금 디자인 4가지", () => {
    const ids = SITUATIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SITUATIONS) {
      expect(s.looks, s.id).toHaveLength(4);
      expect(new Set(s.looks).size, s.id).toBe(4);
      for (const l of s.looks) expect(lookChoices(s.industry, s) as string[], s.id).toContain(l);
    }
  });

  it("사람 소개는 사진 필수", () => {
    const people = SITUATIONS.filter((s) => s.hero === "person");
    expect(people.length).toBeGreaterThan(0);
    for (const s of people) expect(s.photoRequired, s.id).toBe(true);
  });

  it("법에 걸릴 수 있는 상황은 없다 (약·주류·병원 할인)", () => {
    for (const s of SITUATIONS)
      expect(s.label, s.id).not.toMatch(/의약|나온 약|주류|맥주|소주|와인/);
    const clinic = situationsFor("clinic");
    for (const s of clinic) {
      expect(s.hero, s.id).not.toBe("number");
      expect(s.label, s.id).not.toMatch(/할인|이벤트|무료/);
    }
  });

  it("모르는 id 는 없음, 업종과 상황이 맞지 않아도 id 로 찾는다", () => {
    expect(situationById("nope")).toBeUndefined();
    const first = situationsFor("hair")[0];
    expect(situationById(first.id)).toBe(first);
  });
});

describe("디자인을 안 고르면 상황에 어울리는 디자인", () => {
  const perm = situationsFor("hair").find((s) => s.hero === "number")!;
  it("4장 = 상황 디자인 4가지, 무료 체험 2장 = 앞 둘", () => {
    expect(slotLooks([], 4, perm)).toEqual([...perm.looks]);
    expect(slotLooks([], 2, perm)).toEqual(perm.looks.slice(0, 2));
  });
  it("고른 디자인이 있으면 그것이 먼저", () => {
    expect(slotLooks(["minimal"], 2, perm)).toEqual([
      "minimal",
      perm.looks.find((l) => l !== "minimal"),
    ]);
  });
});

/** 상황에 맞는 칸만 (2026-11-20 C-2) */
describe("상황별 칸", () => {
  it("사람 소개 = 이름(필수)·경력·잘하는 것, 메뉴·혜택 칸 없음, 업종마다 '잘하는 것' 이름이 다름", () => {
    const f = formFor(situationById("hair-staff"), "hair");
    expect(f.menus).toBeNull();
    expect(f.offer).toBe(false);
    expect(f.extras.map((x) => x.key)).toEqual(["name", "career", "best"]);
    expect(f.extras[0].required).toBe(true);
    expect(f.extras[2].label).toBe("잘하는 시술");
    expect(formFor(situationById("clinic-staff"), "clinic").extras[2].label).toBe("전문 분야");
  });
  it("질환 안내 = 질환 이름(필수)·증상·진료 과목, 가격 칸 없음", () => {
    const f = formFor(situationById("clinic-condition"), "clinic");
    expect(f.extras.map((x) => x.key)).toEqual(["condition", "symptoms", "dept"]);
    expect(f.menus).toBeNull();
    expect(f.offer).toBe(false);
  });
  it("휴무 = 쉬는 날(필수)·다시 여는 날·사유", () => {
    expect(formFor(situationById("hair-holiday"), "hair").extras.map((x) => x.key)).toEqual([
      "off",
      "reopen",
      "reason",
    ]);
  });
  it("병원 상황은 모두 가격 칸이 없다", () => {
    for (const s of situationsFor("clinic")) expect(formFor(s, "clinic").menus, s.id).toBeNull();
  });
  it("상황이 없으면 예전 칸 그대로, 메뉴 칸 이름은 업종에 맞게", () => {
    expect(formFor(undefined, "")).toEqual({ menus: "메뉴·가격", offer: true, extras: [] });
    expect(formFor(undefined, "hair").menus).toBe("시술·가격");
    expect(formFor(situationById("hair-sale"), "hair")).toEqual({
      menus: "시술·가격",
      offer: true,
      extras: [],
    });
  });
  it("모든 상황의 칸 key 가 상황 안에서 겹치지 않는다", () => {
    for (const s of SITUATIONS) {
      const keys = formFor(s, s.industry).extras.map((x) => x.key);
      expect(new Set(keys).size, s.id).toBe(keys.length);
    }
  });
});

describe("상황 칸 → 포스터 글", () => {
  it("디자이너 소개: 이름·경력·잘하는 시술 그대로", () => {
    const sit = situationById("hair-staff")!;
    expect(
      situationText(sit, formFor(sit, "hair"), {
        name: "김하늘",
        career: "경력 8년",
        best: "레이어드 컷",
      }),
    ).toMatchObject({ label: "새 디자이너 소개", points: ["김하늘", "경력 8년", "레이어드 컷"] });
  });
  it("휴무: 날짜에 무슨 날인지 붙인다, 빈 칸은 뺀다", () => {
    const sit = situationById("hair-holiday")!;
    expect(
      situationText(sit, formFor(sit, "hair"), { off: "12월 24일(수)", reopen: "12월 27일(토)" })
        ?.points,
    ).toEqual(["휴무 12월 24일(수)", "12월 27일(토) 정상 영업"]);
  });
  it("질환 안내: 머리글 = 질환 이름 + 진료, 증상은 줄마다", () => {
    const sit = situationById("clinic-condition")!;
    expect(
      situationText(sit, formFor(sit, "clinic"), {
        condition: "역류성 식도염",
        symptoms: "속쓰림\n신물이 올라옴\n잦은 트림",
      }),
    ).toMatchObject({
      label: "역류성 식도염 진료",
      points: ["속쓰림", "신물이 올라옴", "잦은 트림"],
    });
  });
  it("상황이 없거나 칸이 없으면 null", () => {
    expect(situationText(undefined, formFor(undefined, ""), {})).toBeNull();
    const sale = situationById("hair-sale")!;
    expect(situationText(sale, formFor(sale, "hair"), {})).toBeNull();
  });
});

/** 업종군마다 디자인 기법 따로 (2026-11-20 P-029 사용자 "병원·약국은 아예 다른 분야라 무조건 동일하게 적용하면 안 된다") */
describe("업종군 · 의료 기법", () => {
  it("병원은 의료 업종군, 나머지는 일반", () => {
    expect(familyOf("clinic")).toBe("medical");
    for (const id of [
      "skin",
      "nail",
      "hair",
      "food",
      "cafe",
      "fitness",
      "academy",
      "store",
      "etc",
      "",
    ] as const)
      expect(familyOf(id), id).toBe("general");
  });
  it("병원 상황의 디자인은 의료 기법만, 일반 업종은 의료 기법을 안 쓴다", () => {
    for (const s of situationsFor("clinic"))
      for (const l of s.looks) expect(MEDICAL_LOOKS as readonly string[], s.id).toContain(l);
    for (const s of SITUATIONS.filter((x) => x.industry !== "clinic"))
      for (const l of s.looks) expect(MEDICAL_LOOKS as readonly string[], s.id).not.toContain(l);
  });
  it("의료진 프로필은 사람 소개에서만 고를 수 있다", () => {
    expect(lookChoices("clinic", situationById("clinic-staff"))).toContain("medprofile");
    expect(lookChoices("clinic", situationById("clinic-condition"))).not.toContain("medprofile");
    // 기타 업종 = 있던 디자인 10가지 + 업종 무관하게 쓰이는 레퍼런스 기법 셋 (2026-11-22)
    expect(lookChoices("etc", undefined)).toEqual([...CUSTOMER_LOOKS, "serif", "datebig"]);
  });
});

describe("업종군 · 장마다 디자인", () => {
  it("병원에서 상황을 안 고르면 의료 기본, 예전에 고른 일반 디자인은 무시", () => {
    expect(briefLooks([], 4, "clinic")).toEqual(["medface", "medchart", "medframe", "medmodel"]);
    expect(briefLooks(["studio", "retro"], 4, "clinic")).toEqual([
      "medface",
      "medchart",
      "medframe",
      "medmodel",
    ]);
    // 2026-11-25 매거진 커버(큰 배경 영문)는 카페에만 → 음식점은 골라도 빠지고 풀 사진부터, 카페는 그대로
    expect(briefLooks(["studio"], 2, "food")).toEqual(["bleed", "minimal"]);
    expect(briefLooks(["studio"], 2, "cafe")).toEqual(["studio", "bleed"]);
    // 2026-11-22 매거진 커버는 헤어·피부에서 뺌 → 무료 체험도 매거진 커버 없이
    expect(briefLooks(["studio"], 2, "hair")).toEqual(["bleed", "serif"]);
    expect(briefLooks([], 2, "skin")).not.toContain("studio");
    for (const ind of ["skin", "hair"] as const) {
      expect(lookChoices(ind, undefined), ind).not.toContain("studio");
      for (const s of situationsFor(ind))
        expect(briefLooks([], 4, ind, s), s.id).not.toContain("studio");
    }
  });
});

/** 병원 시험 뒤 고침 (2026-11-20, docs/compare/51~54) */
describe("핵심 정보는 필수 · 병원은 휴진", () => {
  const required = (id: string) =>
    formFor(situationById(id), situationById(id)!.industry)
      .extras.filter((x) => x.required)
      .map((x) => x.key);
  it("진료 시간 안내는 진료 시간도 필수 (맡기기에서도 묻는다)", () => {
    expect(required("clinic-hours")).toEqual(["dept", "hours"]);
  });
  it("상황마다 핵심 정보가 필수", () => {
    expect(required("clinic-vaccine")).toEqual(["vaccine", "period"]);
    expect(required("hair-move")).toEqual(["moveDate", "newAddress"]);
    expect(required("store-occasion")).toEqual(["deadline"]);
    expect(required("cafe-order")).toEqual(["deadline"]);
    expect(required("food-group")).toEqual(["how"]);
  });
  it("병원 휴진은 '휴진', 적은 값 그대로를 values 로 (되풀이 검사용)", () => {
    const sit = situationById("clinic-holiday")!;
    const t = situationText(sit, formFor(sit, "clinic"), { off: "12월 24일(수) ~ 26일(금)" });
    expect(t?.points).toEqual(["휴진 12월 24일(수) ~ 26일(금)"]);
    expect(t?.values).toEqual(["12월 24일(수) ~ 26일(금)"]);
  });
});

/** 재확인 뒤 고침: 진료 시간처럼 줄이 많으면 네 줄까지 (docs/compare/55 점심시간 빠짐) */
describe("사장님 줄 네 줄까지", () => {
  it("진료 과목 + 진료 시간 세 줄 = 네 줄 모두", () => {
    const sit = situationById("clinic-hours")!;
    const t = situationText(sit, formFor(sit, "clinic"), {
      dept: "내과",
      hours: "평일 9:00~18:00\n토 9:00~13:00\n점심 13:00~14:00",
    });
    expect(t?.points).toEqual(["내과", "평일 9:00~18:00", "토 9:00~13:00", "점심 13:00~14:00"]);
  });
});

/** 해자 1: 업종 켜고 끄기 (2026-11-20 사용자 "식음료·피부·헤어가 제일 명확, 기능은 열고 닫으면 되니까") */
describe("업종 열기", () => {
  // 2026-11-24 사용자 "음식점, 카페·디저트·베이커리, 헬스·필라테스·요가 이외 것들은 일단 닫아"
  it("음식점·카페·헬스·에스테틱·병원만 열림, 나머지는 닫힘(코드는 그대로)", () => {
    expect(INDUSTRIES.filter((i) => isOpenIndustry(i.id)).map((i) => i.id)).toEqual([
      "skin",
      "food",
      "cafe",
      "fitness",
      "clinic",
    ]);
    for (const i of INDUSTRIES)
      expect(CLOSED_INDUSTRIES.has(i.id), i.id).toBe(!isOpenIndustry(i.id));
  });
});

/** 해자 2: 이번 달 만들 것 (다시 오게 만드는 장치) */
describe("이번 달 추천", () => {
  it("열린 업종은 달마다 추천 상황 둘, 모두 그 업종의 상황", () => {
    for (const ind of ["food", "cafe", "fitness", "skin", "clinic"] as const)
      for (let m = 1; m <= 12; m++) {
        const picks = monthPicks(ind, m);
        expect(picks.length, `${ind} ${m}`).toBe(2);
        for (const p of picks) expect(situationById(p.id)?.industry, p.id).toBe(ind);
      }
  });
  it("닫힌 업종·업종 없음은 추천 없음", () => {
    expect(monthPicks("academy", 12)).toEqual([]);
    expect(monthPicks("", 12)).toEqual([]);
  });
});

// 2026-12-04 대표: 병원 업종 · 개원 · 건강검진 · 예방접종 열림
describe("병원 열림", () => {
  it("질환·증상 안내와 오시는 길·주차 안내만 닫혀 있다", () => {
    expect(CLOSED_INDUSTRIES.has("clinic")).toBe(false);
    expect(
      situationsFor("clinic")
        .map((s) => s.id)
        .sort(),
    ).toEqual([
      "clinic-checkup",
      "clinic-holiday",
      "clinic-hours",
      "clinic-open",
      "clinic-staff",
      "clinic-treatment",
      "clinic-vaccine",
    ]);
  });
  // 2026-12-04 대표 "병원 마케팅 담당자라 생각하고"
  it("시술·진료 홍보: 시술 이름이 머리글, 부위는 세 줄까지, 부작용은 묻지 않는다", () => {
    const sit = situationById("clinic-treatment")!;
    const f = formFor(sit, "clinic");
    expect(f.extras.filter((x) => x.required).map((x) => x.key)).toEqual(["treatment"]);
    expect(
      situationText(sit, f, {
        treatment: "초음파 리프팅",
        areas: ["눈가", "볼", "턱선", "이마"].join("\n"),
      }),
    ).toMatchObject({ label: "초음파 리프팅", points: ["눈가", "볼", "턱선"] });
    expect(lookChoices("clinic", sit)).toContain("medface");
    expect(lookChoices("clinic", situationById("clinic-holiday"))).not.toContain("medface");
  });
  it("의료진 소개는 실제 사진이 꼭 있어야 한다", () => {
    expect(situationById("clinic-staff")?.photoRequired).toBe(true);
  });
  it("닫은 상황도 예전 디자인 다시 열기용으로 찾을 수 있다", () => {
    expect(situationById("clinic-condition")?.label).toBe("질환·증상 안내");
  });
});

describe("빈칸 채우기 미리 채움 — 예시 날짜가 필수 날짜 칸과 겹칠 때만 뺌 (2026-11-27 P-014 #8)", () => {
  const sit = (id: string) => {
    const x = situationById(id);
    if (!x) throw new Error(id);
    return x;
  };
  it("오픈 · 휴무 = 필수 날짜 칸 + 예시에 날짜 → 겹침", () => {
    expect(exampleDateClash(sit("food-open"), ["11월 30일"])).toBe(true);
    expect(exampleDateClash(sit("cafe-holiday"), ["12월 24일~26일"])).toBe(true);
  });
  it("기간(30일) · 인원 · 품목 · 날짜 칸 없는 상황은 예전처럼 채움", () => {
    expect(exampleDateClash(sit("fitness-challenge"), ["30일"])).toBe(false);
    expect(exampleDateClash(sit("food-group"), ["20명"])).toBe(false);
    expect(exampleDateClash(sit("cafe-order"), ["크리스마스 케이크"])).toBe(false);
    expect(exampleDateClash(sit("fitness-class"), ["필라테스반"])).toBe(false);
    expect(exampleDateClash(sit("food-new"), ["감자 닭볶음탕"])).toBe(false);
  });
});
