/**
 * 첫 화면 글의 예전 기본값. 저장된 글이 예전 기본값과 똑같으면 사람이 고친 글이 아니므로 새 기본값이 보이게 비운다.
 * 사람이 고친 글은 그대로 둔다. 기본값을 바꿀 때 예전 값을 여기에 더한다.
 */
const RETIRED: Record<string, readonly string[]> = {
  "home5.hero.line1": ["적은 그대로,", "가게 마케팅은", "내 가게 맞춤 마케팅 비서"],
  "home5.hero.line2": ["걸 수 있게.", "프로모로", "프로모"],
  "alley.sub": ["홍보할 때가 되면 먼저 여쭤보고,\n인스타부터 포스터까지 대신 올려드릴게요."],
  "alley.month": ["다음 달 홍보도\n제가 먼저 챙길게요"],
  "alley.plans": ["관리 서비스 요금", "요금제"],
  "alley.consult": ["상담 신청", "상담 문의"],
};
const flat = (s: string) => s.replace(/\s+/g, " ").trim();

export function dropRetired(texts: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(texts).filter(([k, v]) => !RETIRED[k]?.some((old) => flat(old) === flat(v))));
}
