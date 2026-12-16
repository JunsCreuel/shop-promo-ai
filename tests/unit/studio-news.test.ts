import { describe, expect, it } from "vitest";
import { emptyBrief } from "@/lib/reels/brief";
import { newProject, withNews, type Project, type Version } from "../../desktop/src/project";

const version = (n: number, part: Partial<Version> = {}): Version => ({ n, at: "", edit: { id: "e", name: "", who: "", question: "", why: "", cuts: [], unused: [], notes: [] }, accent: "white", music: null, brief: emptyBrief(), post: "", ...part });
const project = (versions: Version[]): Project => ({ ...newProject(), id: "p", versions });
const ask = { id: "a1", at: 0.8, cut: "c", text: "1초만 더", sentAt: "t" };

describe("검토 링크에 온 답", () => {
  it("요청은 그 시안에 한 번만, 원문 그대로", () => {
    const once = withNews(project([version(1), version(2)]), [{ work: "p", n: 1, okAt: null, asks: [ask] }]);
    expect(once.asks).toEqual([{ id: "a1", version: 1, at: 0.8, cut: "c", text: "1초만 더", done: false, from: "shop" }]);
    expect(withNews(once, [{ work: "p", n: 1, okAt: null, asks: [ask] }])).toBe(once);
  });
  it("확정은 그 시안에만, 사장님이 취소하면 같이 풀린다", () => {
    const ok = withNews(project([version(1), version(2)]), [{ work: "p", n: 2, okAt: "t2", asks: [] }]);
    expect(ok.versions.map((v) => [v.ok, v.okBy])).toEqual([[undefined, undefined], ["t2", "shop"]]);
    expect(withNews(ok, [{ work: "p", n: 2, okAt: null, asks: [] }]).versions[1].ok).toBeUndefined();
  });
  it("담당자가 적은 확정은 답이 없다고 지우지 않는다", () => {
    const p = project([version(1, { ok: "t1" })]);
    expect(withNews(p, [{ work: "p", n: 1, okAt: null, asks: [] }])).toBe(p);
  });
  it("다른 작업의 답은 넣지 않는다", () => {
    const p = project([version(1)]);
    expect(withNews(p, [{ work: "q", n: 1, okAt: "t", asks: [ask] }])).toBe(p);
  });
});
