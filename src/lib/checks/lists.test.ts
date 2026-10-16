import { describe, expect, it } from "vitest";
import { P0_COMMON } from "@/lib/ai/prompts";
import { findBannedClaim, findPriceLevel, findUnconditionalOffer } from "./claims";

/**
 * P0 의 "쓰지 않는 말"·의료 기기 이름·가격 수준 표현과 서버 검사 목록(BANNED_CLAIMS)이 어긋나지 않는지.
 * 문서의 P0 를 고치면 이 테스트가 lists.ts 도 같이 고치라고 알려 준다.
 */

function between(text: string, start: string, end: string): string {
  const i = text.indexOf(start);
  if (i < 0) throw new Error(`P0 에서 "${start}"를 찾지 못했어요`);
  return text.slice(i + start.length, text.indexOf(end, i + start.length));
}

describe("P0 ↔ BANNED_CLAIMS", () => {
  it("P0 의 의료 시술·기기 이름이 모두 걸린다", () => {
    const devices = between(P0_COMMON, "의료 시술·기기 이름(", ")").split(", ");
    expect(devices).toEqual(["레이저", "고주파", "초음파", "하이푸", "MTS", "니들", "주사"]);
    for (const d of devices) expect(findBannedClaim(`${d}로 관리해요`, []), d).not.toBeNull();
  });

  it("P0 의 의료 비교 표현이 걸린다", () => {
    for (const phrase of ["시술 없이", "병원 대신", "필러", "보톡스"]) expect(findBannedClaim(`${phrase} 편하게`, []), phrase).not.toBeNull();
  });

  it("P0 '쓰지 않는 말' 목록의 단어가 걸린다", () => {
    const line = between(P0_COMMON, "- 쓰지 않는 말: ", "\n");
    // 설명형 항목(…의 제거나 개선 단정 등)은 대표 표현으로 바꿔 확인한다
    const representative: Record<string, string> = {
      "주름·기미·여드름·흉터의 제거나 개선 단정": "주름 개선",
      "미백·주름 개선": "미백",
      "동안·피부 나이": "피부 나이",
      "V라인·브이라인 완성": "브이라인",
      "붓기 제거·붓기 쏙·붓기 빠짐": "붓기 쏙",
      "노폐물·독소 배출": "노폐물",
      "셀룰라이트 제거·분해": "셀룰라이트",
      "체형·라인 변화": "체형 변화",
      "체형·골반·얼굴 비대칭 교정": "비대칭 교정",
      "뭉침이 풀린다는 단정": "뭉침이 풀려요",
      "혈액순환 개선 단정": "혈액순환",
      "최고·최초·유일·1위 같은 최상급.": "최고",
    };
    const items = line.split(", ");
    expect(items.length).toBeGreaterThan(30);
    for (const item of items) {
      const sample = representative[item] ?? item;
      expect(findBannedClaim(sample, []), item).not.toBeNull();
    }
  });

  it("P0 사실 규칙 7 의 가격 수준·비교 표현이 걸린다", () => {
    const list = between(P0_COMMON, "가격 수준이나 다른 가게와의 비교(", ")").split(", ");
    for (const phrase of list) expect(findPriceLevel(phrase, []), phrase).not.toBeNull();
  });

  it("P0 의 조건 없어 보이는 표현이 걸린다", () => {
    for (const phrase of ["무조건", "누구나", "전원", "100%", "평생", "공짜", "오늘만", "마감 임박", "선착순"]) {
      expect(findUnconditionalOffer(`${phrase} 혜택`, ""), phrase).not.toBeNull();
    }
  });
});
