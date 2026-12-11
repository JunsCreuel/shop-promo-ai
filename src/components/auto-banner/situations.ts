import type { IndustryId } from "./brief";
import type { CustomerLook } from "./fullEngine";
import type { Purpose } from "./options";

/**
 * 상황별 홍보물 (2026-11-20 사용자 "물건 고르듯 디자인을 고르기보다, 사장님의 니즈 — 병원 질환 안내 · 식당 신메뉴 할인 · 미용실 새 디자이너 소개 —
 * 각 상황에 맞게 세련되게"). 표 = docs/agents/situations.md (사용자 확정: 사람 소개는 사진 필수 · 약·주류·병원 할인 상황은 뺌).
 * 화면·서버가 같이 쓴다 (순수 값만). 상황을 더할 때는 바꾸지 말고 더한다 (id 는 저장된 디자인이 가리킴).
 *
 * hero = 그림에서 무엇이 주인공인지: product 상품·메뉴·시술 결과 / number 가격·할인 숫자 / person 사장님이 올린 사진 속 사람 / info 안내 글.
 * looks = 디자인을 안 고르면 그리는 넷 (지금 손님 디자인 10가지 안에서. 프로필형·안내형 짜임은 ④단계에서 더함).
 * purpose = 예전 "알릴 것" 묶음 (분석 지시문·예전 디자인과 이어지게).
 */
export type SituationHero = "product" | "number" | "person" | "info";
export type Situation = {
  id: string;
  industry: IndustryId;
  label: string;
  hero: SituationHero;
  looks: readonly [CustomerLook, CustomerLook, CustomerLook, CustomerLook];
  purpose: Purpose;
  /** 사람 소개: 사장님 사진이 없으면 만들지 않는다 (지어낸 얼굴로 실제 사람을 소개하지 않게) */
  photoRequired?: boolean;
  /**
   * 한 번 만들기에 그리는 장수 = 원가 (2026-11-20 사용자 "원가도 같이 정해"): 안내문(휴무·시간표·가격표·진료 시간·오시는 길·셔틀·배달·배송)은
   * 디자인을 고르는 일보다 정보를 정확히 전하는 일이라 2장(크레딧 fullNotice), 나머지는 4장(full). 무료 체험은 어느 상황이든 2장.
   */
  renders: 2 | 4;
};

/** 2장으로 만드는 안내문 상황 (situation key) */
export const NOTICE_KEYS: ReadonlySet<string> = new Set([
  "holiday",
  "timetable",
  "price",
  "hours",
  "parking",
  "shuttle",
  "delivery",
  "shipping",
]);

type Row = [
  key: string,
  label: string,
  hero: SituationHero,
  looks: Situation["looks"],
  purpose: Purpose,
];

const PERSON: Situation["looks"] = ["bleed", "arch", "minimal", "studio"];
// 2026-11-20 예시 그림 시험: 휴무 안내가 손글씨 메모로 두 번 다 글자 검사에서 떨어짐 → 미니멀을 앞으로
const NOTICE: Situation["looks"] = ["minimal", "annotate", "block", "retro"];
// 2026-11-22 레퍼런스 기법: 휴무·영업시간은 날짜가 주인공 (SC-21·SC-25, MD-02) — 안내 상황은 앞 두 장만 그림
const HOLIDAY: Situation["looks"] = ["minimal", "datebig", "annotate", "block"];
const NUMBER: Situation["looks"] = ["block", "sticker", "retro", "studio"];
// 2026-11-22 밤샘 리서치 업종 규칙: 피부는 레트로·반복 패턴·듀오톤, 헤어는 반복 패턴·듀오톤·컬러 블록을 피한다 (fullEngine INDUSTRY_AVOID)
// 2026-11-24 헬스·피부의 가격·회원권·첫 방문 = 상업 레이아웃(모델 크게 · 체크·가격 줄 · 정보 패널 · 사진 + 강조 띠, 사용자 레퍼런스 짜임)
// 2026-11-24 사용자 "코드 디자인은 빼고 모든 업종 전체 렌더" → 가격·회원권 상황은 정보 패널(전체 렌더)이 맨 앞
const HAIR_NOTICE: Situation["looks"] = ["infopanel", "minimal", "annotate", "arch"];
// 2026-11-22 사용자 "매거진 커버는 헤어·피부에 어울리지 않는다" → 피부·헤어 사람 소개는 매거진 커버 대신 손글씨 메모
const BEAUTY_PERSON: Situation["looks"] = ["bleed", "serif", "arch", "minimal"];

