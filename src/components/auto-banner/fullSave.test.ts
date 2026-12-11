import { describe, expect, it } from "vitest";
import { firstShown, fullDesignPayload, fullJobFromDesign, fullTitle, FULL_MODE } from "./fullSave";
import type { FullJob } from "./FullResults";

/**
 * 보안 점검 1번 (2026-11-19, 데이터 저장 위치): 새 홍보물 4장이 브라우저 메모리에만 있어 새로고침하면 650크레딧 쓴 결과가 사라졌다.
 * → 내 디자인에 4쪽짜리 디자인 하나로 저장하고, 다시 열면 그대로 되살린다.
 */
const job: FullJob = {
  id: 1,
  ticket: "t",
  sizeId: "a2",
  draft: {
    shop: "온기 베이커리",
    label: "겨울 한정",
    headline: "밤 크림\n크루아상",
    points: "국산 밤",
    price: "4,800원",
    was: "",
  },
  aspect: "3:4",
  looks: ["studio", "free", "now", "real"],
  industry: "cafe",
  industryEn: "bakery",
  subject: "croissant",
  bigWord: "CROISSANT",
  photo: "data:image/jpeg;base64,AAAA",
  watermark: false,
  shopName: "온기 베이커리",
};
const IMG = "data:image/jpeg;base64,/9j/AAAA";

