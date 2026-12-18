import { describe, expect, it } from "vitest";
import { cleanCommand, cleanState, FIX_MAX as MAIN_MAX } from "../../desktop/bridge.cjs";
import { askText, childOf, draftInfo, draftName, draftsOf, factsFor, fitWidth, fixText, fixable, freshOf, lanesOf, leftOrder, notesFor, orderOf, packText, parentOf, withBack, withDraft, withNote, withOrder, type Fresh } from "../../desktop/src/roomDrafts";
import { newProject, readProject } from "../../desktop/src/project";
import { BLANK, FIX_MAX, type BridgeSlot } from "@/lib/studio/bridge";

const src = (n: number, design = "design0001") => `/api/designs/${design}/asset/${String(n).padStart(16, "0")}.jpg`;
const slot = (n: number, s: string, prev = ""): BridgeSlot => ({ slot: n, state: "done", look: "사진 포스터", src: s, prev, message: "" });
const pic = { file: "a.jpg", w: 900, h: 1200 };
const put = (p: ReturnType<typeof newProject>, f: Partial<Fresh> & { src: string }) => withDraft(p, { slot: 0, look: "사진 포스터", prev: "", ...f }, pic, "2026-12-17T00:00:00Z");

describe("포스터 시안 기록", () => {
  it("저장된 그림만, 한 번씩만 가져온다", () => {
    const p = put(newProject(), { src: src(1) });
    expect(freshOf(p, [slot(0, src(1)), slot(1, ""), slot(2, "data:image/png;base64,AA")])).toEqual([]);
    expect(freshOf(p, [slot(1, src(2)), slot(1, src(2))])).toHaveLength(1);
  });
  it("고친 그림이면 고치기 전 그림부터 남기고 무엇을 고쳤는지 안다", () => {
    let p = newProject();
    for (const f of freshOf(p, [slot(0, src(2), src(1))])) p = withDraft(p, f, pic, "t");
    const all = draftsOf(p, "design0001");
    expect(all.map((d) => [d.n, d.of])).toEqual([[1, undefined], [2, 1]]);
    expect(all.map((d) => draftName(d, all))).toEqual(["첫 시안", "수정 시안"]);
    expect(draftInfo(all[1])).toBe("V2 · 승인 대기 · V1 수정 · 사진 포스터");
    expect(childOf(all[0], all)?.n).toBe(2);
  });
  it("새로 그린 시안은 첫 시안도 수정 시안도 아니다. 번호는 디자인마다 따로", () => {
    let p = put(put(put(newProject(), { src: src(1) }), { src: src(2), slot: 1 }), { src: src(3) });
    p = put(p, { src: src(1, "design0002") });
    const all = draftsOf(p, "design0001");
    expect(all.map((d) => draftName(d, all))).toEqual(["첫 시안", "첫 시안", "추가 시안"]);
    expect(draftsOf(p, "design0002")[0].n).toBe(1);
    expect(draftsOf(p, "")).toEqual([]);
  });
});

describe("수정 요청", () => {
  it("번호가 디자인 안에서 이어지고, 고친 시안에서 고치기 전 요청을 같이 본다", () => {
    let p = put(put(newProject(), { src: src(1) }), { src: src(2), prev: src(1) });
    const [a, b] = p.drafts;
    p = withNote(p, a, { x: 80, y: 90 }, " 메뉴명 크게 ", "t");
    p = withNote(p, b, null, "전체를 밝게", "t");
    expect(notesFor(p, a, p.drafts).map((n) => n.n)).toEqual([1]);
    expect(notesFor(p, b, p.drafts).map((n) => [n.n, n.text])).toEqual([[1, "메뉴명 크게"], [2, "전체를 밝게"]]);
    expect(fixText(p.notes)).toBe("아래 오른쪽: 메뉴명 크게\n전체를 밝게");
  });
  it("길면 잘라 보내지 않는다", () => {
    const one = { id: "a", draft: "d", n: 1, x: null, y: null, by: "담당자" as const, at: "", text: "가".repeat(300) };
    expect(fixable([one])).toBe(true);
    expect(fixable([one, one])).toBe(false);
    expect(MAIN_MAX).toBe(FIX_MAX);
    expect(cleanCommand({ do: "fix", slot: 0, text: "가".repeat(FIX_MAX + 1) })).toBeNull();
  });
});

