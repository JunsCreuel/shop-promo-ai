import type { LandingView } from "@/lib/templates/view";
import { CalmTemplate } from "./CalmTemplate";
import { MinimalTemplate } from "./MinimalTemplate";
import { WarmTemplate } from "./WarmTemplate";

/**
 * templateId 에 맞는 템플릿을 그린다 (손님 페이지·미리보기 공통).
 * view 는 src/lib/templates/view.ts 의 buildLandingView() 결과 — 손님에게 보여도 되는 값만 들어 있다.
 */
export function LandingTemplate({
  view,
  fullPage = false,
}: {
  view: LandingView;
  fullPage?: boolean;
}) {
  switch (view.designId) {
    case "warm":
      return <WarmTemplate view={view} fullPage={fullPage} />;
    case "minimal":
      return <MinimalTemplate view={view} fullPage={fullPage} />;
    case "calm":
    default:
      return <CalmTemplate view={view} fullPage={fullPage} />;
  }
}