describe("새 홍보물 저장", () => {
  it("4장을 4쪽 디자인 하나로: 쪽마다 그림 한 장(그림 크기 = 밑그림 크기), 못 그린 칸은 빈 쪽", () => {
    const p = fullDesignPayload(job, [IMG, null, IMG, IMG]);
    expect(p.mode).toBe(FULL_MODE);
    expect(p.sizeId).toBe("a2");
    expect(p.title).toBe("밤 크림 크루아상 · 온기 베이커리");
    expect(p.pages).toHaveLength(4);
    expect(p.pages?.[1].layers).toEqual([]);
    expect(p.pages?.[0].layers[0]).toMatchObject({
      kind: "image",
      src: IMG,
      x: 0,
      y: 0,
      width: 1080,
      height: 1440,
    });
    expect(p.layers).toEqual(p.pages?.[0].layers);
  });
  it("사장님 사진은 저장하지 않는다 (개인 사진·크기)", () => {
    const p = fullDesignPayload(job, [IMG, IMG, IMG, IMG]);
    expect(JSON.stringify(p.meta)).not.toContain("AAAA");
  });
  it("다시 열면 같은 작업으로 되살린다 (쿠폰 없음, 저장된 그림 그대로)", () => {
    const p = fullDesignPayload(job, [IMG, null, IMG, IMG]);
    const back = fullJobFromDesign({
      id: "d1",
      title: p.title,
      sizeId: p.sizeId,
      style: "",
      mode: p.mode,
      background: "#ffffff",
      layers: p.layers,
      pages: p.pages,
      meta: p.meta,
    });
    expect(back).not.toBeNull();
    expect(back?.saved).toEqual([IMG, null, IMG, IMG]);
    expect(back?.job).toMatchObject({
      sizeId: "a2",
      aspect: "3:4",
      looks: job.looks,
      draft: job.draft,
      bigWord: "CROISSANT",
      ticket: null,
      photo: null,
      designId: "d1",
    });
  });
  // P-028 C: 웹배너 올릴 곳은 서버가 그 크기로 늘린 그림 → 다시 열어도 결과 칸을 그 비율로
  it("웹배너 올릴 곳을 남기고 되살린다 (모르는 값은 버림)", () => {
    const web: FullJob = { ...job, sizeId: "web", aspect: "16:9", place: "kakao" };
    const p = fullDesignPayload(web, [IMG]);
    const open = (meta: unknown) =>
      fullJobFromDesign({
        id: "d1",
        title: p.title,
        sizeId: "web",
        style: "",
        mode: p.mode,
        background: "#ffffff",
        layers: p.layers,
        pages: p.pages,
        meta: meta as never,
      });
    expect(open(p.meta)?.job.place).toBe("kakao");
    expect(
      open({ full: { ...(p.meta as { full: object }).full, place: "nowhere" } })?.job.place,
    ).toBeUndefined();
    expect(open(fullDesignPayload(job, [IMG]).meta)?.job.place).toBeUndefined();
  });
  // P-016 구조 4 (2026-11-28 대표 승인 "원본 시안 칸을 고친 모습으로"): 수정 화면 [완료] 때 고친 모습을 칸마다
  it("고친 모습을 칸마다 기억한다, 이 디자인 저장소 주소만", () => {
    const own = "/api/designs/d1/asset/0123456789abcdef.jpg";
    const p = fullDesignPayload({ ...job, edited: [null, own] }, [IMG, IMG]);
    const back = fullJobFromDesign({
      id: "d1",
      title: p.title,
      sizeId: p.sizeId,
      style: "",
      mode: p.mode,
      background: "#ffffff",
      layers: p.layers,
      pages: p.pages,
      meta: p.meta,
    });
    expect(back?.job.edited).toEqual([null, own]);
    const bad = {
      ...p.meta,
      full: {
        ...(p.meta?.full as object),
        edited: ["/api/designs/other/asset/0123456789abcdef.jpg", "https://evil.example/x.jpg"],
      },
    };
    expect(
      fullJobFromDesign({
        id: "d1",
        title: "",
        sizeId: p.sizeId,
        style: "",
        mode: p.mode,
        background: "#fff",
        layers: p.layers,
        pages: p.pages,
        meta: bad,
      })?.job.edited,
    ).toEqual([null, null]);
    expect(JSON.stringify(fullDesignPayload(job, [IMG]).meta)).not.toContain("edited");
  });
  // P-018 C13: 고쳐 그리기가 "무엇을 바꿀지" 알게 칸마다 그린 글
  it("칸마다 그린 글을 기억한다, 이상한 값은 버림", () => {
    const p = fullDesignPayload({ ...job, drawn: [["가게", "9,000원"], null] }, [IMG, IMG]);
    const back = fullJobFromDesign({
      id: "d1",
      title: p.title,
      sizeId: p.sizeId,
      style: "",
      mode: p.mode,
      background: "#ffffff",
      layers: p.layers,
      pages: p.pages,
      meta: p.meta,
    });
    expect(back?.job.drawn).toEqual([["가게", "9,000원"], null]);
    const bad = { ...p.meta, full: { ...(p.meta?.full as object), drawn: [[1, 2], "x", []] } };
    expect(
      fullJobFromDesign({
        id: "d1",
        title: "",
        sizeId: p.sizeId,
        style: "",
        mode: p.mode,
        background: "#fff",
        layers: p.layers,
        pages: p.pages,
        meta: bad,
      })?.job.drawn,
    ).toEqual([null, null, null]);
  });
  // 2026-11-28 팀장: 다른 크기 결과를 디자인 하나 안에
  it("칸마다 다른 크기 결과를 기억한다, 이 디자인 저장소 주소 · 비율 이름만", () => {
    const own = "/api/designs/d1/asset/0123456789abcdef.jpg";
    const p = fullDesignPayload({ ...job, sizes: [null, { "1:1": own }] }, [IMG, IMG]);
    const back = fullJobFromDesign({
      id: "d1",
      title: p.title,
      sizeId: p.sizeId,
      style: "",
      mode: p.mode,
      background: "#ffffff",
      layers: p.layers,
      pages: p.pages,
      meta: p.meta,
    });
    expect(back?.job.sizes).toEqual([null, { "1:1": own }]);
    const bad = {
      ...p.meta,
      full: {
        ...(p.meta?.full as object),
        sizes: [{ "1:1": "https://evil.example/x.jpg", "<b>": own }],
      },
    };
    expect(
      fullJobFromDesign({
        id: "d1",
        title: "",
        sizeId: p.sizeId,
        style: "",
        mode: p.mode,
        background: "#fff",
        layers: p.layers,
        pages: p.pages,
        meta: bad,
      })?.job.sizes,
    ).toEqual([{}]);
  });
  // P-024 두 시안 합치기: 합친 칸은 처음 칸들 뒤에 붙고, 다시 열어도 어느 두 칸을 합쳤는지 안다
  it("합친 칸을 기억한다, 이 디자인 안의 서로 다른 두 칸만", () => {
    const p = fullDesignPayload(
      {
        ...job,
        looks: ["studio", "free", "now", "real", "free"],
        merged: [null, null, null, null, { bg: 1, text: 0 }],
        shown: 2,
      },
      [IMG, IMG, null, null, IMG],
    );
    const back = fullJobFromDesign({
      id: "d1",
      title: p.title,
      sizeId: p.sizeId,
      style: "",
      mode: p.mode,
      background: "#ffffff",
      layers: p.layers,
      pages: p.pages,
      meta: p.meta,
    });
    expect(back?.job.merged).toEqual([null, null, null, null, { bg: 1, text: 0 }]);
    expect(back?.job.shown).toBe(2);
    const bad = {
      ...p.meta,
      full: {
        ...(p.meta?.full as object),
        merged: [{ bg: 0, text: 0 }, { bg: 9, text: 1 }, { bg: "0", text: 1 }, "x"],
      },
    };
    expect(
      fullJobFromDesign({
        id: "d1",
        title: "",
        sizeId: p.sizeId,
        style: "",
        mode: p.mode,
        background: "#fff",
        layers: p.layers,
        pages: p.pages,
        meta: bad,
      })?.job.merged,
    ).toEqual([null, null, null, null]);
    expect(JSON.stringify(fullDesignPayload(job, [IMG]).meta)).not.toContain("merged");
  });
  it("수정으로 연 편집 디자인을 장마다 기억한다 (다시 열어도 다시 나누지 않게), 이상한 값은 버림", () => {
    const p = fullDesignPayload({ ...job, edits: [null, "editAbc123", null, null] }, [
      IMG,
      IMG,
      IMG,
      IMG,
    ]);
    const back = fullJobFromDesign({
      id: "d1",
      title: p.title,
      sizeId: p.sizeId,
      style: "",
      mode: p.mode,
      background: "#ffffff",
      layers: p.layers,
      pages: p.pages,
      meta: p.meta,
    });
    expect(back?.job.edits).toEqual([null, "editAbc123", null, null]);
    const bad = {
      ...p.meta,
      full: { ...(p.meta?.full as object), edits: ["../x", 3, "ok_123456"] },
    };
    expect(
      fullJobFromDesign({
        id: "d1",
        title: "",
        sizeId: p.sizeId,
        style: "",
        mode: p.mode,
        background: "#fff",
        layers: p.layers,
        pages: p.pages,
        meta: bad,
      })?.job.edits,
    ).toEqual([null, null, "ok_123456"]);
    // 한 번도 안 열었으면 meta 에 남기지 않음
    expect(JSON.stringify(fullDesignPayload(job, [IMG]).meta)).not.toContain("edits");
  });
  // ③ 2026-11-24 사용자 "디자인 2개 먼저, 2개는 원할 때"
  it("4개짜리는 처음 2칸만, 원래 2개(무료 체험·안내문)는 그대로", () => {
    expect(firstShown(4)).toBe(2);
    expect(firstShown(2)).toBe(2);
    expect(firstShown(1)).toBe(1);
  });
  it("2칸만 보여 준 채 저장하면 다시 열어도 나머지는 '2개 더 받기' (쿠폰은 기한 안에서만 되살림)", () => {
    const now = 1_000_000;
    const t = "Ticket_abcdefghij";
    const p = fullDesignPayload({ ...job, shown: 2, ticket: t, ticketUntil: now + 1000 }, [
      IMG,
      IMG,
      null,
      null,
    ]);
    const back = (at: number) =>
      fullJobFromDesign(
        {
          id: "d1",
          title: p.title,
          sizeId: p.sizeId,
          style: "",
          mode: p.mode,
          background: "#ffffff",
          layers: p.layers,
          pages: p.pages,
          meta: p.meta,
        },
        at,
      );
    expect(back(now)?.job).toMatchObject({ shown: 2, ticket: t, ticketUntil: now + 1000 });
    expect(back(now + 2000)?.job.ticket).toBeNull();
    expect(back(now + 2000)?.job.shown).toBe(2);
    // 4칸 다 보여 줬으면 shown 을 남기지 않음 (예전 디자인과 같음)
    expect(
      JSON.stringify(fullDesignPayload({ ...job, shown: 4 }, [IMG, IMG, IMG, IMG]).meta),
    ).not.toContain("shown");
    // 이상한 쿠폰 값은 버림
    const bad = { ...p.meta, full: { ...(p.meta?.full as object), ticket: "../x", shown: 9 } };
    const b = fullJobFromDesign(
      {
        id: "d1",
        title: "",
        sizeId: p.sizeId,
        style: "",
        mode: p.mode,
        background: "#fff",
        layers: p.layers,
        pages: p.pages,
        meta: bad,
      },
      now,
    );
    expect(b?.job.ticket).toBeNull();
    expect(b?.job.shown).toBeUndefined();
  });
  it("예전 디자인(새 홍보물이 아닌 것)은 되살리지 않는다", () => {
    expect(
      fullJobFromDesign({
        id: "d2",
        title: "",
        sizeId: "a2",
        style: "",
        mode: "",
        background: "#fff",
        layers: [],
      }),
    ).toBeNull();
  });

  // 2026-11-22 점검: 이름이 전부 "가게 · 새 홍보물"이라 구분이 안 됨
  it("이름은 큰 제목 → 상황 → 새 홍보물 순서, 뒤에 가게 이름", () => {
    expect(
      fullTitle({ ...job, draft: { ...job.draft, headline: "" }, situation: "cafe-new" }),
    ).toMatch(/^.+ · 온기 베이커리$/);
    expect(
      fullTitle({ ...job, draft: { ...job.draft, headline: "" }, situation: "cafe-new" }),
    ).not.toContain("새 홍보물");
    expect(
      fullTitle({
        ...job,
        draft: { ...job.draft, headline: "" },
        situation: undefined,
        shopName: "",
      }),
    ).toBe("새 홍보물 · 우리 가게");
  });
});

