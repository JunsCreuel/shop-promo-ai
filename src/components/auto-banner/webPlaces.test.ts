import { describe, expect, it } from "vitest";
import {
  WEB_PLACES,
  placeAllows,
  placeLooks,
  placeRatio,
  placeRoom,
  webPlaceById,
} from "./webPlaces";

/** P-027 (2026-12-01 대표 "추천대로" → 팀장 결정 1번: 21:9 를 그려 바탕색으로 이어 늘림, 모바일 1.5:1 은 16:9 를 위아래로, 반반 틀은 띠 크기에서 뺌, 6:1 안 엶) */
describe("웹배너 올릴 곳 크기", () => {
  it("그리는 비율은 엔진이 받는 16:9 · 21:9 뿐, 6:1 띠는 없음", () => {
    for (const p of WEB_PLACES) {
      expect(["16:9", "21:9"]).toContain(p.draw);
      expect(placeRatio(p)).toBeLessThan(5);
    }
  });
  it("늘릴 쪽: 배달앱(1280×560 ≈ 21:9)은 거의 그대로, 카카오 · PC 메인은 양옆, 모바일은 위아래", () => {
    expect(placeRoom(webPlaceById("web"))).toBeNull();
    expect(placeRoom(webPlaceById("delivery"))).toBeNull();
    expect(placeRoom(webPlaceById("kakao"))).toBe("x");
    expect(placeRoom(webPlaceById("mallpc"))).toBe("x");
    expect(placeRoom(webPlaceById("mallmobile"))).toBe("y");
  });
  it("늘리는 크기에서는 반반 · 풀 사진을 빼고, 알아서 칸도 그 안에서", () => {
    const pc = webPlaceById("mallpc");
    expect(placeAllows(pc, "wbsplit")).toBe(false);
    expect(placeAllows(pc, "wbcenter")).toBe(true);
    expect(placeAllows(webPlaceById("delivery"), "wbsplit")).toBe(true);
    expect(placeLooks("mallpc", "web-coupon", 4)).toEqual([
      "wbcenter",
      "wbside",
      "block",
      "minimal",
    ]);
    expect(placeLooks("web", "web-coupon", 2)).toEqual(["wbcenter", "wbsplit"]);
    // 배달앱 가게 배너는 배달앱 띠가 먼저, 기획전 띠는 늘리는 크기에서 뺌 (2026-12-01)
    expect(placeLooks("delivery", "web-sale", 2)).toEqual(["wbdeliver", "wbsale"]);
    // 늘리는 크기에서는 새 틀 가운데 늘릴 수 없는 것(문양 · 사진 가득 · 질감 · 사선 색면)을 건너뜀 (2026-12-01)
    expect(placeLooks("mallpc", "web-sale", 4)).toEqual(["wbside", "wbcenter", "block", "minimal"]);
    expect(placeLooks("kakao", "web-new", 2)).toEqual(["wbside", "wbcenter"]);
    expect(placeLooks("web", "web-new", 2)).toEqual(["wbmotif", "wbphoto"]);
    // 상품 종류 (P-030): 패션 신상품은 반반 · 글 + 상품 먼저
    expect(placeLooks("web", "web-new", 2, "fashion")).toEqual(["wbsplit", "wbside"]);
    expect(placeAllows(webPlaceById("kakao"), "wbweek")).toBe(false);
    for (const l of ["wbmotif", "wbphoto", "wbcircle", "wbsale"] as const)
      expect(placeAllows(webPlaceById("mallpc"), l), l).toBe(false);
    expect(placeAllows(webPlaceById("mallpc"), "wbglow")).toBe(true);
  });
});
