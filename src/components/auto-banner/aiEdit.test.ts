import { describe, expect, it } from "vitest";
import type { SetItem } from "./compose";
import { applyEdit, withPhoto } from "./aiEdit";

const item: SetItem = {
  size: { id: "a2", label: "A2", width: 1000, height: 1414 } as SetItem["size"],
  background: "#ffffff",
  layers: [
    { id: "bg", kind: "rect", x: 0, y: 0, width: 1000, height: 1414, fill: "#ffffff" },
    { id: "photo", kind: "image", src: "data:old", x: 0, y: 0, width: 1000, height: 800 },
    {
      id: "title",
      kind: "text",
      text: "가을 보습",
      x: 80,
      y: 900,
      width: 840,
      fontSize: 80,
      fontWeight: "700",
      fill: "#111111",
      align: "left",
    },
    {
      id: "band",
      kind: "rect",
      x: 0,
      y: 1300,
      width: 1000,
      height: 114,
      fill: { from: "#000000", to: "#ffffff", dir: "vertical" },
    },
  ],
};

describe("applyEdit", () => {
  it("바꾼 칸만 고치고, 없는 id·그라데이션 색·지우기를 처리한다", () => {
    const next = applyEdit(item, {
      summary: "제목을 키웠어요",
      patches: [
        { id: "title", fontSize: 110, fill: "#8a4b2a", text: "가을엔 촉촉하게" },
        { id: "band", fill: "#123456" },
        { id: "nope", fontSize: 10 },
      ],
      background: "#f3e9de",
    });
    const title = next.layers.find((l) => l.id === "title");
    expect(title).toMatchObject({ fontSize: 110, fill: "#8a4b2a", text: "가을엔 촉촉하게", x: 80 });
    expect(next.layers.find((l) => l.id === "band")).toMatchObject({ fill: { from: "#000000" } });
    expect(next.layers[0]).toMatchObject({ fill: "#f3e9de" });
    expect(next.background).toBe("#f3e9de");
    expect(item.layers[2]).toMatchObject({ fontSize: 80 }); // 원래 것은 그대로
    expect(
      applyEdit(item, { summary: "", patches: [{ id: "title", remove: true }] }).layers.some(
        (l) => l.id === "title",
      ),
    ).toBe(false);
  });

  it("새 사진은 가장 큰 사진 칸에 넣는다", () => {
    expect(withPhoto(item, "data:new").layers[1]).toMatchObject({ src: "data:new" });
  });
});
