import { ButtonLink, Card, EmptyState, Notice } from "@/components/ui";
import type { GateState } from "../lib/gating";
import { withTopicJosa } from "../lib/labels";

/**
 * 지금 이 기능을 쓸 수 없을 때 보여 주는 차분한 안내.
 * (진짜 막는 것은 서버다. 이 안내는 원장님이 무엇을 하면 되는지 알려 줄 뿐.)
 */
export function GateNotice({ gate, featureLabel }: { gate: Exclude<GateState, { kind: "ready" }>; featureLabel: string }) {
  if (gate.kind === "needsShopInfo") {
    return (
      <EmptyState
        icon="store"
        title="가게 정보부터 넣어 주세요"
        description="글에는 가게 이름·동네·메뉴·이벤트가 들어가요. 가게 정보를 먼저 입력하면 바로 만들 수 있어요."
        action={<ButtonLink href="/dashboard/shop">가게 정보 입력하기</ButtonLink>}
      />
    );
  }

  if (gate.kind === "needsPayment") {
    return (
      <Notice tone="warning" title="요금제 결제 후 쓸 수 있어요">
        <p>결제하면 바로 {featureLabel} 글을 만들 수 있어요. 저장해 둔 초안은 그대로 볼 수 있어요.</p>
        <ButtonLink href="/dashboard/billing" size="md" className="mt-3">
          요금제 보기
        </ButtonLink>
      </Notice>
    );
  }

  return (
    <Card>
      <div className="space-y-2" data-testid="feature-locked">
        <h2 className="text-[17px] font-bold text-ink">
          {gate.minPlanName
            ? `${withTopicJosa(featureLabel)} ${gate.minPlanName} 요금제부터 쓸 수 있어요`
            : `${withTopicJosa(featureLabel)} 지금 요금제에서 쓸 수 없어요`}
        </h2>
        <p className="text-[15px] leading-relaxed text-muted">
          지금 요금제에서는 이 기능이 들어 있지 않아요. 요금제를 바꾸면 바로 쓸 수 있어요. 이미 쓰고 계신 기능은 그대로예요.
        </p>
        <div className="pt-2">
          <ButtonLink href="/dashboard/billing" variant="secondary">
            요금제 비교하기
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}
