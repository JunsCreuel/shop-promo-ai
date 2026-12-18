/**
 * 첫 화면 글의 예전 기본값. 저장된 글이 예전 기본값과 똑같으면 사람이 고친 글이 아니므로 새 기본값이 보이게 비운다.
 * 사람이 고친 글은 그대로 둔다. 기본값을 바꿀 때 예전 값을 여기에 더한다.
 */
const RETIRED: Record<string, readonly string[]> = {
  "home5.hero.line1": ["적은 그대로,", "가게 마케팅은", "내 가게 맞춤 마케팅 비서", "우리 가게에도"],
  "home5.hero.line2": ["걸 수 있게.", "프로모로", "프로모", "홍보 담당자가 생깁니다"],
  "alley.sub": ["홍보할 때가 되면 먼저 여쭤보고,\n인스타부터 포스터까지 대신 올려드릴게요.", "매달 홍보할 내용을 먼저 제안하고,\n포스터 인쇄·배송부터 SNS 게시까지 맡습니다."],
  "alley.service": ["신메뉴를 준비하는 동안\n홍보는 누가 챙기나요?", "고객은 본업에,\n디자이너는 디자인에 집중"],
  "alley.process": ["수정할 곳은 평소처럼\n메시지로 알려 주세요"],
  "alley.month": ["다음 달 홍보도\n제가 먼저 챙길게요", "다음 달 홍보는\n이번 달 25일부터\n준비합니다"],
  "alley.consult": ["상담 신청", "상담 문의", "우리 가게의 다음 홍보는\n무엇부터 시작할까요?"],
  "alley.consult2": ["가게 이름과 연락처, 업종을 남겨 주세요. 담당자가 매장 상황을 듣고 필요한 홍보 범위를 제안합니다."],
};
const flat = (s: string) => s.replace(/\s+/g, " ").trim();

export function dropRetired(texts: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(texts).filter(([k, v]) => !RETIRED[k]?.some((old) => flat(old) === flat(v))));
}