describe("아래 로고 줄 저장 (2026-12-08)", () => {
  it("그림이 있는 첫 칸의 그림 층 뒤에 두고, 다시 열면 이 디자인 주소만 되살린다", async () => {
    const { savedLogos } = await import("./fullSave");
    const pages = [
      { layers: [] },
      {
        layers: [
          { id: "full", src: "/api/designs/abcdef12/asset/1111111111111111.jpg" },
          { id: "logo-0", src: "/api/designs/abcdef12/asset/2222222222222222.png" },
          { id: "logo-1", src: "/api/designs/other999/asset/3333333333333333.png" },
        ],
      },
    ];
    expect(savedLogos(pages, "abcdef12")).toEqual([
      "/api/designs/abcdef12/asset/2222222222222222.png",
    ]);
  });
});

describe("아래 로고 줄 저장 · 칸 그림은 그대로 첫 층", () => {
  it("첫 칸을 못 그렸으면 그림이 있는 다음 칸 뒤에 — 어느 칸이든 layers[0] 은 시안 그림", () => {
    const LOGO = "data:image/png;base64,iVBORw0KGgo=";
    const p = fullDesignPayload({ ...job, logos: [LOGO, LOGO] }, [null, IMG, IMG]);
    expect(p.pages?.[0].layers).toEqual([]);
    expect(p.pages?.[1].layers.map((l) => (l as { id?: string }).id)).toEqual([
      "full",
      "logo-0",
      "logo-1",
    ]);
    expect(p.pages?.[2].layers).toHaveLength(1);
    expect(fullDesignPayload(job, [IMG]).pages?.[0].layers).toHaveLength(1);
  });
});
