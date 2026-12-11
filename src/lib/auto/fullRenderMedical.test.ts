import { describe, expect, it } from "vitest";
import { STRIKE_RULE, fullPrompt, isMedicalIndustry } from "./fullRender";
import {
  medDesign,
  MED_MODEL_RULE,
  MED_NO_PEOPLE,
  clinicName,
  keywordRows,
  medKeyword,
  medSubject,
  treatmentKeyword,
} from "./medicalDesign";

// 2026-11-22 사용자 결정 11 ① 의료 업종에서 AI 로 만든 인물·진료실 사진 막기
describe("의료 업종 인물·진료실 막기", () => {
  it("분석이 정한 영어 업종 이름으로 의료 업종을 알아본다", () => {
    for (const i of [
      "internal medicine clinic",
      "dental clinic",
      "korean medicine clinic",
      "pharmacy",
      "피부과 의원",
    ])
      expect(isMedicalIndustry(i), i).toBe(true);
    for (const i of [
      "skincare and head spa",
      "skin care clinic",
      "aesthetic clinic",
      "hair salon",
      "korean restaurant",
      "cafe",
    ])
      expect(isMedicalIndustry(i), i).toBe(false);
  });
  it("사람·진료실을 그리지 말라는 줄이 있다", () => {
    expect(MED_NO_PEOPLE).toMatch(/never draw people/);
    expect(MED_NO_PEOPLE).toMatch(/clinic interiors/);
  });
});

// 2026-12-04 대표 "키워드를 크게 박던지 내용을 넣을거면 가독성있게"
describe("화면 가득 박는 낱말", () => {
  it("무슨 안내인지 알려 주는 낱말을 큰 제목에서 고른다", () => {
    expect(medKeyword(["휴진·진료 시간 변경", "12월 25일 휴진", "새온결 치과"])).toEqual({
      word: "휴진",
      from: "12월 25일 휴진",
    });
    expect(medKeyword(["건강검진 예약 접수", "국가 건강검진 · 위내시경"])).toEqual({
      word: "건강검진",
      from: "건강검진 예약 접수",
    });
    expect(medKeyword(["새온결 치과"]).word).toBe("새온결");
  });
});

it("병원 이름을 큰 제목 · 진료 과목 줄과 구별한다", () => {
  expect(clinicName(["주차 안내", "2시간 무료", "해온솔 정형외과"])).toBe("해온솔 정형외과");
  expect(clinicName(["진료 시간", "내과 · 소아과", "윤슬담 내과의원", "051-000-1207"])).toBe(
    "윤슬담 내과의원",
  );
  expect(clinicName(["12월 휴진", "12월 25일"])).toBe("");
});

// 2026-12-04 대표 "사람얼굴 가능해 근데 ai로 생성된 이미지여야하고 어디서 다른 사람 얼굴을 가져오면 안돼"
describe("모델 화보", () => {
  const base = {
    texts: ["독감 예방접종", "윤슬담 내과"],
    art: "collage" as const,
    subject: "",
    industry: "internal medicine clinic",
    industryId: "clinic" as const,
    aspect: "3:4" as const,
  };
  it("지어낸 사람만 그린다", () => {
    const p = fullPrompt({ ...base, look: "medmodel" });
    expect(p).toContain(MED_MODEL_RULE);
    expect(p).not.toContain(MED_NO_PEOPLE);
  });
  it("사장님 사진이 있으면 그 사진 속 사람만", () => {
    const p = fullPrompt({ ...base, look: "medmodel", heroPhoto: true });
    expect(p).not.toContain(MED_MODEL_RULE);
    expect(p).toContain("besides the one in the second image");
  });
  it("다른 병원 디자인은 사람을 그리지 않는다", () => {
    expect(fullPrompt({ ...base, look: "medchart" })).toContain(MED_NO_PEOPLE);
  });
});

// 2026-12-04 대표 "임플란트는 치아가 보여야겠지? 그런 걸 내가 다 미리 정해놔야 하는 거야?"
describe("그림에 꼭 보여야 하는 것", () => {
  const focus = "healthy white teeth with one titanium dental implant";
  const base = { art: "collage" as const, subject: "", aspect: "3:4" as const, focus };
  it("병원: 사람 디자인 · 의료 그림이 모두 그것을 보여 준다", () => {
    const clinic = {
      ...base,
      texts: ["임플란트", "모온결 치과"],
      industry: "dental clinic",
      industryId: "clinic" as const,
      situation: { id: "clinic-treatment", label: "시술·진료 홍보", hero: "info" as const },
    };
    for (const look of ["medmodel", "medface", "medframe", "medchart"] as const)
      expect(fullPrompt({ ...clinic, look })).toContain(focus);
    expect(fullPrompt({ ...clinic, look: "medmodel", heroPhoto: true })).not.toContain(focus);
  });
  it("에스테틱 · 헬스: 주인공을 정해 둔 디자인에도, 음식은 그대로", () => {
    expect(
      fullPrompt({
        ...base,
        texts: ["등 관리"],
        industry: "esthetic salon",
        industryId: "skin",
        look: "estcard",
      }),
    ).toContain(focus);
    expect(
      fullPrompt({
        ...base,
        texts: ["PT 10회"],
        industry: "gym",
        industryId: "fitness",
        look: "promohero",
      }),
    ).toContain(focus);
    expect(
      fullPrompt({
        ...base,
        texts: ["12월 휴무"],
        industry: "esthetic salon",
        industryId: "skin",
        look: "estquiet",
      }),
    ).not.toContain(focus);
    expect(
      fullPrompt({
        ...base,
        texts: ["쯔유 오뎅탕"],
        industry: "restaurant",
        industryId: "food",
        look: "infopanel",
      }),
    ).not.toContain(focus);
  });
});