const TABLE: Record<IndustryId, Row[]> = {
  skin: [
    // 2026-12-04 에스테틱 레퍼런스 세트 (대표 "디자인 세트 세팅해"): 할인 = 인물 + 가격 카드, 새 관리 = 관리 장면, 가격표 = 인물 가격표, 오픈 = 여백 안내
    ["new", "신규 관리 출시", "product", ["estcare", "estface", "eststill", "estcard"], "event"],
    // 2026-12-08 대표 "버튼 대신 문답": 할인만 말한 글이 맞는 홍보가 없어 "신규 관리 출시"로 잡히던 것 — 그냥 할인
    ["sale", "관리 할인", "number", ["estcard", "estface", "estprice", "estcare"], "event"],
    [
      "welcome",
      "첫 방문 할인",
      "number",
      ["estcard", "estface", "estcare", "promolist"],
      "welcome",
    ],
    ["season", "시즌 관리", "product", ["eststill", "estcare", "estface", "estcard"], "event"],
    [
      "membership",
      "회원권·패키지",
      "number",
      ["estcard", "estprice", "promolist", "estcare"],
      "membership",
    ],
    ["price", "관리 가격표", "info", ["estprice", "estcard", "estcare", "promolist"], "price"],
    // 2026-11-20 늘림 (situations.md 5장)
    ["staff", "관리사 소개", "person", BEAUTY_PERSON, "open"],
    ["tip", "정보 안내", "info", ["estquiet", "eststill", "minimal", "arch"], "event"],
    ["holiday", "휴무 안내", "info", ["estquiet", "eststill", "minimal", "arch"], "holiday"],
    ["move", "오픈·이전 안내", "number", ["estquiet", "estcare", "eststill", "estface"], "open"],
    [
      "anniversary",
      "기념일 이벤트",
      "number",
      ["eststill", "estcard", "estface", "estcare"],
      "event",
    ],
  ],
  nail: [
    ["art", "이달의 아트", "product", ["macro", "arch", "studio", "bleed"], "event"],
    ["sale", "시술 할인", "number", ["block", "sticker", "retro", "studio"], "event"],
    ["welcome", "첫 방문 할인", "number", ["sticker", "block", "minimal", "studio"], "welcome"],
    ["staff", "새 디자이너 소개", "person", PERSON, "open"],
    ["price", "가격표", "info", ["infopanel", "minimal", "annotate", "arch"], "price"],
    ["season", "시즌 컬러 출시", "product", ["macro", "serif", "arch", "scrapbook"], "event"],
    ["membership", "정액권", "number", ["infopanel", "block", "retro", "minimal"], "membership"],
    ["holiday", "휴무 안내", "info", HOLIDAY, "holiday"],
    ["move", "오픈·이전 안내", "number", NUMBER, "open"],
  ],
  hair: [
    ["staff", "새 디자이너 소개", "person", BEAUTY_PERSON, "open"],
    ["sale", "펌·염색 할인", "number", ["infopanel", "serif", "sticker", "bleed"], "event"],
    ["new", "신규 시술", "product", ["serif", "bleed", "mono", "annotate"], "event"],
    ["welcome", "첫 방문 할인", "number", ["sticker", "annotate", "minimal", "bleed"], "welcome"],
    [
      "holiday",
      "휴무·영업시간 안내",
      "info",
      ["minimal", "datebig", "annotate", "arch"],
      "holiday",
    ],
    ["season", "시즌 스타일 제안", "product", ["serif", "triptych", "bleed", "mono"], "event"],
    ["membership", "정액권", "number", ["infopanel", "arch", "retro", "minimal"], "membership"],
    ["price", "가격표", "info", HAIR_NOTICE, "price"],
    ["move", "오픈·이전 안내", "number", ["arch", "sticker", "retro", "minimal"], "open"],
  ],
  food: [
    ["new", "신메뉴 출시", "product", ["studio", "bleed", "brushv", "darktable"], "event"],
    ["sale", "신메뉴 할인", "number", ["block", "glyph", "sticker", "retro"], "event"],
    ["lunch", "점심 특선·세트", "product", ["retro", "glyph", "block", "darktable"], "price"],
    ["group", "단체·회식 예약", "info", ["callout", "retro", "bleed", "annotate"], "event"],
    ["open", "오픈 안내", "number", ["glyph", "block", "popcollage", "retro"], "open"],
    ["season", "시즌 한정 메뉴", "product", ["darktable", "brushv", "bleed", "studio"], "event"],
    ["delivery", "배달·포장 안내", "info", ["annotate", "block", "minimal", "retro"], "event"],
    ["price", "메뉴판·가격표", "info", ["callout", "retro", "minimal", "block"], "price"],
    // 2026-12-04 카드뉴스 · 블로그에서 이어 온 정보 이야기 (파는 질문이 나왔음)
    ["tip", "정보 안내", "info", ["minimal", "annotate", "callout", "block"], "event"],
    ["holiday", "휴무 안내", "info", HOLIDAY, "holiday"],
  ],
  cafe: [
    ["new", "신메뉴·시즌 음료", "product", ["studio", "macro", "serif", "minimal"], "event"],
    ["limited", "한정 디저트", "product", ["macro", "minimal", "scrapbook", "serif"], "event"],
    ["sale", "할인·1+1", "number", ["popcollage", "sticker", "block", "diner"], "event"],
    ["open", "오픈 안내", "number", ["block", "diner", "riso", "studio"], "open"],
    ["order", "단체 주문·케이크 예약", "info", ["annotate", "minimal", "arch", "block"], "price"],
    ["goods", "원두·굿즈 판매", "product", ["riso", "bleed", "macro", "minimal"], "event"],
    ["stamp", "스탬프·적립 안내", "number", ["sticker", "block", "minimal", "retro"], "membership"],
    ["price", "메뉴판·가격표", "info", ["callout", "minimal", "retro", "block"], "price"],
    ["tip", "정보 안내", "info", ["minimal", "annotate", "callout", "riso"], "event"],
    ["holiday", "휴무 안내", "info", HOLIDAY, "holiday"],
  ],
  fitness: [
    [
      "membership",
      "회원권 할인",
      "number",
      ["promohero", "promolist", "infopanel", "promoband"],
      "membership",
    ],
    // 2026-11-22 헬스·필라테스 규칙: 레트로·아치는 쓰지 않음 (레퍼런스 SC-16 · 업종 목록)
    ["staff", "새 강사·트레이너 소개", "person", ["bleed", "serif", "minimal", "studio"], "open"],
    ["class", "신규 수업 개설", "info", ["bodycrop", "bleed", "mono", "datebig"], "event"],
    [
      "trial",
      "체험 수업",
      "number",
      ["promoband", "promohero", "bodycrop", "infopanel"],
      "welcome",
    ],
    ["timetable", "시간표", "info", ["minimal", "block", "annotate", "datebig"], "price"],
    ["pt", "PT 할인", "number", ["promohero", "promoband", "infopanel", "promolist"], "event"],
    [
      "challenge",
      "챌린지·이벤트 모집",
      "info",
      ["promohero", "promoband", "block", "bodycrop"],
      "event",
    ],
    ["tip", "정보 안내", "info", ["minimal", "block", "infopanel", "bodycrop"], "event"],
    ["holiday", "휴무 안내", "info", HOLIDAY, "holiday"],
    ["move", "오픈·이전 안내", "number", ["block", "sticker", "studio", "serif"], "open"],
  ],
  // 의료 업종군 = 의료 디자인만 (2026-11-20 P-029 사용자 "병원·약국은 아예 다른 분야")
  // 2026-12-04 대표 "병원에서 주차안내를 위해 포스터를 돌릴까 · 병원 마케팅 담당자라 생각하고": 시술 · 진료 홍보가 먼저
  clinic: [
    [
      "treatment",
      "시술·진료 홍보",
      "product",
      ["medface", "medchart", "medframe", "medmodel"],
      "event",
    ],
    [
      "condition",
      "질환·증상 안내",
      "info",
      ["medchart", "medgrid", "medmodel", "mednotice"],
      "event",
    ],
    [
      "hours",
      "진료 과목·시간 안내",
      "info",
      ["medgrid", "medmodel", "medchart", "mednotice"],
      "price",
    ],
    [
      "staff",
      "새 원장·의료진 소개",
      "person",
      ["medprofile", "medmodel", "medchart", "medgrid"],
      "open",
    ],
    [
      "holiday",
      "휴진·진료 시간 변경",
      "info",
      ["mednotice", "medmodel", "medchart", "medgrid"],
      "holiday",
    ],
    ["open", "개원 안내", "info", ["medmodel", "medchart", "medgrid", "mednotice"], "open"],
    ["checkup", "건강검진 안내", "info", ["medmodel", "medgrid", "medchart", "mednotice"], "event"],
    ["vaccine", "예방접종 안내", "info", ["medmodel", "medchart", "medgrid", "mednotice"], "event"],
    [
      "parking",
      "오시는 길·주차 안내",
      "info",
      ["medchart", "medgrid", "medmodel", "mednotice"],
      "holiday",
    ],
  ],
  academy: [
    ["course", "신학기·방학 특강 모집", "info", ["glyph", "block", "datebig", "annotate"], "event"],
    ["session", "설명회 안내", "info", ["datebig", "minimal", "block", "annotate"], "event"],
    ["staff", "강사 소개", "person", PERSON, "open"],
    ["trial", "체험·무료 상담", "number", ["sticker", "block", "annotate", "minimal"], "welcome"],
    ["timetable", "시간표·수강료표", "info", ["minimal", "block", "annotate", "retro"], "price"],
    ["holiday", "휴원 안내", "info", HOLIDAY, "holiday"],
    ["move", "개원·이전 안내", "number", NUMBER, "open"],
    ["consult", "상담 주간", "info", ["datebig", "block", "annotate", "minimal"], "event"],
    ["shuttle", "셔틀 운행 안내", "info", ["block", "minimal", "annotate", "retro"], "event"],
  ],
  store: [
    ["new", "신상품 입고", "product", ["serif", "bleed", "macro", "minimal"], "event"],
    ["sale", "시즌 세일", "number", ["block", "popcollage", "sticker", "serif"], "event"],
    ["occasion", "기념일 예약", "product", ["serif", "arch", "riso", "annotate"], "event"],
    ["open", "오픈 안내", "number", ["block", "sticker", "minimal", "studio"], "open"],
    ["holiday", "휴무 안내", "info", HOLIDAY, "holiday"],
    ["class", "원데이 클래스 모집", "info", ["datebig", "bleed", "riso", "annotate"], "event"],
    ["shipping", "포장·배송 안내", "info", ["annotate", "minimal", "block", "arch"], "event"],
    [
      "membership",
      "적립·회원 혜택",
      "number",
      ["sticker", "block", "retro", "minimal"],
      "membership",
    ],
    ["price", "가격표", "info", NOTICE, "price"],
  ],
  etc: [
    ["open", "오픈", "number", ["block", "retro", "sticker", "studio"], "open"],
    ["event", "할인 행사", "number", ["block", "sticker", "retro", "studio"], "event"],
    ["welcome", "첫 방문 혜택", "number", ["sticker", "block", "minimal", "studio"], "welcome"],
    ["price", "가격표", "info", NOTICE, "price"],
    ["holiday", "휴무 안내", "info", HOLIDAY, "holiday"],
    ["membership", "회원권", "number", ["block", "retro", "minimal", "sticker"], "membership"],
    ["staff", "사람 소개", "person", PERSON, "open"],
    ["notice", "안내문", "info", NOTICE, "event"],
    ["move", "이전 안내", "info", ["block", "minimal", "annotate", "retro"], "open"],
    ["course", "모집 안내", "info", ["block", "annotate", "retro", "minimal"], "event"],
  ],
};

