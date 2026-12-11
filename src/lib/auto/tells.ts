/**
 * 조잡한 AI 디자인 신호 자동 검사 1단계 (2026-12-08 대표 "자동 검사 1단계부터 진행해줘"):
 * 대표가 준 인스타 무료 모음집 "챗GPT로 조잡한 디자인 그만"의 "조잡해 보이는 디자인 골라내기" 9가지 가운데
 * 그림을 보고 판단하는 8가지 (철자는 글자 검사가 이미 맡음). 글자 검사가 그림을 읽는 같은 호출에서 같이 고른다 (추가 그림 0원).
 * 1단계는 기록만: 손님 화면은 바뀌지 않고, 관리자 통계에 쌓고 관리자 결과 화면에 작게 보인다.
 * 2단계(걸린 시안을 "단정하게" 고쳐 그리기)는 이 기록으로 비율 · 원가를 본 뒤 대표가 정한다. 순수 값만 (화면 · 서버가 같이 씀).
 */
export const TELLS = [
  ["fonts", "글꼴 3종 이상", "서로 다른 글꼴(글씨 모양)이 세 종류 이상 섞임"],
  ["colors", "색 과다·그라데이션", "색이 너무 많거나 무지개·여러 색 그라데이션이 곳곳에 깔림"],
  ["glow", "빛 번짐·반짝임", "글자나 물건에 빛 번짐 · 반짝임 · 렌즈 플레어"],
  ["filler", "빈자리 장식", "빈 곳마다 아이콘 · 반짝이 · 리본 · 도형을 채움"],
  ["flat", "크기 차이 없음", "제목 · 날짜 · 가격이 비슷한 크기라 무엇이 중요한지 안 보임"],
  ["cramped", "여백 없음", "글자가 가장자리까지 꽉 차 숨 쉴 공간이 없음"],
  ["plastic", "플라스틱 질감", "사람 · 음식 · 3D 물건이 플라스틱처럼 번들거림"],
  ["emoji", "뜻 없는 이모지", "뜻 없는 이모지나 아이콘이 붙어 있음"],
] as const;

export type Tell = (typeof TELLS)[number][0];
export const TELL_IDS: Tell[] = TELLS.map(([id]) => id);
export const TELL_LABEL: Record<Tell, string> = Object.fromEntries(
  TELLS.map(([id, label]) => [id, label]),
) as Record<Tell, string>;

/** 모음집 기준 "두 개 이상 보이면 고칠 것" */
export const TELL_FLAG_AT = 2;

/** 글자 읽기 지시문에 붙이는 줄 (글 AI 가 그림을 보고 고름) */
export const TELL_ASK = `그리고 이 그림이 "조잡한 AI 디자인"으로 보이는 신호를 아래에서 고릅니다. 한눈에 확실히 보이는 것만 넣고, 애매하면 넣지 않습니다 (없으면 빈 배열): ${TELLS.map(([id, , what]) => `${id}(${what})`).join(" · ")}.`;

/** 글 AI 답에서 정한 신호만 (중복 · 지어낸 값 버림) */
export function tellsOf(raw: unknown): Tell[] {
  if (!Array.isArray(raw)) return [];
  return [
    ...new Set(
      raw.filter((t): t is Tell => typeof t === "string" && (TELL_IDS as string[]).includes(t)),
    ),
  ];
}

export function flagged(tells: readonly Tell[]): boolean {
  return tells.length >= TELL_FLAG_AT;
}
