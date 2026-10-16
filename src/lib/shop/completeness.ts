import type { ShopEditorData } from "./editorData";
import type { ShopSection } from "./schemas";

/**
 * "빠지면 AI 문구가 약해지는 정보" 안내 (순수 함수, 화면에서 씀).
 *
 * engine-prompts.md 규칙: 데이터에 없는 사실은 AI 가 쓰지 않고 "(확인 필요)"로 남기거나 그 내용을 뺀다.
 * 그래서 빈 칸이 많을수록 문구가 일반적인 말로 채워지거나 빈칸이 생긴다.
 * 여기서는 원장님께 "무엇을 넣으면 무엇이 좋아지는지"를 짧게 알려 준다.
 */
export interface MissingInfoHint {
  id: string;
  section: ShopSection;
  /** 무엇이 비었나 */
  label: string;
  /** 비어 있으면 어떻게 되나 */
  effect: string;
  /** important = 페이지에 빈칸·"(확인 필요)"가 생김, nice = 있으면 문구가 더 구체적 */
  level: "important" | "nice";
}

export function missingInfoHints(data: ShopEditorData): MissingInfoHint[] {
  const hints: MissingInfoHint[] = [];
  const add = (hint: MissingInfoHint) => hints.push(hint);
  const { basic, menus, events, photos, booking, copy } = data;

  if (!basic.name) {
    add({ id: "name", section: "basic", label: "가게 이름", effect: "페이지 제목과 배너에 가게 이름이 들어가지 않아요.", level: "important" });
  }
  if (!basic.region.neighborhood && !basic.region.station) {
    add({ id: "region", section: "basic", label: "동네·가까운 역", effect: "오시는 길 안내가 '(확인 필요)'로 나오고, 동네 이름으로 검색하는 손님에게 덜 보여요.", level: "important" });
  }
  if (!basic.intro) {
    add({ id: "intro", section: "basic", label: "가게 소개", effect: "가게만의 이야기가 없어서 어느 가게에나 붙는 문구가 되기 쉬워요.", level: "important" });
  }
  if (basic.strengths.length === 0) {
    add({ id: "strengths", section: "basic", label: "가게 장점", effect: "페이지의 '이런 점이 좋아요' 칸을 채울 근거가 없어요.", level: "important" });
  }
  if (!basic.hours.text) {
    add({ id: "hours", section: "basic", label: "영업시간", effect: "페이지에 영업시간이 안 보이고, 문구에서도 영업시간 안내를 빼요.", level: "important" });
  }
  if (!basic.phone && booking.booking.channel === "none") {
    add({ id: "contact", section: "booking", label: "전화번호나 예약 경로", effect: "손님이 누를 예약·전화 버튼이 생기지 않아요.", level: "important" });
  } else if (booking.booking.channel === "none") {
    add({ id: "booking", section: "booking", label: "예약 경로", effect: "예약 버튼이 '예약 문의하기'로만 나와요.", level: "nice" });
  }

  if (menus.menus.length === 0) {
    add({ id: "menus", section: "menus", label: "메뉴", effect: "메뉴 소개와 메뉴판 배너를 만들 수 없어요.", level: "important" });
  } else {
    const noPrice = menus.menus.filter((m) => m.price === null).length;
    if (noPrice > 0) {
      add({ id: "menuPrice", section: "menus", label: `가격이 없는 메뉴 ${noPrice}개`, effect: "메뉴판에 가격이 안 보이고, 문구에서도 가격 안내를 할 수 없어요.", level: "important" });
    }
    const noDescription = menus.menus.filter((m) => !m.description).length;
    if (noDescription > 0) {
      add({ id: "menuDescription", section: "menus", label: `설명이 없는 메뉴 ${noDescription}개`, effect: "메뉴 소개 문구가 짧고 일반적으로 나와요.", level: "nice" });
    }
    if (!menus.menus.some((m) => m.isSignature)) {
      add({ id: "signature", section: "menus", label: "대표 메뉴 표시", effect: "어떤 메뉴를 앞에 내세울지 AI 가 알 수 없어요.", level: "nice" });
    }
  }

  if (photos.photos.length === 0) {
    add({ id: "photos", section: "photos", label: "가게 사진", effect: "페이지 맨 위 사진 자리와 배너 배경이 비어요.", level: "important" });
  } else if (photos.photos.some((p) => !p.note)) {
    add({ id: "photoNote", section: "photos", label: "사진 설명", effect: "AI 가 사진에 맞는 문구를 고르기 어려워요.", level: "nice" });
  }

  const facts = Object.values(copy.firstVisitFacts).filter(Boolean).length;
  if (facts === 0) {
    add({ id: "firstVisit", section: "copy", label: "첫 방문 안내", effect: "자주 묻는 질문(FAQ)에 '(확인 필요)'가 많아져요.", level: "important" });
  } else if (facts < 3) {
    add({ id: "firstVisitMore", section: "copy", label: "첫 방문 안내 더 채우기", effect: "자주 묻는 질문(FAQ) 몇 개가 '(확인 필요)'로 나올 수 있어요.", level: "nice" });
  }
  if (!basic.parking) {
    add({ id: "parking", section: "basic", label: "주차 안내", effect: "주차 질문에 답할 수 없어서 FAQ 에서 빠져요.", level: "nice" });
  }
  if (!copy.mood) {
    add({ id: "mood", section: "copy", label: "분위기", effect: "기본 말투(차분하고 믿음 가는 느낌)로 써요.", level: "nice" });
  }
  if (events.events.length === 0) {
    add({ id: "events", section: "events", label: "이벤트", effect: "이벤트 배너와 이벤트 안내 칸이 만들어지지 않아요. (없으면 비워 두셔도 돼요)", level: "nice" });
  }
  return hints;
}

/** 구역별 빠진 정보 개수 (탭 옆 숫자) */
export function missingCountBySection(hints: MissingInfoHint[]): Partial<Record<ShopSection, number>> {
  const counts: Partial<Record<ShopSection, number>> = {};
  for (const h of hints) {
    if (h.level !== "important") continue;
    counts[h.section] = (counts[h.section] ?? 0) + 1;
  }
  return counts;
}
