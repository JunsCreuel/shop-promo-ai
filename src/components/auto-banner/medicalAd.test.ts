import { describe, expect, it } from "vitest";
import { CAUTION_LINE, medicalAdWords, treatmentPoints } from "./medicalAd";

describe("의료광고에 쓸 수 없는 표현", () => {
  it("단정 · 비교 · 후기 · 할인을 찾는다", () => {
    expect(medicalAdWords("부작용 없는 임플란트 100% 만족")).toEqual(["부작용 없는", "100%"]);
    expect(medicalAdWords("치료 전후 사진 공개")).toHaveLength(1);
    expect(medicalAdWords("환자 후기 · 지역 최고의 치과")).toHaveLength(2);
    expect(medicalAdWords("교정 30% 할인")).toEqual(["30% 할인"]);
    expect(medicalAdWords("완치 보장")).toEqual(["완치"]);
  });
  it("안내문에 흔한 말은 지나친다", () => {
    for (const t of [
      "12월 24일~26일 휴진",
      "건물 지하 2시간 무료 주차",
      "주차 2시간 할인",
      "100% 예약제",
      "평일 9:00~18:00",
      "점심시간 전후 접수 마감",
      "김하늘 원장 · 경력 12년",
    ])
      expect(medicalAdWords(t), t).toEqual([]);
  });
});

describe("시술 홍보의 작은 글", () => {
  it("본문 → 이름과 설명 → 병원이 적은 나머지 줄 → 부작용 안내", () => {
    const copy = {
      subs: ["초음파를 쓰는 얼굴 윤곽 시술"],
      points: [
        "눈가 | 눈꼬리 바깥쪽 피부",
        "턱선 | 귀밑에서 턱끝까지",
        "볼 | 2주 뒤 달라지는 탄력",
        "목 | 최고의 탄력",
      ],
    };
    expect(
      treatmentPoints(
        "초음파 리프팅",
        "눈가\n턱선\n토요일 진료\n붉어짐이 나타날 수 있음",
        copy,
      ).split("\n"),
    ).toEqual([
      "초음파를 쓰는 얼굴 윤곽 시술",
      "눈가 | 눈꼬리 바깥쪽 피부",
      "턱선 | 귀밑에서 턱끝까지",
      "토요일 진료",
      "붉어짐이 나타날 수 있음",
    ]);
    expect(treatmentPoints("레이저 토닝", "", { subs: [] })).toBe(CAUTION_LINE);
    expect(treatmentPoints("무릎 관절 진료", "토요일 진료", { subs: [] })).toBe("토요일 진료");
  });
});
