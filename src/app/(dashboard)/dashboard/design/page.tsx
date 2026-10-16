import type { Metadata } from "next";
import { requireDashboardShop } from "@/lib/auth/context";
import { DEFAULT_TEMPLATE_ID } from "@/lib/templates/slots";
import {
  TEMPLATE_DESIGN_IDS,
  TEMPLATE_DESIGNS,
  designIdFor,
  isTemplateDesignId,
  resolveTemplateColors,
} from "@/lib/templates/registry";
import { loadLandingState, loadRecentCandidates } from "@/lib/templates/server";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { LandingTemplate } from "@/components/templates/LandingTemplate";
import { ColorPicker } from "@/components/templates/editor/ColorPicker";
import { CopyWorkspace } from "@/components/templates/editor/CopyWorkspace";
import { TemplatePicker } from "@/components/templates/editor/TemplatePicker";
import type { CandidateSet, EditorSlot } from "@/components/templates/editor/types";

export const metadata: Metadata = { title: "페이지 디자인·문구" };

/**
 * /dashboard/design — 템플릿 고르기, 색, AI 문구 만들기·고르기·고치기
 * 원장님과 "대신 수정하기" 중인 매니저가 같은 화면을 쓴다 (가게는 requireDashboardShop 이 정함).
 * 클라이언트 컴포넌트에는 화면에 필요한 값만 골라서 넘긴다 (메모·결제 정보 없음).
 */
export default async function DesignPage() {
  const { shop, actingAs } = await requireDashboardShop();
  const [state, recent] = await Promise.all([loadLandingState(shop), loadRecentCandidates(shop.id)]);
  const { landing, slotDefs, view, publicCopy } = state;

  const currentDesign = designIdFor(shop.templateId);
  const selectedId = isTemplateDesignId(shop.templateId) ? shop.templateId : null;

  // 템플릿 미리보기: 이 가게 정보·고른 문구로 세 템플릿을 모두 그린다
  const templateOptions = TEMPLATE_DESIGN_IDS.map((id) => ({
    id,
    name: TEMPLATE_DESIGNS[id].name,
    description: TEMPLATE_DESIGNS[id].description,
    preview: <LandingTemplate view={{ ...view, designId: id, colors: resolveTemplateColors(id, shop.brandColors) }} />,
  }));

  const slots: EditorSlot[] = slotDefs.map((def) => {
    const adopted = landing?.slots[def.slotId];
    return {
      slotId: def.slotId,
      label: def.label,
      maxChars: def.maxChars,
      count: def.count,
      group: def.group,
      block: def.block,
      adopted: adopted ? { text: adopted.text, source: adopted.source } : null,
      state: publicCopy.states[def.slotId] ?? "empty",
      hidden: publicCopy.hiddenSlotIds.includes(def.slotId),
    };
  });

  const candidates: Record<string, CandidateSet> = Object.fromEntries(
    Object.values(recent.bySlot).map((c) => [
      c.slotId,
      {
        candidates: c.candidates,
        generationId: c.generationId,
        notApplied: c.notApplied,
        missingInfo:
          recent.p1 && c.generationId === recent.p1.generationId
            ? recent.p1.missingInfo.filter((m) => m.slotId === c.slotId).map((m) => m.needed)
            : [],
      },
    ]),
  );

  const palette = TEMPLATE_DESIGNS[currentDesign].palette;

  return (
    <div className="space-y-6">
      <PageHeader
        title="페이지 디자인·문구"
        description="템플릿을 고르고, AI 가 만든 문구 중에서 마음에 드는 것을 골라 주세요."
        actions={
          <ButtonLink href="/dashboard/publish" variant="secondary" size="sm">
            <Icon name="eye" className="h-4 w-4" />
            미리보기
          </ButtonLink>
        }
      />

      {shop.status === "published" && (
        <Notice tone="info" title="공개 중인 페이지예요">
          여기서 바꾼 내용은 저장하자마자 손님 페이지에 보여요. 문구를 많이 바꿨다면 미리보기·공개 화면에서 다시 검사해 주세요.
        </Notice>
      )}

      <Card title="1. 템플릿 고르기" description={selectedId ? undefined : "아직 고르지 않아서 '차분한 스파' 모양으로 보여요."}>
        <TemplatePicker shopId={shop.id} selectedId={selectedId} options={templateOptions} />
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-[16px] font-bold text-ink">페이지 색</h3>
          <p className="mt-1 mb-3 text-sm text-muted">버튼과 강조에 쓰이는 색이에요.</p>
          <ColorPicker
            shopId={shop.id}
            current={shop.brandColors}
            defaults={{ primary: palette.primary, accent: palette.accent }}
            presets={TEMPLATE_DESIGNS[currentDesign].colorPresets}
          />
        </div>
      </Card>

      <section aria-labelledby="copy-title" className="space-y-4">
        <h2 id="copy-title" className="text-[19px] font-bold text-ink">
          2. 문구 만들기
        </h2>
        <CopyWorkspace
          shopId={shop.id}
          actor={actingAs}
          templateId={shop.templateId ?? DEFAULT_TEMPLATE_ID}
          slots={slots}
          initialCandidates={candidates}
          initialP1={recent.p1}
        />
      </section>

      <div className="flex justify-end">
        <ButtonLink href="/dashboard/publish" size="lg">
          미리보기·공개로 가기
          <Icon name="chevronRight" className="h-5 w-5" />
        </ButtonLink>
      </div>
    </div>
  );
}
