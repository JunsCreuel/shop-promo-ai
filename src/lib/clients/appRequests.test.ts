import { describe, expect, it } from "vitest";
import { askedAt, isRequest, toRequest } from "./appRequests";
import type { Brief } from "./briefs";

const brief = (over: Partial<Brief> = {}): Brief & { clientId: string } => ({
  id: "brief1", clientId: "shop1", status: "talking", summary: null, from: "", plan: "", photos: [], memo: "", fix: "", fixAt: "", draft: "", draftState: "sent", assignee: "",
  talk: [
    { who: "promo", text: "어떤 홍보물로 제작을 원하시나요?", at: "2026-12-14T01:00:00.000Z" },
    { who: "owner", text: "딸기 케이크 포스터", at: "2026-12-14T01:01:00.000Z" },
  ],
  createdAt: "2026-12-14T01:00:00.000Z", updatedAt: "2026-12-14T09:00:00.000Z", submittedAt: "", ...over,
});
const SHOP = { name: "카페 시험점", paid: false };

describe("앱 요청", () => {
  it("사장님이 말하지 않은 주문서는 요청이 아니다", () => {
    expect(isRequest(brief())).toBe(true);
    expect(isRequest(brief({ talk: brief().talk.slice(0, 1) }))).toBe(false);
  });

  it("담당자가 상태를 바꿔도 새 요청으로 되살아나지 않고, 고쳐 달라고 하면 새 요청이 된다", () => {
    const seen = "2026-12-14T02:00:00.000Z";
    expect(toRequest(brief({ status: "assigned" }), SHOP, seen).fresh).toBe(false);
    const fixed = brief({ fix: "글씨 크게", fixAt: "2026-12-14T03:00:00.000Z" });
    expect(askedAt(fixed)).toBe("2026-12-14T03:00:00.000Z");
    expect(toRequest(fixed, SHOP, seen)).toMatchObject({ fresh: true, fix: "글씨 크게" });
  });

  it("정리본이 없으면 사장님 말을 제목으로, 사진만 보냈으면 그렇게 적는다", () => {
    expect(toRequest(brief(), SHOP, "")).toMatchObject({ title: "딸기 케이크 포스터", paid: false, state: "정리 중" });
    const photo = brief({ talk: [{ who: "owner", text: "사진을 보냈어요.", at: "2026-12-14T01:01:00.000Z" }] });
    expect(toRequest(photo, SHOP, "")).toMatchObject({ title: "사진을 보냈어요", said: [] });
  });
});
