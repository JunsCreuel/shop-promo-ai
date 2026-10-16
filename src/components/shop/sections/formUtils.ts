/**
 * 구역 입력 화면에서 같이 쓰는 작은 도우미 (순수 함수).
 */

/** 숫자만 남긴다. "70,000원" → "70000" */
export function digitsOnly(value: string): string {
  return value.replace(/[^0-9]/g, "");
}

/** 세 자리마다 쉼표. "70000" → "70,000" */
export function formatThousands(digits: string): string {
  const clean = digitsOnly(digits).replace(/^0+(?=\d)/, "");
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 입력 글자 → 숫자 (비었으면 null) */
export function numberOrNull(value: string): number | null {
  const digits = digitsOnly(value);
  return digits === "" ? null : Number(digits);
}

/** 목록에서 한 칸 위(-1)·아래(+1)로 옮긴다 */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

/** 새 항목의 화면용 키 (React key). 저장할 때 서버가 진짜 id 를 만든다. */
export function newKey(): string {
  return `new_${Math.random().toString(36).slice(2, 10)}`;
}
