import type { P6Idea } from "@/lib/ai/types";
import { BENEFIT_TYPE_LABELS } from "./labels";
import type { ContentMenu } from "./types";

/** 가게 정보 > 이벤트에 옮겨 적기 좋게 한 안을 글로 */
export function ideaToText(idea: P6Idea, menus: ContentMenu[]): string {
  const menuNames = idea.linkedMenuIds.map((id) => menus.find((m) => m.id === id)?.name).filter(Boolean);
  const lines = [
    `이벤트 이름: ${idea.name}`,
    `대상: ${idea.target}`,
    `혜택 종류: ${BENEFIT_TYPE_LABELS[idea.benefitType]}`,
    menuNames.length > 0 ? `적용 메뉴: ${menuNames.join(", ")}` : "",
    `조건 초안: ${idea.conditionDraft}`,
    `홍보 문구: ${idea.promoLine}`,
    idea.ownerDecides.length > 0 ? `원장님이 정할 것:\n${idea.ownerDecides.map((d) => `- ${d}`).join("\n")}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}
