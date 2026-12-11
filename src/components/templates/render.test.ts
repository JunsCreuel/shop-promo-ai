import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TEMPLATE_DESIGN_IDS } from "@/lib/templates/registry";
import {
  adopted,
  fullSlots,
  makeLanding,
  makeShop,
  TEST_TODAY,
} from "@/lib/templates/testFixtures";
import { buildLandingView } from "@/lib/templates/view";
import { LandingTemplate } from "./LandingTemplate";

/**
 * 템플릿 그리기 테스트 (.ts 파일이라 JSX 대신 createElement 를 쓴다).
 * 세 템플릿 모두: 데이터 숫자는 형식대로, (확인 필요)·메모는 안 보이고, AI 문구는 글자로만 들어간다.
 */
function render(templateId: string, slots = fullSlots(), shopOverrides = {}) {
  const shop = makeShop({ templateId, ...shopOverrides });
  const { view } = buildLandingView(shop, makeLanding(slots), { today: TEST_TODAY });
  return renderToStaticMarkup(createElement(LandingTemplate, { view, fullPage: true }));
}

describe.each(TEMPLATE_DESIGN_IDS)("템플릿 %s", (id) => {
  it("첫 화면·메뉴 가격·이벤트·FAQ·오시는 길을 그린다", () => {
    const html = render(id);
    expect(html).toContain(`data-template="${id}"`);
    expect(html).toContain("망원동 골목의 조용한 쉼");
    expect(html).toContain("80,000원");
    expect(html).toContain("1시간 30분");
    expect(html).toContain("첫 방문 20% 할인");
    expect(html).toContain("2026년 10월 1일 ~ 2026년 10월 31일");
    expect(html).toContain("회원권을 꼭 끊어야 하나요?");
    expect(html).toContain("평일 10:00~20:00");
    expect(html).toContain("https://map.naver.com/p/search/");
    expect(html).toContain('href="https://booking.naver.com/x"');
    expect(html).toContain('href="tel:021112222"');
    expect(html).not.toContain("끝난 이벤트");
  });

  it("(확인 필요) 짝과 메모는 손님 화면에 없다", () => {
    const html = render(id, {
      ...fullSlots(),
      "faq2.answer": adopted("(확인 필요)"),
      "benefit3.title": adopted("(확인 필요)"),
    });
    expect(html).not.toContain("확인 필요");
    expect(html).not.toContain("원장님이 직접 하시나요?");
    expect(html).not.toContain("개별 관리실");
    expect(html).not.toContain("SECRET-OWNER-MEMO");
    expect(html).not.toContain("SECRET-MANAGER-MEMO");
  });

  it("AI·원장님 문구에 HTML 이 있어도 글자로만 들어간다", () => {
    const html = render(id, {
      ...fullSlots(),
      "hero.headline": adopted('<img src=x onerror="alert(1)">', "owner"),
    });
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });

  it("FAQ 가 2쌍 미만이면 FAQ 블록이 없다", () => {
    const slots = {
      ...fullSlots(),
      "faq2.question": adopted("(확인 필요)"),
      "faq3.answer": adopted(""),
    };
    const html = render(id, slots);
    expect(html).not.toContain('id="faq"');
  });

  it("사진은 설명(alt)과 함께 그린다", () => {
    const url = "https://firebasestorage.googleapis.com/v0/b/demo/o/hero.jpg?alt=media";
    const html = render(id, fullSlots(), {
      photos: [
        {
          id: "p1",
          kind: "interior",
          role: "hero",
          note: "창가 쪽 관리 베드",
          storagePath: "shops/s1/photos/hero.jpg",
          url,
          order: 0,
        },
      ],
    });
    expect(html).toContain('alt="창가 쪽 관리 베드"');
  });

  it("예약 링크가 https 가 아니면 링크로 넣지 않는다", () => {
    const html = render(id, fullSlots(), {
      booking: { channel: "naverBooking", url: "javascript:alert(1)", phone: "" },
    });
    expect(html).not.toContain("javascript:");
  });
});
