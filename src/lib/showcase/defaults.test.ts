import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { INDUSTRIES } from "@/components/auto-banner/brief";
import { OUT } from "@/components/landing/story/outputs";
import { DEFAULT_SHOWCASE } from "./defaults";

describe("첫 화면 예시 띠 기본 그림", () => {
  it("그림 파일이 모두 있다 (예시 그림을 지우거나 옮기면 띠가 깨지므로)", () => {
    for (const c of DEFAULT_SHOWCASE) expect(existsSync(join(process.cwd(), "public", c.imageUrl)), c.imageUrl).toBe(true);
  });

  it("업종 이름은 주문서 업종 목록과 같고, 이웃한 카드끼리 그림이 겹치지 않는다", () => {
    const labels = new Set<string>(INDUSTRIES.map((i) => i.label));
    DEFAULT_SHOWCASE.forEach((c, i) => {
      expect(labels.has(c.industry), c.industry).toBe(true);
      expect(new Set(DEFAULT_SHOWCASE.map((x) => x.id)).size).toBe(DEFAULT_SHOWCASE.length);
      const next = DEFAULT_SHOWCASE[(i + 1) % DEFAULT_SHOWCASE.length];
      expect(next.imageUrl.split("/").pop(), `${c.id} 다음`).not.toBe(c.imageUrl.split("/").pop());
    });
  });

  it("맨 위 회전목마 세 장 그림이 있고, 띠와 겹치지 않는다", () => {
    for (const o of [OUT.cafeCover, OUT.nailDuotone, OUT.skinBlock]) {
      expect(existsSync(join(process.cwd(), "public", o.src)), o.src).toBe(true);
      expect(DEFAULT_SHOWCASE.map((c) => c.imageUrl)).not.toContain(o.src);
    }
  });
});