/**
 * 매거진 커버(큰 배경 영문)는 카페에만 (2026-11-25 사용자 "CHICKEN 같은 장식 영문은 기본으로 빼, 백그라운드 매거진은 카페에 어울리는 기법").
 * 표는 그대로 두고, 카페가 아닌 업종의 상황에서는 그 업종에 어울리는 다른 디자인으로 바꾼다 (fullEngine INDUSTRY_LOOKS 안에서).
 */
const STUDIO_SWAP: Partial<Record<IndustryId, readonly CustomerLook[]>> = {
  food: ["darktable", "bleed", "brushv", "minimal", "block", "glyph"],
  fitness: ["bleed", "minimal", "serif", "block"],
  nail: ["bleed", "macro", "serif", "arch"],
  hair: ["bleed", "serif", "minimal", "arch"],
  store: ["bleed", "serif", "minimal", "block"],
  academy: ["glyph", "mono", "minimal", "block"],
};
function withoutStudio(industry: IndustryId, looks: Situation["looks"]): Situation["looks"] {
  const swap = STUDIO_SWAP[industry];
  if (!swap || !looks.includes("studio")) return looks;
  const pick = swap.find((l) => !looks.includes(l)) ?? looks[0];
  return looks.map((l) => (l === "studio" ? pick : l)) as unknown as Situation["looks"];
}

