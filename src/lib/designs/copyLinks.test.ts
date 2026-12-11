import { describe, expect, it } from "vitest";
import { copySummary, planCopyLinks } from "./copyLinks";

// P-016 구조 5-2: 예전 수정 사본을 원본에 이어 붙이는 정리의 계획 (실제로 돌리는 건 대표 확인 뒤)
describe("planCopyLinks", () => {
  it("원본 edits 가 가리키는 같은 계정 사본에 parent·slot", () => {
    const p = planCopyLinks(
      [{ id: "full01", uid: "u1", edits: [null, "copy01"] }],
      [{ id: "copy01", uid: "u1", title: "솥골식당 · 수정" }],
    );
    expect(p.links).toEqual([{ copy: "copy01", parent: "full01", slot: 1 }]);
    expect(p.fullWithEdits).toBe(1);
    expect(p.unknownParent).toBe(0);
  });

  it("이미 이어 붙은 것 · 지워진 사본 · 다른 계정은 건드리지 않는다", () => {
    const p = planCopyLinks(
      [{ id: "full01", uid: "u1", edits: ["copy01", "copy02", "copy03"] }],
      [
        { id: "copy01", uid: "u1", parent: "full01" },
        { id: "copy03", uid: "u2" },
      ],
    );
    expect(p.links).toEqual([]);
    expect([p.alreadyLinked, p.missingCopies, p.otherOwner]).toEqual([1, 1, 1]);
  });

  it("다시 그려 원본이 잊은 사본도 meta.source 로 이어 붙인다, 원본을 모르는 예전 사본은 센다", () => {
    const p = planCopyLinks(
      [{ id: "full01", uid: "u1", edits: [null] }],
      [
        { id: "copy01", uid: "u1", source: { designId: "full01", slot: 0 }, title: "가게 · 수정" },
        { id: "copy09", uid: "u1", title: "가게 · 수정" },
      ],
    );
    expect(p.links).toEqual([{ copy: "copy01", parent: "full01", slot: 0 }]);
    expect(p.unknownParent).toBe(1);
  });
});

// 관리자 화면 "수정 사본 정리" (2026-11-28 대표 "웅"): 숫자만 내보낸다
describe("copySummary", () => {
  it("이어 붙일 수 · 사본 id 는 내보내지 않음", () => {
    const s = copySummary(
      planCopyLinks(
        [{ id: "full01", uid: "u1", edits: ["copy01"] }],
        [{ id: "copy01", uid: "u1" }],
      ),
    );
    expect(s.toLink).toBe(1);
    expect(JSON.stringify(s)).not.toContain("copy01");
  });
});
