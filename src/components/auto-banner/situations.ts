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
  /** 감성 문구를 AI 가 더하지 않는다 (병원: 효과로 읽힐 수 있는 말을 막으려고) */
  noMood?: boolean;
};

type Row = [key: string, label: string, hero: SituationHero, looks: Situation["looks"], purpose: Purpose];

const PERSON: Situation["looks"] = ["bleed", "arch", "minimal", "studio"];
const NOTICE: Situation["looks"] = ["annotate", "minimal", "block", "retro"];

const TABLE: Record<IndustryId, Row[]> = {
  skin: [
    ["new", "신규 관리 출시", "product", ["minimal", "arch", "bleed", "studio"], "event"],
    ["welcome", "첫 방문 할인", "number", ["block", "sticker", "minimal", "studio"], "welcome"],
    ["season", "시즌 관리", "product", ["duotone", "arch", "bleed", "annotate"], "event"],
    ["membership", "회원권·패키지", "number", ["block", "retro", "minimal", "sticker"], "membership"],
    ["price", "관리 가격표", "info", NOTICE, "price"],
  ],
  nail: [
    ["art", "이달의 아트", "product", ["studio", "pattern", "arch", "bleed"], "event"],
    ["sale", "시술 할인", "number", ["block", "sticker", "retro", "studio"], "event"],
    ["welcome", "첫 방문 할인", "number", ["sticker", "block", "minimal", "studio"], "welcome"],
    ["staff", "새 디자이너 소개", "person", PERSON, "open"],
    ["price", "가격표", "info", ["annotate", "minimal", "pattern", "block"], "price"],
  ],
  hair: [
    ["staff", "새 디자이너 소개", "person", PERSON, "open"],
    ["sale", "펌·염색 할인", "number", ["block", "studio", "sticker", "retro"], "event"],
    ["new", "신규 시술", "product", ["studio", "bleed", "duotone", "arch"], "event"],
    ["welcome", "첫 방문 할인", "number", ["sticker", "block", "minimal", "studio"], "welcome"],
    ["holiday", "휴무·영업시간 안내", "info", NOTICE, "holiday"],
  ],
  food: [
    ["new", "신메뉴 출시", "product", ["studio", "bleed", "retro", "arch"], "event"],
    ["sale", "신메뉴 할인", "number", ["block", "sticker", "studio", "retro"], "event"],
    ["lunch", "점심 특선·세트", "product", ["retro", "studio", "block", "annotate"], "price"],
    ["group", "단체·회식 예약", "info", ["annotate", "retro", "bleed", "minimal"], "event"],
    ["open", "오픈 안내", "number", ["block", "retro", "sticker", "studio"], "open"],
  ],
  cafe: [
    ["new", "신메뉴·시즌 음료", "product", ["studio", "arch", "duotone", "pattern"], "event"],
    ["limited", "한정 디저트", "product", ["minimal", "studio", "annotate", "arch"], "event"],
    ["sale", "할인·1+1", "number", ["sticker", "block", "retro", "pattern"], "event"],
    ["open", "오픈 안내", "number", ["block", "sticker", "arch", "studio"], "open"],
    ["order", "단체 주문·케이크 예약", "info", ["annotate", "minimal", "arch", "block"], "price"],
  ],
  fitness: [
    ["membership", "회원권 할인", "number", ["block", "sticker", "studio", "retro"], "membership"],
    ["staff", "새 강사·트레이너 소개", "person", PERSON, "open"],
    ["class", "신규 수업 개설", "info", ["bleed", "annotate", "minimal", "block"], "event"],
    ["trial", "체험 수업", "number", ["sticker", "block", "bleed", "minimal"], "welcome"],
    ["timetable", "시간표", "info", ["minimal", "block", "annotate", "retro"], "price"],
  ],
  clinic: [
    ["condition", "질환·증상 안내", "info", ["annotate", "minimal", "block", "arch"], "event"],
    ["hours", "진료 과목·시간 안내", "info", ["minimal", "block", "arch", "annotate"], "price"],
    ["staff", "새 원장·의료진 소개", "person", ["minimal", "arch", "bleed", "studio"], "open"],
    ["holiday", "휴진·진료 시간 변경", "info", NOTICE, "holiday"],
    ["open", "개원 안내", "info", ["minimal", "arch", "block", "annotate"], "open"],
  ],
  academy: [
    ["course", "신학기·방학 특강 모집", "info", ["block", "annotate", "retro", "minimal"], "event"],
    ["session", "설명회 안내", "info", ["minimal", "block", "arch", "annotate"], "event"],
    ["staff", "강사 소개", "person", PERSON, "open"],
    ["trial", "체험·무료 상담", "number", ["sticker", "block", "annotate", "minimal"], "welcome"],
    ["timetable", "시간표·수강료표", "info", ["minimal", "block", "annotate", "retro"], "price"],
  ],
  store: [
    ["new", "신상품 입고", "product", ["studio", "bleed", "arch", "minimal"], "event"],
    ["sale", "시즌 세일", "number", ["block", "sticker", "retro", "pattern"], "event"],
    ["occasion", "기념일 예약", "product", ["arch", "annotate", "duotone", "studio"], "event"],
    ["open", "오픈 안내", "number", ["block", "sticker", "minimal", "studio"], "open"],
    ["holiday", "휴무 안내", "info", NOTICE, "holiday"],
  ],
  etc: [
    ["open", "오픈", "number", ["block", "retro", "sticker", "studio"], "open"],
    ["event", "할인 행사", "number", ["block", "sticker", "retro", "studio"], "event"],
    ["welcome", "첫 방문 혜택", "number", ["sticker", "block", "minimal", "studio"], "welcome"],
    ["price", "가격표", "info", NOTICE, "price"],
    ["holiday", "휴무 안내", "info", NOTICE, "holiday"],
    ["membership", "회원권", "number", ["block", "retro", "minimal", "sticker"], "membership"],
    ["staff", "사람 소개", "person", PERSON, "open"],
    ["notice", "안내문", "info", NOTICE, "event"],
  ],
};

export const SITUATIONS: readonly Situation[] = (Object.keys(TABLE) as IndustryId[]).flatMap((industry) =>
  TABLE[industry].map(([key, label, hero, looks, purpose]) => ({
    id: `${industry}-${key}`,
    industry,
    label,
    hero,
    looks,
    purpose,
    ...(hero === "person" ? { photoRequired: true } : {}),
    ...(industry === "clinic" ? { noMood: true } : {}),
  })),
);

export function situationsFor(industry: IndustryId | ""): Situation[] {
  return SITUATIONS.filter((s) => s.industry === (industry || "etc"));
}
export function situationById(id: string | undefined): Situation | undefined {
  return id ? SITUATIONS.find((s) => s.id === id) : undefined;
}