export const SITUATIONS: readonly Situation[] = (Object.keys(TABLE) as IndustryId[]).flatMap(
  (industry) =>
    TABLE[industry].map(([key, label, hero, looks, purpose]) => ({
      id: `${industry}-${key}`,
      industry,
      label,
      hero,
      looks: withoutStudio(industry, looks),
      purpose,
      ...(hero === "person" ? { photoRequired: true } : {}),
      renders: NOTICE_KEYS.has(key) ? 2 : 4,
    })),
);

/**
 * 손님에게 닫은 상황 (표·칸은 그대로 두고 고르는 목록에서만 뺌, 예전 디자인 다시 열기는 그대로).
 * 병원: 개원 · 건강검진 · 예방접종은 2026-12-04 대표 "2번 진행해"로 엶 (예전 2026-11-22 결정은 진료 시간·휴진·의료진·오시는 길만). 질환·증상 안내는 효과 문구 위험이라 닫음.
 * 오시는 길·주차 안내는 2026-12-04 대표 "병원에서 주차안내를 위해 포스터를 돌릴까"로 닫음 (시술·진료 홍보를 엶).
 */
export const CLOSED_SITUATIONS: ReadonlySet<string> = new Set([
  "clinic-condition",
  "clinic-parking",
]);
/** 그 업종에서 손님이 고르는 상황 (닫은 상황 뺌) */
export function situationsFor(industry: IndustryId | ""): Situation[] {
  return SITUATIONS.filter(
    (s) => s.industry === (industry || "etc") && !CLOSED_SITUATIONS.has(s.id),
  );
}
export function situationById(id: string | undefined): Situation | undefined {
  return id ? SITUATIONS.find((s) => s.id === id) : undefined;
}

/** 상황을 먼저 고르면 골라 두는 상품 (만들기 화면에서 바로 만드는 넷만: 메뉴판·쿠폰·블로그 사진은 다른 화면으로 가서 추천하지 않음) */
export type SituationGoods = "a2" | "a4" | "web" | "sns";
/**
 * 상황 → 어울리는 상품 하나 (2026-11-26 대표 승인 "상황 먼저", P-013 묶음 D · create-flow-audit 4-2). 손님 화면에서만 쓴다 (서버는 읽지 않음).
 * 가게에 붙이는 안내(신메뉴·휴무·점심·가격표)는 포스터, 오픈·배달·이전처럼 돌리는 것은 전단지, 매주 올리는 할인·음료·수업은 인스타 피드.
 * 없으면 포스터. 상품 "메뉴판"(따로 만드는 화면)은 "메뉴판·가격표" 상황에서 "다른 것으로"를 눌러야 보인다 (상황과 겹치지 않게).
 */
const SITUATION_GOODS: Readonly<Record<string, SituationGoods>> = {
  "food-sale": "sns",
  "food-open": "a4",
  "food-delivery": "a4",
  "cafe-new": "sns",
  "cafe-limited": "sns",
  "cafe-sale": "sns",
  "cafe-open": "a4",
  "cafe-goods": "sns",
  "fitness-membership": "sns",
  "fitness-staff": "sns",
  "fitness-class": "sns",
  "fitness-trial": "sns",
  "fitness-pt": "sns",
  "fitness-challenge": "sns",
  "fitness-move": "a4",
};
export function situationGoods(id: string | undefined): SituationGoods {
  return (id && SITUATION_GOODS[id]) || "a2";
}

/**
 * 상황에 맞는 칸만 (2026-11-20 사용자 선택 C-2 "상황을 골라도 아래 칸이 그대로 — 디자이너를 소개하는데 메뉴·가격 칸이 나온다").
 * menus = 메뉴·가격 칸 이름 (null 이면 숨김) · offer = 혜택·기간 칸 · extras = 그 상황에만 있는 짧은 칸 (Brief.extra[key]).
 * 숨긴 칸에 예전에 적은 값은 분석 AI 에게 보내지 않는다 (brief.ts shopForForm).
 */
export type SituationExtra = {
  key: string;
  label: string;
  placeholder: string;
  required?: boolean;
  /** 줄 수 (있으면 여러 줄 칸) */ lines?: number;
  /** 날짜를 적는 칸 (예시 날짜와 겹치는지 볼 때, exampleDateClash) */ date?: true;
};
export type SituationForm = { menus: string | null; offer: boolean; extras: SituationExtra[] };

const MENU_LABEL: Record<IndustryId, string> = {
  skin: "관리·가격",
  nail: "시술·가격",
  hair: "시술·가격",
  food: "메뉴·가격",
  cafe: "메뉴·가격",
  fitness: "수업·가격",
  clinic: "메뉴·가격",
  academy: "강좌·수강료",
  store: "상품·가격",
  etc: "메뉴·가격",
};
const BEST_LABEL: Partial<Record<IndustryId, string>> = {
  nail: "잘하는 시술",
  hair: "잘하는 시술",
  fitness: "맡는 수업",
  academy: "과목",
  clinic: "전문 분야",
};

