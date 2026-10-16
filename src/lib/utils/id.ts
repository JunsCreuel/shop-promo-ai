/**
 * 메뉴·이벤트·사진처럼 가게 문서 안 배열 항목에 붙이는 짧은 id.
 * 예: shortId("m") → "m_k3j9x2ab"
 */
export function shortId(prefix: string): string {
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  return `${prefix}_${random}`;
}
