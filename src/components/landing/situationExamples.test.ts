import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { situationById } from "@/components/auto-banner/situations";
import { OUT } from "./story/outputs";
import { GALLERY_MAX, GALLERY_TABS, galleryFor } from "./situationExamples";

const file = (src: string) => join(process.cwd(), "public", src);

describe("첫 화면 상황별 예시", () => {
  it("탭마다 그 업종 상황의 그림이 2장 이상, 최대 장수 안에서, 그림 파일이 있다", () => {
    for (const t of GALLERY_TABS) {
      const items = galleryFor(t.id);
      expect(items.length, t.label).toBeGreaterThanOrEqual(2);
      expect(items.length, t.label).toBeLessThanOrEqual(GALLERY_MAX);
      for (const it of items) {
        expect(situationById(it.id)?.industry, it.id).toBe(t.id);
        expect(existsSync(file(it.src)), it.src).toBe(true);
      }
    }
  });

  it("맨 위 회전목마 세 장 그림이 있고, 상황별 예시와 겹치지 않는다", () => {
    const gallery = GALLERY_TABS.flatMap((t) => galleryFor(t.id).map((x) => x.src));
    for (const o of [OUT.foodSticker, OUT.cafeCover, OUT.fitnessList]) {
      expect(existsSync(file(o.src)), o.src).toBe(true);
      expect(gallery).not.toContain(o.src);
    }
  });
});