const X = {
  name: { key: "name", label: "이름", placeholder: "예) 김하늘", required: true },
  career: { key: "career", label: "경력·자격", placeholder: "예) 경력 8년" },
  best: { key: "best", label: "잘하는 것", placeholder: "예) 레이어드 컷, 뿌리 염색" },
  off: {
    key: "off",
    label: "쉬는 날",
    placeholder: "예) 12월 24일(수) ~ 26일(금)",
    required: true,
    date: true,
  },
  reopen: { key: "reopen", label: "다시 여는 날", placeholder: "예) 12월 27일(토)", date: true },
  reason: { key: "reason", label: "사유", placeholder: "예) 내부 공사" },
  condition: {
    key: "condition",
    label: "질환·증상 이름",
    placeholder: "예) 역류성 식도염",
    required: true,
  },
  treatment: {
    key: "treatment",
    label: "시술·진료 이름",
    placeholder: "예) 초음파 리프팅",
    required: true,
  },
  areas: {
    key: "areas",
    label: "부위·특징 (줄마다 하나, 3개까지)",
    placeholder: "예) 눈가\n볼\n턱선",
    lines: 3,
  },
  symptoms: {
    key: "symptoms",
    label: "증상 (줄마다 하나, 3개까지)",
    placeholder: "예) 속쓰림\n신물이 올라옴\n잦은 트림",
    lines: 3,
  },
  dept: { key: "dept", label: "진료 과목", placeholder: "예) 내과 · 위내시경" },
  hours: {
    key: "hours",
    label: "진료 시간",
    placeholder: "예) 평일 9:00~18:00\n토 9:00~13:00",
    lines: 3,
  },
  openDate: {
    key: "openDate",
    label: "오픈 날짜",
    placeholder: "예) 12월 1일(월)",
    required: true,
    date: true,
  },
  when: {
    key: "when",
    label: "일시",
    placeholder: "예) 12월 6일(토) 오후 2시",
    required: true,
    date: true,
  },
  place: { key: "place", label: "장소", placeholder: "예) 2층 세미나실" },
  how: { key: "how", label: "신청·예약 방법", placeholder: "예) 전화 · 네이버 예약" },
  target: { key: "target", label: "대상", placeholder: "예) 초등 5~6학년" },
  schedule: {
    key: "schedule",
    label: "요일·시간",
    placeholder: "예) 월수금 19:00 필라테스\n화목 20:00 요가",
    lines: 4,
    required: true,
  },
  deadline: { key: "deadline", label: "예약 마감", placeholder: "예) 5월 6일까지", date: true },
  people: { key: "people", label: "인원", placeholder: "예) 10~30명" },
  // 2026-11-20 상황 늘리기
  moveDate: {
    key: "moveDate",
    label: "날짜",
    placeholder: "예) 12월 1일(월)",
    required: true,
    date: true,
  },
  newAddress: { key: "newAddress", label: "새 주소", placeholder: "예) 강남구 테헤란로 12, 2층" },
  order: {
    key: "order",
    label: "주문 방법",
    placeholder: "예) 전화 · 배달앱 · 네이버 주문",
    required: true,
  },
  area: { key: "area", label: "배달·배송 지역", placeholder: "예) 반경 3km" },
  orderTime: { key: "orderTime", label: "주문 시간", placeholder: "예) 오전 11시 ~ 밤 9시" },
  checkup: {
    key: "checkup",
    label: "검진 항목",
    placeholder: "예) 국가 건강검진 · 위내시경",
    required: true,
  },
  vaccine: { key: "vaccine", label: "접종 종류", placeholder: "예) 독감 예방접종", required: true },
  period: { key: "period", label: "기간", placeholder: "예) 10월 ~ 12월", date: true },
  way: { key: "way", label: "오시는 길", placeholder: "예) 강남역 3번 출구 200m", required: true },
  parking: { key: "parking", label: "주차", placeholder: "예) 건물 지하 2시간 무료" },
  tips: {
    key: "tips",
    label: "알릴 내용",
    placeholder: "예) 밀폐 용기에 담기\n햇빛 피하기",
    lines: 4,
    required: true,
  },
  route: {
    key: "route",
    label: "노선·시간 (줄마다 하나)",
    placeholder: "예) 1호차 15:00 ○○초 정문\n2호차 15:20 ○○아파트",
    lines: 3,
    required: true,
  },
} satisfies Record<string, SituationExtra>;

