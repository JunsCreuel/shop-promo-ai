/**
 * 조건에 따라 CSS 클래스 이름을 이어 붙인다.
 * 예: cn("px-4", isActive && "bg-brand-700") → "px-4 bg-brand-700"
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
