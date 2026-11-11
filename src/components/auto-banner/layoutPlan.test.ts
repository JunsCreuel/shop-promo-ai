import { describe, expect, it } from "vitest";
import { SCENE_COMPOSES, SCENE_FINISHES, SCENE_HEROES, normalizePlan, planJsonSchema } from "./layoutPlan";
import type { StyleId } from "./presets";

/** 배치 설계도: AI 가 고르는 3D 연출(주인공 소품·구도·글자 재질)은 정해 둔 목록에서만 받는다 */
const STYLES = ["directors_cut", "trend_event"] as StyleId[];

describe("설계도의 3D 연출", () => {
  it("목록에 있는 값은 그대로, 없는 값(지어낸 소품 이름 등)은 버린다", () => {
    const ok = normalizePlan({ hero: "cup", compose: "float", finish: "clay" }, STYLES, STYLES)!;
    expect([ok.hero, ok.compose, ok.finish]).toEqual(["cup", "float", "clay"]);
    const bad = normalizePlan({ hero: "/assets/3d/coffee.glb", compose: "diagonal", finish: "neon" }, STYLES, STYLES)!;
    expect([bad.hero, bad.compose, bad.finish]).toEqual([undefined, undefined, undefined]);
  });

  it("AI 답 형식에 세 칸이 꼭 들어가고 고를 수 있는 값이 목록과 같다", () => {
    const sc = planJsonSchema(STYLES);
    expect(sc.required).toEqual(expect.arrayContaining(["hero", "compose", "finish"]));
    expect(sc.properties.hero.enum).toEqual(SCENE_HEROES);
    expect(sc.properties.compose.enum).toEqual(SCENE_COMPOSES);
    expect(sc.properties.finish.enum).toEqual(SCENE_FINISHES);
  });
});