/** 상황 key 마다 칸 (없으면 메뉴·혜택 칸 그대로) */
const FORMS: Record<string, (i: IndustryId) => Partial<SituationForm>> = {
  staff: (i) => ({
    menus: null,
    offer: false,
    extras: [X.name, X.career, { ...X.best, label: BEST_LABEL[i] ?? X.best.label }],
  }),
  holiday: (i) => ({
    menus: null,
    offer: false,
    extras: [i === "clinic" ? { ...X.off, label: "휴진 날" } : X.off, X.reopen, X.reason],
  }),
  // 부작용 안내는 묻지 않고 PROMO 가 넣는다 (대표 "부작용안내를 왜알려줘", medicalAd.ts treatmentPoints)
  treatment: () => ({ menus: null, offer: false, extras: [X.treatment, X.areas] }),
  condition: () => ({ menus: null, offer: false, extras: [X.condition, X.symptoms, X.dept] }),
  // 2026-11-20 병원 시험: 진료 시간이 맡기기에서 빠져 포스터에 시간이 없었음 → 상황의 핵심 정보는 필수
  hours: () => ({
    menus: null,
    offer: false,
    extras: [
      { ...X.dept, required: true },
      { ...X.hours, required: true },
    ],
  }),
  open: (i) =>
    i === "clinic"
      ? {
          menus: null,
          offer: false,
          extras: [{ ...X.openDate, label: "개원 날짜" }, X.dept, X.hours],
        }
      : { extras: [X.openDate], menus: i === "store" ? "대표 상품·가격" : "대표 메뉴·가격" },
  session: () => ({ menus: null, offer: false, extras: [X.when, X.place, X.target, X.how] }),
  course: () => ({ extras: [X.target, X.how] }),
  timetable: (i) => ({
    offer: false,
    extras: [X.schedule],
    menus: i === "academy" ? "과목·수강료" : "수업·가격",
  }),
  class: () => ({ extras: [X.schedule, X.target] }),
  group: () => ({ menus: "코스·가격", extras: [X.people, { ...X.how, required: true }] }),
  order: () => ({ offer: false, extras: [{ ...X.deadline, required: true }, X.how] }),
  occasion: () => ({ menus: "상품·가격대", extras: [{ ...X.deadline, required: true }] }),
  price: () => ({ offer: false }),
  notice: () => ({ menus: null, offer: false }),
  tip: () => ({ menus: null, offer: false, extras: [X.tips] }),
  // 2026-11-20 상황 늘리기
  move: () => ({
    menus: null,
    offer: true,
    extras: [X.moveDate, { ...X.newAddress, required: true }],
  }),
  delivery: () => ({ extras: [X.order, X.area, X.orderTime] }),
  shipping: () => ({ offer: false, extras: [X.order, X.area] }),
  checkup: () => ({ extras: [X.checkup, X.hours, X.how] }),
  vaccine: () => ({ extras: [X.vaccine, { ...X.period, required: true }, X.how] }),
  parking: () => ({ menus: null, offer: false, extras: [X.way, X.parking] }),
  shuttle: () => ({ menus: null, offer: false, extras: [X.route] }),
  consult: () => ({ menus: null, offer: false, extras: [X.when, X.place, X.how] }),
  challenge: () => ({ extras: [{ ...X.schedule, label: "요일·시간" }, X.target] }),
};

/** 날짜 꼴 낱말 ("12월 24일~26일" · "11월 30일"). "30일"처럼 기간만 있는 낱말은 아님 */
const MONTH_DAY = /\d{1,2}\s*월\s*\d{1,2}\s*일/;
/**
 * 상황 예시의 바꿀 낱말에 날짜가 있고, 그 상황에 필수 날짜 칸(오픈 날짜 · 쉬는 날 …)도 있는가 (2026-11-27 P-014 #8 팀장 결정).
 * 그러면 만들기 화면이 예시를 "알릴 내용"에 미리 넣지 않는다 — 같은 날짜를 두 곳에 적다 한쪽만 고치면 다른 날짜 둘이 홍보물에 들어가서.
 * 겹치지 않는 상황(단체·회식 · 케이크 예약 · 수업 개설 · 챌린지 "[30일]")은 예전처럼 미리 채운다 (빈칸 채우기, 대표 승인 P-013 4-4).
 */
export function exampleDateClash(sit: Situation, words: readonly string[]): boolean {
  return (
    formFor(sit, sit.industry).extras.some((x) => x.required && x.date) &&
    words.some((w) => MONTH_DAY.test(w))
  );
}

export function formFor(sit: Situation | undefined, industry: IndustryId | ""): SituationForm {
  const ind: IndustryId = industry || "etc";
  const base: SituationForm = { menus: MENU_LABEL[ind], offer: true, extras: [] };
  if (!sit) return base;
  const key = sit.id.slice(sit.industry.length + 1);
  const f = { ...base, ...(FORMS[key]?.(sit.industry) ?? {}) };
  // 병원은 가격 칸을 두지 않는다 (의료 광고 — 할인·가격 유인을 막으려고, 2026-11-20 사용자 "법에 걸릴 수 있는 건 다 빼")
  return sit.industry === "clinic" ? { ...f, menus: null, offer: false } : f;
}

/**
 * 상황 칸에 적은 값 → 포스터에 꼭 들어갈 글 (2026-11-20 사용자 "사용자가 입력한 정보가 명확하게 우리 포스터에 드러나야").
 * 분석 AI 에게만 맡기면 빠질 수 있어서, 밑그림 글(머리글·특징 줄)에 그대로 넣는다 → 글자 검사가 그림에 있는지 확인한다.
 * label = 머리글 (상황 이름, 질환 안내면 "○○ 진료"), points = 특징 줄 (적은 순서, 세 줄까지). 적은 값이 하나도 없으면 null.
 */
/** values = 칸에 적은 값 그대로 (꾸밈말 없이) — 서버의 되풀이 검사가 앞 낱말을 바꿔 다시 쓴 줄도 잡게 */
export type SituationText = { label: string; points: string[]; values: string[] };
export const SITUATION_POINT_MAX = 30;
/** 사장님 줄 최대 줄 수 (밑그림 특징 줄도 같은 수) */
export const OWNER_LINES = 4;
const FORMAT: Record<string, (v: string, sit: Situation) => string> = {
  off: (v, sit) => `${sit.industry === "clinic" ? "휴진" : "휴무"} ${v}`,
  reopen: (v, sit) => `${v} 정상 ${sit.industry === "clinic" ? "진료" : "영업"}`,
  openDate: (v, sit) => `${v} ${sit.industry === "clinic" ? "개원" : "오픈"}`,
};
export function situationText(
  sit: Situation | undefined,
  form: SituationForm,
  extra: Record<string, string>,
): SituationText | null {
  if (!sit || !form.extras.length) return null;
  let label = sit.label;
  const points: string[] = [];
  const values: string[] = [];
  for (const x of form.extras) {
    const vals = (extra[x.key] ?? "")
      .split(x.key === "tips" ? /\r?\n|,\s*/ : /\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!vals.length) continue;
    if (x.key === "condition" || x.key === "treatment") {
      label = x.key === "treatment" ? vals[0] : `${vals[0]} 진료`;
      continue;
    }
    for (const v of x.lines ? vals.slice(0, x.key === "areas" ? 3 : undefined) : [vals.join(" ")]) {
      points.push((FORMAT[x.key]?.(v, sit) ?? v).slice(0, SITUATION_POINT_MAX));
      values.push(v.slice(0, SITUATION_POINT_MAX));
    }
  }
  if (!points.length && label === sit.label) return null;
  // 네 줄까지 (2026-11-20 재확인: 진료 과목 + 진료 시간 세 줄이면 점심시간이 빠짐)
  return {
    label: label.slice(0, 16),
    points: points.slice(0, OWNER_LINES),
    values: values.slice(0, OWNER_LINES),
  };
}

