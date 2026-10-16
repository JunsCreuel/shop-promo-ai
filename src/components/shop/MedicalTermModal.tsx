"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { euro } from "@/lib/shop/korean";
import { findMedicalTerms, type MedicalTermFinding } from "@/lib/shop/medicalTerms";

/** 저장 전에 보여 줄 의료 표현 안내 한 줄 */
export interface TermWarning {
  /** 어느 칸인지 (원장님께 보이는 이름). 예: "메뉴 1 이름" */
  where: string;
  finding: MedicalTermFinding;
}

/** 여러 칸의 글에서 의료 표현을 찾아 안내 목록을 만든다. */
export function collectTermWarnings(fields: Array<{ where: string; text: string }>): TermWarning[] {
  return fields.flatMap(({ where, text }) => findMedicalTerms(text).map((finding) => ({ where, finding })));
}

/** 찾은 말 → 바꿀 말 안내 문장 */
export function suggestionText(finding: MedicalTermFinding): string {
  if (!finding.replacement) return "빼거나 다른 말로 바꿔 주세요";
  return `'${finding.replacement}'${euro(finding.replacement)} 바꿔 보세요`;
}

/**
 * 저장 버튼을 눌렀을 때 의료 표현이 있으면 뜨는 확인 창.
 * 막지는 않는다: "그대로 저장"도 된다. (AI 문구는 데이터를 바꿔 쓰지만, 메뉴명은 원문 그대로 쓰기 때문에 안내)
 */
export function MedicalTermModal({
  warnings,
  onClose,
  onConfirm,
}: {
  warnings: TermWarning[] | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={Boolean(warnings)}
      onClose={onClose}
      title="의료 표현으로 오해될 수 있는 말이 있어요"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            고치러 가기
          </Button>
          <Button onClick={onConfirm}>그대로 저장</Button>
        </>
      }
    >
      <p className="text-[15px] leading-relaxed text-ink">
        피부관리실은 의료기관이 아니라서, 아래 말이 페이지·배너에 그대로 나가면 오해를 살 수 있어요. 특히 메뉴 이름은 문구에 원문 그대로 쓰여요.
      </p>
      <ul className="mt-4 space-y-2">
        {(warnings ?? []).map((w, i) => (
          <li key={`${w.where}-${w.finding.term}-${i}`} className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            <span className="font-semibold">{w.where}</span> · &lsquo;{w.finding.matched}&rsquo; → {suggestionText(w.finding)}
            <span className="mt-0.5 block text-amber-800/80">{w.finding.reason}</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
