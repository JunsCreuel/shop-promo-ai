import { describe, expect, it } from "vitest";
import type { P3Output } from "@/lib/ai/types";
import { applyGroup, candidateGroups, draftFromEntry, draftToRequestSizes, isDraftDirty, isGroupSelected, overLimitSlots, setDraftText } from "./draft";

const output: P3Output = {
  sizes: [
    { size: "square", slots: [{ slotId: "title", candidates: ["첫 방문", "처음 오시는 날"] }] },
    { size: "portrait", slots: [{ slotId: "title", candidates: ["첫 방문 이벤트", "처음 오시는 날 선물"] }] },
    { size: "story", slots: [{ slotId: "title", candidates: ["첫 방문 손님 이벤트", "처음 오시는 날의 선물"] }] },
  ],
  recommendedPhotoId: "",
  notApplied: "",
};

describe("후보 묶음 (같은 순번 = 세 크기 같은 메시지)", () => {
  it("순번별로 크기를 묶는다", () => {
    expect(candidateGroups(output, "title")).toEqual([
      { square: "첫 방문", portrait: "첫 방문 이벤트", story: "첫 방문 손님 이벤트" },
      { square: "처음 오시는 날", portrait: "처음 오시는 날 선물", story: "처음 오시는 날의 선물" },
    ]);
    expect(candidateGroups(output, "subtitle")).toEqual([]);
  });
  it("하나를 고르면 세 크기에 같이 들어가고, 고른 표시가 된다", () => {
    const group = candidateGroups(output, "title")[1];
    const draft = applyGroup({}, "title", group, "g1");
    expect(draft.portrait?.title).toEqual({ text: "처음 오시는 날 선물", generationId: "g1" });
    expect(isGroupSelected(draft, "title", group)).toBe(true);
    expect(isGroupSelected(setDraftText(draft, "story", "title", { text: "직접", generationId: null }), "title", group)).toBe(false);
  });
});

describe("고치는 중 상태", () => {
  const entry = {
    key: "event__e1",
    bannerType: "event" as const,
    targetId: "e1",
    photoId: "",
    notice: null,
    sizes: { square: { title: { text: "첫 방문", source: "ai" as const, generationId: "g1" } } },
    updatedAt: "x",
  };
  it("저장된 것과 같으면 dirty 아님, 고치면 dirty", () => {
    const draft = draftFromEntry(entry);
    expect(isDraftDirty(draft, entry, ["title", "subtitle"])).toBe(false);
    expect(isDraftDirty(setDraftText(draft, "square", "title", { text: "첫 방문!", generationId: null }), entry, ["title"])).toBe(true);
  });
  it("글자 수를 넘은 칸을 찾는다", () => {
    expect(overLimitSlots(setDraftText({}, "square", "title", { text: "가".repeat(13), generationId: null }), ["title"])).toEqual([
      { size: "square", slotId: "title", max: 12 },
    ]);
  });
  it("빈 칸은 저장 요청에서 뺀다", () => {
    const draft = setDraftText(setDraftText({}, "square", "title", { text: "첫 방문", generationId: "g1" }), "story", "title", { text: " ", generationId: null });
    expect(draftToRequestSizes(draft, ["title"])).toEqual({ square: { title: { text: "첫 방문", generationId: "g1" } } });
  });
});