/**
 * 업종군 (2026-11-20 P-029 사용자 "디자인 기법 자체가 식음료에 쓰이는 기법이 있다, 병원·약국은 아예 다른 분야라 무조건 동일하게 적용하면 안 된다").
 * general = 식음료·뷰티·생활 (일반 디자인 10가지) · medical = 병원·한의원·치과 (의료 디자인, fullEngine MEDICAL_LOOKS). 약국은 법 확인 뒤 medical 로.
 */
export type IndustryFamily = "general" | "medical";
export function familyOf(industry: IndustryId | ""): IndustryFamily {
  return industry === "clinic" ? "medical" : "general";
}

/**
 * 열린 업종 (해자 1, 2026-11-20 사용자 "식음료·피부·헤어 이쪽이 명확, 기능은 열고 닫으면 되니까"):
 * 주문서 맨 앞에 보이는 업종. 닫힌 업종도 코드·상황 표는 그대로 두고 "그 밖의 업종"으로 접어 고를 수는 있다.
 */
// 2026-11-24 사용자 "음식점, 카페·디저트·베이커리, 헬스·필라테스·요가 이외 것들은 일단 닫아" (지금 품질로 상업적 활용이 되는 셋)
export const OPEN_INDUSTRIES: ReadonlySet<IndustryId> = new Set([
  "food",
  "cafe",
  "fitness",
  "skin",
  "clinic",
]); // 2026-12-04 대표 "포스터 업종에서 에스테틱도 열자" · "병원업종도 열어주고"
/**
 * 닫힌 업종 (2026-11-21 사용자 "병원 항목은 닫아줘, 레퍼런스가 마음에 안 들어"): 주문서에서 "업데이트 예정"으로 보이고 손님은 못 고름 (관리자만).
 * 코드·상황 표는 그대로. 열 때 여기서 빼면 된다.
 */
export const CLOSED_INDUSTRIES: ReadonlySet<IndustryId> = new Set([
  "hair",
  "nail",
  "academy",
  "store",
  "etc",
]); // 2026-11-24 열린 셋 말고 모두 닫음
export function isOpenIndustry(industry: IndustryId | ""): boolean {
  return Boolean(industry) && OPEN_INDUSTRIES.has(industry as IndustryId);
}

/**
 * 이번 달 만들 것 (해자 2 "다시 오게 만드는 장치", 2026-11-20): 열린 업종 × 달(1~12)마다 상황 둘 + 짧은 까닭.
 * 주문서 상황 카드에서 맨 앞에 "○월" 표시와 함께 보인다. 나중에 알림 메시지도 여기서 읽는다. 명절은 해마다 달이 바뀌어 대략으로.
 */
