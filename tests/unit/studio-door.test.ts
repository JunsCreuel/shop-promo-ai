import { describe, expect, it } from "vitest";
import { openAt } from "../../desktop/src/door";
import { firstWords, hasStory, newProject, untouched, type Project } from "../../desktop/src/project";
import type { Source } from "@/lib/reels/source";

const ID = "11111111-1111-4111-8111-111111111111";
const photo = { id: "a.jpg", kind: "photo" } as Source;
const work = (part: Partial<Project> = {}): Project => ({ ...newProject(), id: ID, ...part });
const local = work({ sources: [photo], poster: { saves: [] } as unknown as Project["poster"] });

describe("작업을 열 때 처음 보일 자리", () => {
  it("새 포스터는 로컬 포스터를 만들지 않고 빈 대화 하나로 연다", () => {
    const p = work();
    const { wants, at } = openAt(ID, p, { make: "poster" }, {});
    expect(wants).toEqual([{ key: at, page: "poster", work: ID }]);
    expect(p.poster).toBeNull();
    expect(untouched(p)).toBe(true);
  });
  it("다른 형식은 예전처럼 시작 방법부터 고른다", () => {
    for (const make of ["reels", "cards", "blog"] as const) expect(openAt(ID, work(), { make }, {})).toEqual({ wants: [], at: "originals" });
  });
  it("저장한 것은 제 화면에서 다시 열고 대화에 아무것도 건네지 않는다", () => {
    expect(openAt(ID, local, {}, { stage: "poster" }).at).toBe("poster");
    const site = openAt(ID, work({ sources: [photo] }), {}, { stage: "site", design: "design123", page: "poster" });
    expect(site.wants).toEqual([{ key: "design-design123", page: "poster", work: ID, design: "design123" }]);
    expect(site.at).toBe("design-design123");
  });
  it("대화하다 나갔다 오면 새 대화가 아니라 열어 둔 그 대화로", () => {
    const chats = [{ key: "poster-1", page: "poster" as const, work: ID }];
    const back = openAt(ID, work({ chatAt: "2026-12-17" }), { chats }, { stage: "site", page: "poster" });
    expect(back).toEqual({ wants: chats, at: "poster-1" });
  });
});

describe("대화에 건넬 것", () => {
  it("자료도 부탁도 없으면 건네지 않는다 (가게만 고른 작업도)", () => {
    expect(hasStory(work())).toBe(false);
    expect(hasStory(work({ brief: { ...newProject().brief, shop: "밀담 베이커리", address: "부산" } }))).toBe(false);
    expect(hasStory(work({ sources: [{ ...photo, off: true }] }))).toBe(false);
  });
  it("글만 있어도, 사진만 있어도 건네고 적은 글은 그대로 남는다", () => {
    const notice = "쪽파 크림치즈 베이글 출시. 가격은 빼 주세요";
    const p = work({ brief: { ...newProject().brief, notice } });
    expect(hasStory(p)).toBe(true);
    expect(firstWords(p.brief, "poster")).toContain(notice);
    expect(hasStory(work({ sources: [photo] }))).toBe(true);
  });
});