// 2026-12-04 견본: "예약 접수"가 "건강검진" 위에 올라가 거꾸로 읽힘
describe("큰 낱말 앞뒤 말", () => {
  it("앞의 말은 위, 뒤의 말은 아래라고 실제 말로 짚는다", () => {
    const after = keywordRows("건강검진", "건강검진 예약 접수", true);
    expect(after).toContain('"예약 접수" stands directly below "건강검진"');
    expect(after).not.toContain("directly above");
    expect(keywordRows("휴진", "12월 25일 휴진", false)).toContain(
      '"12월 25일" stands in one light row directly above "휴진"',
    );
    expect(keywordRows("휴진", "휴진", false)).toBe('The text "휴진"');
  });
});

// 2026-12-04 대표 "울쎄라 뭐 이런 레퍼런스에 있는 것처럼 어떤 걸 홍보를 할까"
describe("시술 · 진료 홍보", () => {
  const p = fullPrompt({
    art: "collage",
    subject: "",
    industry: "dermatology clinic",
    industryId: "clinic",
    aspect: "3:4",
    look: "medface",
    situation: { id: "clinic-treatment", label: "시술·진료 홍보", hero: "product" },
    texts: [
      "초음파 리프팅",
      "눈가",
      "볼",
      "턱선",
      "붉어짐 · 붓기가 나타날 수 있음",
      "윤슬담 피부과",
    ],
  });
  it("시술 이름이 가장 크고 부작용 안내는 맨 아래 줄", () => {
    expect(treatmentKeyword(["무릎 관절 진료"])).toEqual({
      word: "무릎 관절",
      from: "무릎 관절 진료",
    });
    expect(p).toContain('The text "초음파 리프팅" stands in the lower part');
    expect(p).toContain('"붉어짐 · 붓기가 나타날 수 있음" is the safety footnote');
    expect(p).toContain('"눈가", "볼", "턱선": the same small thin text');
  });
  it("작은 글은 본문 → 이름과 설명, 부제목처럼 크게 쓰지 않는다", () => {
    const d = medDesign("medchart", {
      texts: [
        "무릎 관절 진료",
        "계단과 보행에 쓰이는 관절의 원인별 진료",
        "연골",
        "뼈끝을 덮는 완충 조직",
        "토요일 진료",
        "해온솔 정형외과",
      ],
      hint: "정형외과",
      situation: "clinic-treatment",
      details: [["연골", "뼈끝을 덮는 완충 조직"]],
    }).join("\n");
    expect(d).toContain('"계단과 보행에 쓰이는 관절의 원인별 진료" is the body copy');
    expect(d).toContain('name "연골", description "뼈끝을 덮는 완충 조직"');
    expect(d).toContain('"토요일 진료": the same small thin text');
    expect(d).not.toContain("the most useful line large and bold");
  });
  it("사람은 새로 지어낸 사람만, 시술 장면은 그리지 않는다", () => {
    expect(p).toContain(MED_MODEL_RULE);
    expect(p).not.toContain(MED_NO_PEOPLE);
    expect(p).toContain("never a treatment in progress");
  });
});

// 2026-12-04 대표 "병원 포스터 디자인이라기보다는 다른 업종 디자인같아"
describe("병원 포스터의 주인공", () => {
  it("진료 과목이 보는 몸의 부분", () => {
    expect(medSubject("진료 시간 새온결 치과")).toContain("molar tooth");
    expect(medSubject("주차 안내 해온솔 정형외과")).toContain("knee joint");
    expect(medSubject("휴진 윤슬담 내과")).toContain("lungs and heart");
  });
});

// 2026-11-22 한식 예시 그림: 정가가 "~~13,000원~~" 물결표 글자로 그려짐
describe("정가 줄", () => {
  it("실제 선으로 긋고 물결표 글자는 쓰지 말라는 줄이 있다", () => {
    expect(STRIKE_RULE).toMatch(/real thin line/);
    expect(STRIKE_RULE).toMatch(/never write tilde/);
  });
});