type Pick = [key: string, why: string];
const MONTHLY: Partial<Record<IndustryId, Pick[][]>> = {
  food: [
    [
      ["holiday", "설 연휴"],
      ["season", "겨울 메뉴"],
    ],
    [
      ["new", "봄 신메뉴 준비"],
      ["lunch", "직장인 점심"],
    ],
    [
      ["new", "봄 신메뉴"],
      ["lunch", "새 학기·새 출근"],
    ],
    [
      ["season", "봄 한정"],
      ["group", "봄 모임"],
    ],
    [
      ["group", "가정의 달 모임"],
      ["sale", "가정의 달"],
    ],
    [
      ["season", "여름 메뉴"],
      ["delivery", "더위엔 배달"],
    ],
    [
      ["season", "보양식"],
      ["delivery", "장마철 배달"],
    ],
    [
      ["holiday", "여름휴가"],
      ["delivery", "휴가철 배달"],
    ],
    [
      ["holiday", "추석 연휴"],
      ["season", "가을 메뉴"],
    ],
    [
      ["season", "가을 한정"],
      ["group", "가을 모임"],
    ],
    [
      ["group", "연말 모임 예약"],
      ["new", "겨울 신메뉴"],
    ],
    [
      ["group", "송년회 예약"],
      ["holiday", "연말 휴무"],
    ],
  ],
  cafe: [
    [
      ["new", "겨울 음료"],
      ["holiday", "설 연휴"],
    ],
    [
      ["order", "밸런타인 디저트"],
      ["limited", "한정 디저트"],
    ],
    [
      ["new", "봄 음료"],
      ["stamp", "새 학기 적립"],
    ],
    [
      ["limited", "봄 한정"],
      ["sale", "벚꽃 시즌"],
    ],
    [
      ["order", "어버이날 케이크"],
      ["goods", "선물 원두"],
    ],
    [
      ["new", "여름 음료"],
      ["sale", "1+1 여름"],
    ],
    [
      ["new", "빙수 시즌"],
      ["sale", "더위 할인"],
    ],
    [
      ["holiday", "여름휴가"],
      ["limited", "여름 한정"],
    ],
    [
      ["holiday", "추석 연휴"],
      ["goods", "추석 선물"],
    ],
    [
      ["new", "가을 음료"],
      ["limited", "가을 디저트"],
    ],
    [
      ["order", "연말 케이크 예약"],
      ["new", "겨울 음료"],
    ],
    [
      ["order", "크리스마스 케이크"],
      ["holiday", "연말 휴무"],
    ],
  ],
  skin: [
    [
      ["membership", "새해 관리 패키지"],
      ["holiday", "설 연휴"],
    ],
    [
      ["season", "환절기 관리"],
      ["welcome", "새 고객"],
    ],
    [
      ["season", "봄 환절기"],
      ["welcome", "봄맞이 첫 방문"],
    ],
    [
      ["new", "봄 신규 관리"],
      ["membership", "봄 패키지"],
    ],
    [
      ["anniversary", "가정의 달"],
      ["season", "자외선 준비"],
    ],
    [
      ["season", "여름 진정 관리"],
      ["new", "여름 신규 관리"],
    ],
    [
      ["season", "여름 피부"],
      ["welcome", "휴가 전 첫 방문"],
    ],
    [
      ["holiday", "여름휴가"],
      ["season", "휴가 뒤 진정"],
    ],
    [
      ["season", "가을 환절기"],
      ["holiday", "추석 연휴"],
    ],
    [
      ["new", "가을 신규 관리"],
      ["membership", "가을 패키지"],
    ],
    [
      ["anniversary", "연말 이벤트"],
      ["membership", "연말 패키지"],
    ],
    [
      ["anniversary", "크리스마스"],
      ["holiday", "연말 휴무"],
    ],
  ],
  hair: [
    [
      ["membership", "새해 정액권"],
      ["holiday", "설 연휴"],
    ],
    [
      ["sale", "졸업·입학 펌"],
      ["season", "봄 스타일"],
    ],
    [
      ["sale", "새 학기 펌"],
      ["new", "봄 신규 시술"],
    ],
    [
      ["season", "봄 스타일"],
      ["welcome", "봄맞이 첫 방문"],
    ],
    [
      ["sale", "가정의 달 펌"],
      ["staff", "새 디자이너"],
    ],
    [
      ["season", "여름 스타일"],
      ["new", "여름 클리닉"],
    ],
    [
      ["new", "여름 클리닉"],
      ["welcome", "휴가 전 첫 방문"],
    ],
    [
      ["holiday", "여름휴가"],
      ["season", "늦여름 스타일"],
    ],
    [
      ["holiday", "추석 연휴"],
      ["sale", "명절 전 펌"],
    ],
    [
      ["season", "가을 스타일"],
      ["membership", "가을 정액권"],
    ],
    [
      ["sale", "연말 펌"],
      ["staff", "새 디자이너"],
    ],
    [
      ["sale", "연말 모임 전 펌"],
      ["holiday", "연말 휴무"],
    ],
  ],
  // 2026-12-04 병원 열림
  clinic: [
    [
      ["treatment", "새해 시술"],
      ["holiday", "설 연휴 휴진"],
    ],
    [
      ["treatment", "봄맞이 시술"],
      ["holiday", "설 연휴 휴진"],
    ],
    [
      ["treatment", "봄 시술"],
      ["staff", "새 의료진"],
    ],
    [
      ["treatment", "봄 시술"],
      ["checkup", "봄 건강검진"],
    ],
    [
      ["treatment", "초여름 시술"],
      ["holiday", "어린이날 휴진"],
    ],
    [
      ["treatment", "여름 시술"],
      ["holiday", "현충일 휴진"],
    ],
    [
      ["treatment", "여름 시술"],
      ["holiday", "여름휴가 휴진"],
    ],
    [
      ["treatment", "늦여름 시술"],
      ["holiday", "여름휴가 휴진"],
    ],
    [
      ["treatment", "가을 시술"],
      ["holiday", "추석 연휴 휴진"],
    ],
    [
      ["treatment", "가을 시술"],
      ["vaccine", "독감 예방접종"],
    ],
    [
      ["treatment", "겨울 시술"],
      ["vaccine", "독감 예방접종"],
    ],
    [
      ["treatment", "겨울 시술"],
      ["holiday", "연말 휴진"],
    ],
  ],
  // 2026-11-24 헬스 열림: 새해·여름 전·연말이 회원권 성수기
  fitness: [
    [
      ["membership", "새해 회원권"],
      ["pt", "새해 PT"],
    ],
    [
      ["membership", "봄 준비 회원권"],
      ["challenge", "다이어트 챌린지"],
    ],
    [
      ["class", "봄 신규 수업"],
      ["trial", "새 학기 체험"],
    ],
    [
      ["challenge", "바디프로필 챌린지"],
      ["pt", "봄 PT"],
    ],
    [
      ["trial", "가정의 달 체험"],
      ["pt", "여름 준비 PT"],
    ],
    [
      ["challenge", "여름 다이어트"],
      ["membership", "여름 회원권"],
    ],
    [
      ["pt", "휴가 전 PT"],
      ["challenge", "여름 챌린지"],
    ],
    [
      ["holiday", "여름휴가"],
      ["timetable", "여름 시간표"],
    ],
    [
      ["membership", "가을 회원권"],
      ["holiday", "추석 연휴"],
    ],
    [
      ["class", "가을 신규 수업"],
      ["trial", "가을 체험"],
    ],
    [
      ["membership", "연말 회원권"],
      ["pt", "연말 PT"],
    ],
    [
      ["membership", "새해 미리 등록"],
      ["holiday", "연말 휴무"],
    ],
  ],
};
export function monthPicks(
  industry: IndustryId | "",
  month: number,
): { id: string; why: string }[] {
  if (!isOpenIndustry(industry)) return [];
  const row = MONTHLY[industry as IndustryId]?.[month - 1] ?? [];
  return row
    .map(([key, why]) => ({ id: `${industry}-${key}`, why }))
    .filter((p) => situationById(p.id));
}
/** 한국 시간 기준 이번 달 (1~12) */
export function kstMonth(now = new Date()): number {
  return new Date(now.getTime() + 9 * 3600_000).getUTCMonth() + 1;
}