describe("작업자가 보낸 파일", () => {
  const back = { file: "b.png", name: "수정본.png", w: 900, h: 1200, by: "김디자인", files: [{ file: "c.pdf", name: "인쇄.pdf" }] };
  it("편집기에서 만든 것이 없어도 의뢰에 첫 시안으로 붙고, 다시 열어도 찾는다", () => {
    const p = withBack(withOrder(newProject(), "poster-1", "", {}), "poster-1", back, "t");
    const all = draftsOf(p, "poster-1");
    expect(draftName(all[0], all)).toBe("첫 시안");
    expect(draftInfo(all[0])).toBe("V1 · 승인 대기 · 김디자인");
    expect(lanesOf(p).map((o) => o.key)).toEqual(["poster-1"]);
  });
  it("새 버전은 승인 대기에서 시작하고 앞 시안의 승인은 그 시안에만 남는다", () => {
    let p = put(newProject(), { src: src(1) });
    p = { ...p, drafts: p.drafts.map((d) => ({ ...d, ok: "t", okBy: "사장님" })) };
    p = withBack(p, "design0001", { ...back, of: 1 }, "t");
    expect(p.drafts.map((d) => [d.n, d.of, Boolean(d.ok)])).toEqual([[1, undefined, true], [2, 1, false]]);
    expect(parentOf(p.drafts[1], p.drafts)?.n).toBe(1);
    expect(parentOf(p.drafts[0], p.drafts)).toBeUndefined();
  });
  it("나중에 사이트에서 만들면 같은 의뢰의 다음 버전이 된다", () => {
    let p = withBack(withOrder(newProject(), "poster-1", "", {}), "poster-1", back, "t");
    p = put(withOrder(p, "poster-1", "design0001", {}), { src: src(1) });
    expect(draftsOf(p, "design0001").map((d) => [d.n, d.name ?? ""])).toEqual([[1, "수정본.png"], [2, ""]]);
    expect(lanesOf(p)).toEqual([]);
  });
  it("의뢰서에는 미완료 요청만, 받은 메시지 원문은 넣지 않는다. 사장님께는 담당자 메모를 보이지 않는다", () => {
    let p = withBack(withOrder(newProject(), "k", "", { print: "A2 세로", talks: [{ id: "m", at: "t", text: "사진은 좋네요" }] }), "k", back, "t");
    p = withNote(p, p.drafts[0], { x: 80, y: 90 }, "한글 메뉴명 크게", "t");
    p = withNote(p, p.drafts[0], null, "여백 기준 12mm", "t", "담당자");
    const text = () => packText(factsFor(p, p.orders[0]), p.orders[0], p.drafts[0], p.drafts, p.notes, ["기준 시안 V1"]);
    expect(text()).toContain("1. 아래 오른쪽: 한글 메뉴명 크게\n2. 여백 기준 12mm");
    expect(text()).toContain("인쇄 규격: A2 세로");
    expect(text()).not.toContain("사진은 좋네요");
    p = { ...withBack(p, "k", { ...back, of: 1 }, "t"), notes: p.notes.map((n) => ({ ...n, done: "t" })) };
    expect(text()).not.toContain("메뉴명 크게");
    const ask = askText("베이글", p.drafts[1], p.drafts, p.notes);
    expect(ask).toContain("- 한글 메뉴명 크게");
    expect(ask).not.toContain("12mm");
  });
});

