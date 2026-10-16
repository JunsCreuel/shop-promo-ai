import { describe, expect, it } from "vitest";
import type { BannerSize } from "@/lib/types";
import { buildBannerModel } from "./model";
import { renderBannerPng } from "./render";
import { BANNER_SIZES, BANNER_SIZE_SPECS } from "./spec";
import { makeEntry, makeShop } from "./testing/fixtures";

/** PNG 파일의 가로·세로 (IHDR) */
function pngSize(buffer: ArrayBuffer): { width: number; height: number } {
  const view = new DataView(buffer);
  expect(view.getUint32(0)).toBe(0x89504e47); // PNG 표시
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

const TODAY = "2026-10-16";
const shop = makeShop();
const longShop = makeShop({
  name: "아주아주긴이름의프리미엄에스테틱앤스파센터 성수점",
  events: [
    {
      ...makeShop().events[0],
      title: "연말 감사 이벤트 수분 진정 관리 + 데콜테 관리 무료 체험 😀",
      benefitText: "수분 진정 관리 받으시면 데콜테·어깨 관리 15분을 추가로 해 드려요 美",
      conditions: "1인 1회 한정, 예약 필수, 다른 이벤트·회원권 할인과 중복 적용 불가, 현장 결제 시에만 적용, 12월 한정, 신규 고객님만",
      target: "이번 달에 처음 방문하시는 신규 고객님과 지인 추천으로 오신 분",
    },
  ],
  menus: Array.from({ length: 14 }, (_, i) => ({
    id: `m${i}`,
    name: i === 2 ? "프리미엄아쿠아수분진정집중관리코스스페셜에디션" : `관리 메뉴 ${i + 1}번 긴 이름의 메뉴`,
    description: "",
    isSignature: i % 4 === 0,
    price: i % 5 === 0 ? null : 10000 * (i + 1),
    durationMin: i % 3 === 0 ? null : 30 + i * 10,
    order: i,
  })),
  brandColors: { primary: "#F4C6D0", accent: "#FFE8A3" },
});

const cases = [
  { name: "이벤트", build: (size: BannerSize, s = shop) => buildBannerModel({ shop: s, bannerType: "event", size, eventId: "e1", entry: makeEntry("event", "e1", { [size]: { title: "첫 방문 이벤트", subtitle: "편안하게", ctaLine: "네이버에서 예약하세요" } }), today: TODAY }) },
  { name: "메뉴판", build: (size: BannerSize, s = shop) => buildBannerModel({ shop: s, bannerType: "menuBoard", size, entry: null, today: TODAY }) },
  {
    name: "공지",
    build: (size: BannerSize, s = shop) =>
      buildBannerModel({
        shop: s,
        bannerType: "notice",
        size,
        entry: makeEntry("notice", "n_12345678", {}, { notice: { kind: "휴무", text: "10월 마지막 주 월요일은 쉬어 갑니다.", startDate: "2026-10-26", endDate: "2026-10-27" } }),
        today: TODAY,
      }),
  },
];

describe("배너 PNG 그리기 (종류 × 크기)", () => {
  for (const c of cases) {
    for (const size of BANNER_SIZES) {
      it(`${c.name} ${size}`, async () => {
        const png = await renderBannerPng(c.build(size), null);
        expect(pngSize(png)).toEqual({ width: BANNER_SIZE_SPECS[size].width, height: BANNER_SIZE_SPECS[size].height });
      }, 30_000);
      it(`${c.name} ${size} — 아주 긴 글·이모지·한자·밝은 브랜드 색`, async () => {
        const png = await renderBannerPng(c.build(size, longShop), null);
        expect(pngSize(png).width).toBe(1080);
      }, 30_000);
    }
  }

  it("배경 사진(PNG data 주소)이 있어도 그린다", async () => {
    // 1×1 PNG
    const pixel =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const model = buildBannerModel({
      shop,
      bannerType: "event",
      size: "portrait",
      eventId: "e1",
      entry: makeEntry("event", "e1", {}, { photoId: "p1" }),
      today: TODAY,
    });
    expect(model.photo?.id).toBe("p1");
    const png = await renderBannerPng(model, pixel);
    expect(pngSize(png).height).toBe(1350);
  }, 30_000);
});
