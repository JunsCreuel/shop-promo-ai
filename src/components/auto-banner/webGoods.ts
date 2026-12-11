import type { IndustryId } from "./brief";
import type { WebLook } from "./webEvents";

/**
 * 웹배너 상품 종류 (P-030, 2026-12-01 대표 웹배너 · 카드뉴스 레퍼런스 세트 — "포스터는 상용화 수준인데 웹배너는 왜 이래?"의 원인 하나 "상품 종류 지식 없음").
 * 사장님이 적은 상품(문답 "어떤 상품을 파세요?" · 분석의 주인공 설명)에서 낱말로 가린다. 짐작이라 못 가리면 undefined (종류 규칙 없이 그림).
 * 다섯 종류 = 레퍼런스 웹배너 203장(품질 상 · 중상, 만들지 말 것 X 뺌)에서 많은 순: 뷰티 · 패션 · 카페 · 식품, 생활 · 전자는 적어서 W1 기본형으로 묶음.
 * 종류마다 그리는 법 = lib/auto/webBanner.ts GOODS (서버), 근거 = docs/design/web-banner-refs/README.md "P-030 레퍼런스 세트" 장.
 * 손님 화면 · 서버가 같이 쓴다 (순수 함수).
 */
export const WEB_GOODS = ["fashion", "beauty", "food", "cafe", "living"] as const;
export type WebGoods = (typeof WEB_GOODS)[number];

/**
 * 먼저 맞는 것 — 카페가 식품 · 뷰티보다 앞 ("아이스크림" · "생크림 케이크"가 뷰티 "크림"으로, "컵케이크"가 생활 "컵"으로 가지 않게).
 * 맨 앞은 커피 도구 · 잔 ("핸드 커피 그라인더" · "머그컵"은 커피가 들어 있어도 파는 것은 생활용품)
 */
const WORDS: readonly [WebGoods, RegExp][] = [
  [
    "living",
    /그라인더|머그|텀블러|드리퍼|커피\s*포트|\b(?:grinders?|mugs?|tumblers?|drippers?|kettles?)\b/i,
  ],
  [
    "cafe",
    /커피|아메리카노|라떼|카페|에이드|스무디|음료|주스|밀크티|홍차|녹차|말차|원두|드립백|빵|베이글|크루아상|스콘|케이크|마카롱|쿠키|디저트|도넛|와플|크로플|빙수|아이스크림|젤라또|생크림|베이커리|\b(?:coffee|latte|espresso|americano|tea|drinks?|beverages?|bread|bakery|cakes?|desserts?|pastry|pastries|cookies?|croissants?|bagels?|donuts?|ice\s*creams?|gelato)\b/i,
  ],
  [
    "food",
    /떡볶이|김밥|순대|튀김|라면|라멘|우동|국밥|국수|냉면|마라탕|짜장|짬뽕|탕수육|닭갈비|찜닭|치킨|피자|버거|족발|보쌈|돈가스|돈까스|초밥|삼겹살|갈비|곱창|샐러드|샌드위치|도시락|밀키트|반찬|김치|장아찌|젓갈|고추장|된장|간장|참기름|들기름|꿀|견과|아몬드|호두|과일|사과|딸기|귤|한라봉|포도|복숭아|수박|망고|고기|한우|한돈|닭가슴살|정육|수산|생선|연어|새우|쌀|잡곡|떡|한과|홍삼|식품|\b(?:food|dish|meal|snacks?|fruits?|meat|kimchi|noodles?|soup|chicken|pizza|burger)\b/i,
  ],
  [
    "beauty",
    /화장품|스킨케어|크림|세럼|앰플|에센스|토너|스킨|로션|클렌징|클렌저|선크림|선케어|자외선|쿠션(?!\s*커버)|파운데이션|립스틱|립밤|립글로스|틴트|아이섀도|마스카라|마스크팩|시트\s*마스크|샴푸|트리트먼트|헤어\s*오일|바디\s*(?:로션|워시|오일)|향수|퍼퓸|매니큐어|\b(?:cosmetics?|skin\s*care|serums?|creams?|lotions?|toners?|ampoules?|essences?|cleansers?|shampoos?|perfumes?|lipsticks?)\b/i,
  ],
  [
    "fashion",
    /옷|의류|패션|원피스|니트|가디건|티셔츠|맨투맨|후드|셔츠|블라우스|바지|팬츠|청바지|데님|슬랙스|스커트|치마|코트|자켓|재킷|점퍼|패딩|정장|수영복|잠옷|속옷|양말|신발|운동화|스니커즈|구두|샌들|슬리퍼|부츠|가방|백팩|지갑|모자|비니|머플러|스카프|벨트|주얼리|목걸이|반지|귀걸이|팔찌|선글라스|액세서리|악세사리|\b(?:dress(?:es)?|shirts?|t-shirts?|jackets?|coats?|pants|jeans|skirts?|knitwear|shoes|sneakers?|bags?|hats?|jewelry|necklaces?|fashion|apparel|clothing)\b/i,
  ],
  [
    "living",
    /생활|리빙|주방|키친|그릇|접시|컵|머그|텀블러|수저|냄비|프라이팬|도마|그라인더|수건|타월|침구|이불|베개|러그|커튼|가구|의자|책상|조명|램프|캔들|향초|디퓨저|방향제|세제|수납|정리함|화분|문구|다이어리|장난감|반려|사료|전자|가전|이어폰|헤드폰|스피커|충전기|케이블|보조\s*배터리|키보드|마우스|폰\s*케이스|노트북|태블릿|카메라|선풍기|가습기|청소기|드라이기|\b(?:grinders?|mugs?|cups?|towels?|lamps?|candles?|diffusers?|furniture|chairs?|speakers?|earphones?|headphones?|chargers?|keyboards?|camera)\b/i,
  ],
];