describe("의뢰 정보", () => {
  it("대화마다 따로 남고, 저장되면 그 디자인의 것이 된다", () => {
    let p = withOrder(newProject(), "poster-1", "", { said: ["신메뉴 포스터"] });
    expect(leftOrder(p)?.key).toBe("poster-1");
    expect(withOrder(p, "poster-1", "", { said: ["신메뉴 포스터"] })).toBe(p);
    p = withOrder(p, "poster-1", "design0001", {});
    expect(leftOrder(p)).toBeUndefined();
    expect(orderOf(p, "design-design0001", "design0001")?.said).toEqual(["신메뉴 포스터"]);
    expect(withOrder(p, "poster-2", "design0002", {}).orders).toHaveLength(2);
  });
  it("가격은 확인한 글에 없을 때만 표기 안 함", () => {
    const row = (key: string, value: string) => ({ key, label: key, value });
    const rows = (value: string, name = "밀담") => withOrder(newProject(), "k", "", { rows: [row("situation", "신메뉴 출시"), row("content", value), row("name", name)] });
    const price = (p: ReturnType<typeof newProject>) => factsFor(p, p.orders[0]).price;
    expect(price(rows("베이글 4,500원"))).toBe("4,500원");
    expect(price(rows("베이글 출시"))).toBe("표기 안 함");
    expect(price(rows("베이글 출시", ""))).toBe("");
    expect(price(newProject())).toBe("");
  });
  it("프로그램이 건넨 부탁 말은 사장님 말과 넣을 문구에서 뺀다", () => {
    const facts = (sent: string, show: string, said: string[]) => {
      const p = withOrder(newProject(), "k", "", { first: { sent, show }, said, rows: [{ key: "content", label: "포스터 문구", value: said[0] }] });
      return factsFor(p, p.orders[0]);
    };
    expect(facts(" 포스터 만들어 줘", "", ["포스터 만들어 줘\n신메뉴 출시", "신메뉴 출시"])).toMatchObject({ said: "신메뉴 출시", words: "신메뉴 출시", title: "신메뉴 출시" });
    expect(facts("쪽파 베이글 출시\n4,500원", "쪽파 베이글 출시\n4,500원", ["쪽파 베이글 출시\n4,500원"]).words).toBe("쪽파 베이글 출시\n4,500원");
  });
  it("예전 작업도 빈 기록으로 열린다", () => expect(readProject({ id: "x" })).toMatchObject({ drafts: [], notes: [], orders: [] }));
});

describe("화면과 본체 사이", () => {
  it("모르는 상태와 일은 받지 않는다", () => {
    expect(cleanState(BLANK)).toEqual(BLANK);
    expect(cleanState({ phase: "nope" })).toBeNull();
    expect(cleanState({ ...BLANK, slots: [{ slot: 0, state: "done", look: 1, src: "/x", prev: null }, { slot: -1, state: "done" }] })?.slots).toEqual([{ slot: 0, state: "done", look: "", src: "/x", prev: "", message: "" }]);
    expect(cleanCommand({ do: "make", extra: 1 })).toEqual({ do: "make" });
    expect(cleanCommand({ do: "open" })).toBeNull();
    expect(cleanCommand({ do: "photos", photos: ["https://x"] })).toBeNull();
  });
  it("다른 시안 생성과 사진 교체", () => {
    expect(cleanState({ ...BLANK, more: "yes", cost: { make: "", fix: "", retry: "", more: "2회" } })).toMatchObject({ more: false, cost: { more: "2회" } });
    expect(cleanState({ ...BLANK, more: true })?.more).toBe(true);
    expect(cleanCommand({ do: "more", slot: 3 })).toEqual({ do: "more" });
    const photo = "data:image/jpeg;base64,AAAA";
    expect(cleanCommand({ do: "fix", slot: 1, text: "사진 교체", photo })).toEqual({ do: "fix", slot: 1, text: "사진 교체", photo });
    // 사진이 맞지 않으면 사진 없이 고쳐 그리지 않는다
    expect(cleanCommand({ do: "fix", slot: 1, text: "사진 교체", photo: "https://x" })).toBeNull();
    expect(cleanCommand({ do: "fix", slot: 1, text: "색상 변경" })).toEqual({ do: "fix", slot: 1, text: "색상 변경" });
  });
  it("두 장은 같은 배율로 무대 안에 들어온다", () => {
    expect(fitWidth({ w: 860, h: 646 }, 0.75, false)).toBe(450);
    expect(fitWidth({ w: 688, h: 2000 }, 0.75, true)).toBe(300);
  });
});
