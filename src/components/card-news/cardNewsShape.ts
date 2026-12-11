/** 이름표 줄의 이름표 (줄 맨 앞 낱말, 그림에서 강조색) — 이름표 줄 · 두 곳 장이 이 낱말로 줄과 이름을 가른다 */
export const ROW_LABELS = [
  "Point",
  "Tip",
  "위치",
  "메뉴",
  "가격",
  "시간",
  "영업",
  "주차",
  "웨이팅",
  "구매",
  "특징",
  "별점",
  "기간",
  "경품",
] as const;
export const isRow = (line: string) =>
  (ROW_LABELS as readonly string[]).includes(line.trim().split(/\s+/)[0] ?? "");
