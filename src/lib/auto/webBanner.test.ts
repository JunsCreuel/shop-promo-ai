import { describe, expect, it } from "vitest";
import { webEventHint } from "@/components/auto-banner/webEvents";
import { FREE_LOOKS, FULL_ASPECTS, NO_PRICE, fullPrompt } from "./fullRender";
import { benefitText, bridgeRows, isWebLook } from "./webBanner";

/** P-027 웹배너 (2026-12-01 대표 "보통 웹배너라 하면 이벤트, 온라인 사업자, 쇼핑몰 광고"): 약속 docs/agents/round1/P-027-web-banner.md */
const base = {
  art: "collage" as const,
  industry: "online shop",
  aspect: "16:9" as const,
  subject: "",
};
const sale = {
  ...base,
  texts: ["봄맞이 기획전", "전 상품 최대 30% 할인", "3월 1일~3월 7일", "온유 스토어"],
  situation: webEventHint("web-sale"),
};

describe("웹배너 디자인 틀 셋", () => {
  it("새 엔진(자유 지시문)으로 그리고, 틀마다 짜임 줄", () => {
    for (const l of ["wbside", "wbcenter", "wbsplit"] as const) {
      expect(isWebLook(l)).toBe(true);
      expect(FREE_LOOKS).toContain(l);
    }
    expect(fullPrompt({ ...sale, look: "wbside" })).toMatch(/text group beside the product/);
    expect(fullPrompt({ ...sale, look: "wbcenter" })).toMatch(/centered title/);
    expect(fullPrompt({ ...sale, look: "wbsplit" })).toMatch(/triangular notch/);
  });
  it("업종 규칙 · 업종 모델 · 16:9 공통 줄(옆으로 나란히)을 붙이지 않는다 — 업종 id 가 와도", () => {
    const p = fullPrompt({ ...sale, look: "wbcenter", industryId: "food" });
    expect(p).not.toMatch(/Color palette for this industry/);
    expect(p).not.toMatch(/Place the product and the text group side by side/);
  });
  it("이벤트 숫자가 넣을 글에 있으면 그 줄이 주인공, 가격 칸이 비면 NO_PRICE", () => {
    const p = fullPrompt({ ...sale, look: "wbside" });
    expect(p).toContain('The event benefit "전 상품 최대 30% 할인" is the hero');
    expect(p).toContain(NO_PRICE);
  });
  // P-030 (2026-12-01 레퍼런스 세트 웹배너 203장에 3D 물건 0장 · "만들지 말 것"에 광택 3D): 예전 3D 혜택 물건(쇼핑백 · 쿠폰 · 동전)을 없앰
  it("상품 사진이 없어도 3D 혜택 물건 대신 상품 실사, 혜택 글이 없으면 숫자를 지어 넣지 않음", () => {
    for (const look of ["wbside", "wbcenter", "wbsplit"] as const) {
      const p = fullPrompt({ ...sale, look });
      expect(p, look).not.toMatch(/instead of a product|shopping bag|gold coins|glossy 3D shapes/);
      expect(p, look).toMatch(/Choose the one product this online shop sells/);
      expect(p, look).toMatch(/real product photography .* never a 3D render/);
      expect(p, look).toMatch(/Never: clay-like or glossy 3D objects/);
    }
    const none = fullPrompt({
      ...base,
      look: "wbcenter",
      texts: ["주말 특별전", "온유 스토어"],
      situation: webEventHint("web-1plus1"),
    });
    expect(none).not.toMatch(/instead of a product/);
    expect(none).toMatch(/do not draw any percentage, amount or 1\+1 of your own/);
  });
  it("상품 사진이 있으면 그 상품을 그대로 (물건 대신)", () => {
    const p = fullPrompt({ ...sale, look: "wbside", heroPhoto: true });
    expect(p).toMatch(/Recreate THAT exact product/);
    expect(p).not.toMatch(/instead of a product/);
  });
  it("신상품 · 브랜드데이는 상품이 주인공: 상품 답이 있으면 그 상품, 혜택 물건 없음", () => {
    const p = fullPrompt({
      ...base,
      look: "wbside",
      subject: "a linen shirt",
      texts: ["봄 신상 입고", "린넨 셔츠", "온유 스토어"],
      situation: webEventHint("web-new"),
    });
    expect(p).toMatch(/The product \(hero\): a linen shirt/);
    expect(p).toMatch(/The product is the hero of this banner/);
    expect(p).not.toMatch(/instead of a product/);
  });
  it("쿠폰 줄이 둘이면 반반 틀의 글 칸에 쿠폰 카드 둘", () => {
    const p = fullPrompt({
      ...base,
      look: "wbsplit",
      texts: ["신규 회원 혜택", "3,000원 쿠폰", "10% 쿠폰", "온유 스토어"],
      situation: webEventHint("web-coupon"),
    });
    expect(p).toContain('Show "3,000원 쿠폰" and "10% 쿠폰" each on its own coupon card');
  });
  it("단추 모양은 사장님이 적은 단추 말이 있을 때만", () => {
    expect(fullPrompt({ ...sale, look: "wbside" })).toMatch(
      /No buttons, arrows or button-like shapes/,
    );
    const p = fullPrompt({ ...sale, look: "wbside", texts: [...sale.texts, "기획전 보러가기"] });
    expect(p).toContain('Draw "기획전 보러가기" as one small rounded button');
  });
  it("웹배너 이벤트 + 예전 가로 디자인(채움 칸)도 이벤트 줄을 쓰고 16:9 공통 줄은 그대로", () => {
    const p = fullPrompt({ ...sale, look: "block" });
    expect(p).toContain('The event benefit "전 상품 최대 30% 할인" is the hero');
    expect(p).toMatch(/Place the product and the text group side by side/);
    expect(p).not.toMatch(/The offer is the hero/);
  });
  it("혜택 숫자 줄은 판매가 · 정가 줄을 빼고 찾는다", () => {
    expect(benefitText(["린넨 셔츠", "29,900원", "적립 5%"], "29,900원")).toBe("적립 5%");
    expect(benefitText(["아메리카노 1+1"])).toBe("아메리카노 1+1");
    expect(benefitText(["봄 신상 입고"])).toBe("");
  });
  // 2026-12-01 팀장 "이번 시험 8장 안에 21:9 두세 장" (배민 가게 배너 1280×560 ≈ 2.3:1)
  // → 2026-12-01 대표 "추천대로" (올릴 곳 크기): 손님 경로에도 21:9
  it("21:9 는 손님 크기에도 있고, 가로 띠로 그린다", () => {
    expect(FULL_ASPECTS).toContain("21:9");
    const p = fullPrompt({ ...sale, aspect: "21:9", look: "wbside" });
    expect(p).toMatch(/very wide horizontal banner strip \(21:9\)/);
    expect(fullPrompt({ ...sale, aspect: "21:9", look: "block" })).toMatch(
      /Very wide strip format/,
    );
  });
  // 2026-12-01 시험 8장: 가게 이름 두 번 · 사진 속 손 · 탁자 · 캠페인 리본 모양
  it("웹배너 틀은 가게 이름 서명을 다시 넣지 않고, 사진이면 상품만, 리본은 나비 리본", () => {
    const p = fullPrompt({ ...sale, look: "wbcenter" });
    expect(p).not.toMatch(/once more as a small signature/);
    expect(p).toMatch(/the same product from another angle or a few of its real props/);
    expect(fullPrompt({ ...sale, look: "block" })).toMatch(/once more as a small signature/);
    expect(fullPrompt({ ...sale, look: "wbside", heroPhoto: true })).toMatch(
      /use only the product itself: leave out hands/,
    );
    expect(fullPrompt({ ...sale, look: "wbside" })).not.toMatch(/use only the product itself/);
  });
  it("늘릴 쪽이 있으면 그 가장자리를 비우는 줄 (가장자리 뚫기보다 이김)", () => {
    // 2026-12-01 PC 메인 실제 시험: "빈 바탕"을 연한 띠로 그림 → 같은 바탕이 끝까지 이어지고 띠 · 테두리 없음
    expect(fullPrompt({ ...sale, look: "wbside", aspect: "21:9", room: "x" })).toMatch(
      /left and right 10% of the banner empty: the very same background simply continues to the edge, with no separate band/,
    );
    expect(fullPrompt({ ...sale, look: "wbcenter", room: "y" })).toMatch(
      /top and bottom 8% empty: the very same background/,
    );
    expect(fullPrompt({ ...sale, look: "wbside" })).not.toMatch(/will later be extended/);
  });
  // 2026-12-01 대표 레퍼런스 10 · 11 "이런 게 웹배너 광고야": 3D 소품 없이 실물 사진이 품질 기준
  it("할인 크게 · 기획전 띠 · 배달앱 띠: 혜택 물건(3D) 없이 실물 사진, 틀마다 짜임", () => {
    const big = fullPrompt({ ...sale, look: "wbsale", subject: "skincare bottles" });
    expect(big).toMatch(/huge discount number/);
    expect(big).toMatch(/its digits extremely large/);
    // 2026-12-01 R2: "~20%" 를 "20~ %" 로 그림 → 물결표를 따로 짚지 않고 글자 순서 그대로
    expect(big).toMatch(/keeping every character of the line in its given order/);
    expect(big).not.toMatch(/leading ~/);
    expect(big).toMatch(/real product photography/);
    expect(big).not.toMatch(/instead of a product/);
    const week = fullPrompt({
      ...base,
      look: "wbweek",
      aspect: "21:9",
      texts: ["스킨케어 위크", "수분 앰플 50ml", "32,000원", "45,000원", "온유 뷰티"],
      price: "32,000원",
      was: "45,000원",
      situation: webEventHint("web-sale"),
    });
    expect(week).toMatch(/One soft pastel background color/);
    expect(week).toMatch(/strike-through/);
    expect(week).not.toMatch(/instead of a product/);
    const food = fullPrompt({
      ...base,
      look: "wbdeliver",
      subject: "spicy tteokbokki with fish cakes",
      texts: ["배달 주문 이벤트", "떡볶이 세트 3,000원 할인", "온기 분식"],
      situation: webEventHint("web-sale"),
    });
    expect(food).toMatch(/delivery-app shop banner/);
    expect(food).toMatch(/cropped by the bottom edge/);
    expect(food).toMatch(/not a 3D render, a plastic food model/);
    expect(food).toMatch(/Draw only the dish the texts are about/);
    expect(
      fullPrompt({
        ...base,
        look: "wbdeliver",
        subject: "tteokbokki",
        texts: ["떡볶이", "온기 분식"],
        heroPhoto: true,
      }),
    ).toMatch(/Show only the food that is in the given photo/);
  });
  // 2026-12-01 대표 "웹배너도 초기 포스터처럼 ppt 템플릿처럼 나오고 있어 — 디자인적 요소를 가미"
  it("모든 웹배너 틀에 디자인 손맛 줄 (평평한 슬라이드 금지 · 틀마다 다른 기법), 바탕은 평평한 한 색이 아님", () => {
    const craft: Record<string, RegExp> = {
      wbside: /podium or round plinth/,
      wbcenter: /different depths/,
      wbsplit: /large soft circle/,
      wbsale: /two-tone fill/,
      wbweek: /large soft circle in a lighter or deeper tint of the pastel/,
      wbdeliver: /soft spotlight falls on the dish/,
    };
    for (const [look, re] of Object.entries(craft)) {
      const p = fullPrompt({ ...sale, look: look as "wbside" });
      expect(p, look).toMatch(re);
      expect(p, look).toMatch(/never a flat presentation slide or a template/);
    }
    expect(fullPrompt({ ...sale, look: "wbside" })).toMatch(
      /never a flat fill: a soft tonal gradient/,
    );
  });
  // 2026-12-01 대표 레퍼런스 12 · 13 ("레퍼런스를 참고를 잘해 · 홍보물이랑 다를 거 없어")
  it("문양 바탕 · 사진 + 붓글씨 · 원형 사진 · 빛나는 숫자: 틀마다 짜임, 3D 혜택 물건 없음", () => {
    const want: Record<string, RegExp> = {
      wbmotif: /tone-on-tone traditional Korean or geometric pattern/,
      wbphoto: /brush-calligraphy style in white/,
      wbcircle: /cropped into circles of different sizes/,
      wbglow: /holographic or metallic gradient fill/,
    };
    for (const [look, re] of Object.entries(want)) {
      const p = fullPrompt({ ...sale, look: look as "wbside" });
      expect(p, look).toMatch(re);
      expect(p, look).not.toMatch(/instead of a product/);
      expect(p, look).toMatch(/never a flat presentation slide/);
    }
    expect(fullPrompt({ ...sale, look: "wbmotif" })).toMatch(
      /seal mark \(a plain stamp shape with no letters\)/,
    );
  });
  // 2026-12-01 시험 8장: 빛나는 숫자 작은 상품에 지어낸 상표 · 기획전 띠 가게 이름 자리
  it("빛나는 숫자의 상품은 상표 글씨 없이, 기획전 띠 가게 이름은 이름과 가격 사이에 두지 않음", () => {
    expect(fullPrompt({ ...sale, look: "wbglow" })).toMatch(/labels kept blank or abstract/);
    expect(fullPrompt({ ...sale, look: "wbweek" })).toMatch(
      /never between the product name and the price/,
    );
  });
  // P-030 레퍼런스 세트 (2026-12-01 대표 "웹배너 카드뉴스 레퍼런스 — 학습을 통해서 기능 구현", 근거 docs/design/web-banner-refs/README.md P-030 장)
  it("상품 종류를 알면 종류의 주인공 · 소품 · 색 · 글꼴 줄 (틀의 얼굴인 바탕 · 글꼴은 그대로)", () => {
    const beauty = fullPrompt({ ...sale, look: "wbside", subject: "수분크림" });
    expect(beauty).toMatch(/Beauty product: the bottles, tubes or jars/);
    expect(beauty).toMatch(/real natural props that show what is inside it/);
    expect(beauty).toMatch(/one soft pastel family/);
    expect(beauty).toMatch(
      /Typeface \(this overrides the typeface named above\): the headline in an extra-bold clean Korean gothic/,
    );
    // 문양 바탕은 주인공 줄만 (명조 · 낙관 · 문양 바탕이 틀의 얼굴)
    const motif = fullPrompt({ ...sale, look: "wbmotif", subject: "고추장" });
    expect(motif).toMatch(/Food product: real food photography/);
    expect(motif).not.toMatch(/Typeface \(this overrides/);
    expect(motif).not.toMatch(/Colors: warm and appetizing/);
    // 종류를 모르면 종류 줄 없음
    expect(fullPrompt({ ...sale, look: "wbside" })).not.toMatch(
      /Typeface \(this overrides|Beauty product|Fashion item/,
    );
  });
  it("패션은 모델 착용 사진 (사장님 사진이 없을 때만), 다른 사람은 없음", () => {
    const p = fullPrompt({
      ...base,
      look: "wbsplit",
      subject: "린넨 셔츠",
      texts: ["봄 신상 입고", "린넨 셔츠", "온유 스토어"],
      situation: webEventHint("web-new"),
    });
    expect(p).toMatch(/Fashion item: show it worn by one model/);
    expect(p).toMatch(/No other people besides the one model wearing the product/);
    const own = fullPrompt({
      ...base,
      look: "wbsplit",
      subject: "린넨 셔츠",
      texts: ["봄 신상 입고", "린넨 셔츠", "온유 스토어"],
      situation: webEventHint("web-new"),
      heroPhoto: true,
    });
    expect(own).not.toMatch(/worn by one model/);
    expect(own).toMatch(/Recreate THAT exact product/);
    expect(own).toMatch(/Colors: muted, refined fashion tones/);
  });
  it("식품은 음식 실사 줄 · 주문한 것만 (배달앱 띠가 아니어도)", () => {
    const p = fullPrompt({
      ...base,
      look: "wbside",
      subject: "떡볶이 밀키트",
      texts: ["첫 주문 쿠폰", "3,000원 쿠폰", "온기 분식"],
      situation: webEventHint("web-coupon"),
    });
    expect(p).toMatch(/Draw only the dish the texts are about/);
    expect(p).toMatch(/A cooked dish has nothing around it/);
  });
  it("세로 · 정사각이면 틀 줄의 왼쪽 · 오른쪽 자리를 바꾸는 줄, 가로는 없음", () => {
    expect(fullPrompt({ ...sale, look: "wbside", aspect: "4:5" })).toMatch(
      /Vertical format \(this overrides the left and right placement above\)/,
    );
    expect(fullPrompt({ ...sale, look: "wbcenter", aspect: "1:1" })).toMatch(/Square format/);
    expect(fullPrompt({ ...sale, look: "wbside" })).not.toMatch(/Vertical format|Square format/);
    expect(fullPrompt({ ...sale, look: "wbside", aspect: "21:9" })).not.toMatch(
      /Vertical format|Square format/,
    );
  });
  it("아치 · 형광펜 상자 · 유기 곡선을 틀 줄에서 뺌 (레퍼런스 X · 대표 아치 금지)", () => {
    for (const look of ["wbside", "wbsale", "wbweek"] as const)
      expect(fullPrompt({ ...sale, look }), look).not.toMatch(
        /\barch\b(?!-shaped)|organic blob|marker-like/,
      );
  });
  // P-030 시험 2026-12-01: P30-3 밀키트 상자 · 봉지에 가게 이름 세 번 + 지어낸 영문 · P30-2 패션 반반 "린넨" 밑 붓 밑줄
  it("상품 · 포장에는 글자 · 가게 이름을 찍지 않고, 패션은 틀의 강조 낱말 밑줄 · 색까지 끔", () => {
    for (const look of ["wbside", "wbcenter", "wbsplit", "wbsale", "wbmotif"] as const)
      expect(fullPrompt({ ...sale, look, subject: "떡볶이 밀키트" }), look).toMatch(
        /packages, boxes, pouches, bags and labels carry no readable words/,
      );
    const fashion = fullPrompt({
      ...base,
      look: "wbsplit",
      subject: "린넨 셔츠",
      texts: ["봄 신상 입고", "린넨 셔츠", "결 스튜디오"],
      situation: webEventHint("web-new"),
    });
    expect(fashion).toMatch(
      /overrides the typeface and any accent-word color, underline or highlight named above/,
    );
  });
  // P-030 2026-12-01 대표 레퍼런스 "요런 디자인은 못 따라 하나?"
  it("양쪽 글 + 가운데 상품: 진한 단색 · 기울인 상품 하나 · 줄마다 왼쪽 → 오른쪽으로 읽히는 두 열 · 가는 선, 종류의 파스텔 · 묶음 줄 없음", () => {
    const p = fullPrompt({ ...sale, look: "wbbridge", subject: "수분크림" });
    expect(p).toMatch(/one deep, rich solid color/);
    expect(p).toMatch(/tilted about 15 degrees/);
    expect(p).toMatch(
      /reading each row from left to right, top to bottom, gives the headline in its exact order/,
    );
    expect(p).toMatch(/sit at exactly the same height/);
    expect(p).toMatch(/Thin white horizontal lines, one per row/);
    expect(p).not.toMatch(/one soft pastel family|a small group of two or three/);
    expect(p).toMatch(/real product photography/);
  });
  // P-030 시험 B1 2026-12-01: 그림이 직접 쪼개니 머리글을 열에 넣고 "부드러운"을 되풀이 → 코드가 줄마다 왼쪽 · 오른쪽 조각을 정함
  it("양쪽 글 두 열은 코드가 쪼갠다: 제목 = 낱말 둘 이상 가장 긴 글, 한 글자 낱말은 이웃과, 줄마다 왼쪽 → 오른쪽", () => {
    expect(bridgeRows(["시그니처 메뉴", "부드러운 라떼 한 잔의 여유", "마루 커피"])).toEqual({
      headline: "부드러운 라떼 한 잔의 여유",
      rows: [
        ["부드러운", "라떼"],
        ["한 잔의", "여유"],
      ],
    });
    expect(
      bridgeRows(["브랜드데이", "매일 아침 갓 간 커피 향", "3월 15일 하루", "마루 키친"])?.rows,
    ).toEqual([
      ["매일", "아침"],
      ["갓 간", "커피 향"],
    ]);
    // 홀수 조각은 짧은 이웃끼리 합쳐 빈칸을 없앰 (시험 B3: 빈 오른쪽 칸에 상품 이름 "세럼"을 지어 넣음)
    expect(bridgeRows(["신제품 출시", "피부에 닿는 첫 비타민", "온유 뷰티"])?.rows).toEqual([
      ["피부에 닿는", "첫 비타민"],
    ]);
    for (const t of ["하나 둘 셋 넷 다섯", "봄 햇살 가득한 오후 세 시의 커피"])
      for (const [l, r] of bridgeRows([t])?.rows ?? []) expect(l && r, t).toBeTruthy();
    expect(bridgeRows(["가 나 다 라 마 바 사 아 자 차 카 타"])?.rows.length).toBeLessThanOrEqual(3);
    expect(bridgeRows(["세일"])).toBeUndefined();
    const p = fullPrompt({
      ...base,
      look: "wbbridge",
      subject: "카페 라떼",
      texts: ["시그니처 메뉴", "부드러운 라떼 한 잔의 여유", "마루 커피"],
      situation: webEventHint("web-new"),
    });
    expect(p).toContain(
      'row 1: left "부드러운", right "라떼"; row 2: left "한 잔의", right "여유"',
    );
    expect(p).toMatch(
      /never put the label, the store name, the product's name or any other word there, and never repeat a piece/,
    );
    expect(p).toMatch(/the product never covers or touches any letter/);
    expect(p).toMatch(/The store name exactly once, small at the top-left/);
  });
});
