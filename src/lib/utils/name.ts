/**
 * 원장님을 부르는 말 (화면 인사말 등).
 * - "박지은"   → "박지은 원장님"
 * - "박원장"   → "박원장님"   (이미 "원장"으로 끝나면 "님"만 붙인다)
 * - "박원장님" → "박원장님"
 * - "" (이름 없음) → "원장님"
 */
export function ownerTitle(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "원장님";
  if (trimmed.endsWith("원장님")) return trimmed;
  if (trimmed.endsWith("원장")) return `${trimmed}님`;
  return `${trimmed} 원장님`;
}
