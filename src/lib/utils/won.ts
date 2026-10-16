/** 가격 표시: 70000 → "70,000원". 값이 없으면 빈 문자열. */
export function formatWon(price: number | null | undefined): string {
  if (price === null || price === undefined) return "";
  return `${price.toLocaleString("ko-KR")}원`;
}

/** 소요 시간 표시: 60 → "60분", 90 → "1시간 30분" */
export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}