/** 가게 탭 업종으로 짐작 (상품 낱말이 없을 때만) */
const BY_INDUSTRY: Partial<Record<IndustryId, WebGoods>> = {
  food: "food",
  cafe: "cafe",
  skin: "beauty",
  hair: "beauty",
  nail: "beauty",
};

/** 상품 종류: 상품 글(먼저) → 넣을 글 → 업종. 못 가리면 undefined */
export function webGoodsKind(
  subject: string,
  texts: readonly string[] = [],
  industryId?: string,
): WebGoods | undefined {
  for (const text of [subject, texts.join(" ")]) {
    const hit = WORDS.find(([, re]) => re.test(text))?.[0];
    if (hit) return hit;
  }
  return BY_INDUSTRY[industryId as IndustryId];
}

/**
 * 알아서 고를 때 이 종류에 안 맞는 틀 (레퍼런스 분포): 문양 바탕(전통 문양 · 낙관) · 사진 + 붓글씨 · 원형 사진(어두운 돌판) · 배달앱 띠는 음식 짜임
 * — 패션 · 뷰티 · 생활에 붙으면 상품과 따로 놂. 손님이 직접 고르면 그대로 그린다.
 */
export const GOODS_AVOID: Readonly<Record<WebGoods, readonly WebLook[]>> = {
  fashion: ["wbmotif", "wbphoto", "wbcircle", "wbdeliver", "wbglow", "wbbridge"],
  beauty: ["wbmotif", "wbphoto", "wbcircle", "wbdeliver"],
  living: ["wbmotif", "wbphoto", "wbcircle", "wbdeliver"],
  cafe: ["wbmotif"],
  food: [],
};
/**
 * 사장님 상품 사진이 있을 때만 알아서 둘째 칸에 넣는 틀 (P-030 2026-12-01 대표 레퍼런스 "요런 디자인은 못 따라 하나?" → 팀장 "병 · 용기 상품에 잘 맞음"):
 * 양쪽 글 + 가운데 상품 — 상품 한 개 누끼가 주인공이라 실제 상품 사진이 있어야 산다
 */
export const PHOTO_BRIDGE_GOODS: readonly WebGoods[] = ["beauty", "food", "living", "cafe"];
/** 이 종류에 먼저 쓸 틀 (레퍼런스: 패션 = W2 반분할 · 뷰티 = W1 단색 + 누끼 · 식품 = 사진 가득 · 카페 = W1 음료 나란히 · 생활 = W1) */
export const GOODS_PREFER: Readonly<Record<WebGoods, readonly WebLook[]>> = {
  fashion: ["wbsplit", "wbside", "wbcenter"],
  beauty: ["wbside", "wbweek", "wbsale"],
  food: ["wbphoto", "wbmotif", "wbcircle", "wbside"],
  cafe: ["wbside", "wbcenter", "wbcircle"],
  living: ["wbside", "wbsale", "wbcenter"],
};
