"use client";

import { useId, useRef, useState } from "react";
import { Button, Card, FormField, Input, Textarea } from "@/components/ui";
import type { AiRunMode, QuotaRemaining } from "@/lib/ai/types";
import type { PlaceData, PlaceRequest } from "@/lib/types/api";
import { DISPLAY_LIMITS } from "../../lib/labels";
import type { ClientPost, ClientPostOf, ContentShop } from "../../lib/types";
import { AiErrorNotice } from "../AiErrorNotice";
import { CopyBlock } from "../CopyBlock";
import { KeywordChips } from "../DraftPreview";
import { GenerateBar, OwnerRequestField, ResultNotes } from "../GenerateControls";
import { useAiCall, useDraftSaver } from "../hooks";
import { PrePublishCheck } from "../PrePublishCheck";

interface IntroState {
  introText: string;
  /** "키워드, 키워드" 처럼 원장님이 고치는 글 */
  keywordsText: string;
  original: string;
  generationId: string | null;
  missingInfo: string[];
  notApplied: string;
  warnings: string[];
  mode?: AiRunMode;
}

function parseKeywords(text: string): string[] {
  return [...new Set(text.split(/[,\n]/).map((k) => k.replace(/\s+/g, "")).filter(Boolean))].slice(0, 10);
}

function fromPost(post: ClientPostOf<"placeIntro"> | undefined): IntroState | null {
  if (!post) return null;
  return {
    introText: post.content.introText,
    keywordsText: post.content.placeKeywords.join(", "),
    original: post.generationId ? post.content.introText : "",
    generationId: post.generationId,
    missingInfo: [],
    notApplied: "",
    warnings: [],
  };
}

/** 플레이스 소개글 + 대표 키워드 (P5 intro) */
export function PlaceIntroPanel({
  shop,
  quota,
  onResult,
  onSaved,
  initialPost,
}: {
  shop: ContentShop;
  quota: QuotaRemaining | null;
  onResult: (result: { remaining: QuotaRemaining | null }) => void;
  onSaved: (post: ClientPost) => void;
  /** "고치기"로 불러온 초안 */
  initialPost?: ClientPostOf<"placeIntro">;
}) {
  const id = useId();
  const [ownerRequest, setOwnerRequest] = useState("");
  const [state, setState] = useState<IntroState | null>(fromPost(initialPost));
  const ai = useAiCall<PlaceData>("/api/ai/place");
  const saver = useDraftSaver(shop.id, "placeIntro", onSaved, initialPost?.id ?? null);
  const resultRef = useRef<HTMLDivElement>(null);

  async function generate() {
    const body: PlaceRequest = { shopId: shop.id, mode: "intro", ownerRequest: ownerRequest.trim() || undefined };
    const result = await ai.run(body);
    onResult(result);
    if (!result.ok || result.data.mode !== "intro") return;
    const d = result.data.draft;
    setState({
      introText: d.introText,
      keywordsText: d.placeKeywords.join(", "),
      original: d.introText,
      generationId: result.generationId,
      missingInfo: d.missingInfo,
      notApplied: d.notApplied,
      warnings: result.warnings,
      mode: result.mode,
    });
    saver.setPostId(result.data.postId);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const keywords = state ? parseKeywords(state.keywordsText) : [];
  const saveNow = () => (state ? saver.save({ introText: state.introText, placeKeywords: keywords }, state.generationId) : Promise.resolve(null));

  return (
    <div className="space-y-5">
      <Card title="플레이스 소개글" description="네이버 플레이스 '소개' 칸에 넣을 글과 대표 키워드를 만들어요. 오래 걸려 있는 글이라 이벤트·할인 이야기는 넣지 않아요.">
        <div className="space-y-4">
          <OwnerRequestField
            value={ownerRequest}
            onChange={setOwnerRequest}
            placeholder="예: 1인 관리실이라 조용하다는 점을 먼저 써 주세요"
            help="강조하고 싶은 점이나 말투를 적어 주세요. 가격·할인 이야기는 소개글에 넣지 않아요."
          />
          <GenerateBar label="소개글 만들기" loading={ai.loading} quota={quota} onClick={generate} hasResult={state !== null} />
          {ai.failure && <AiErrorNotice failure={ai.failure} />}
        </div>
      </Card>

      <div ref={resultRef} className="scroll-mt-24">
        {state && (
          <Card title="소개글 초안" description="고쳐 쓰면 아래 복사할 글에 바로 반영돼요.">
            <div className="space-y-5" data-testid="place-intro-editor">
              <ResultNotes mode={state.mode} warnings={state.warnings} missingInfo={state.missingInfo} notApplied={state.notApplied} />
              <FormField label="소개글" htmlFor={`${id}-intro`} aside={`${state.introText.length}/${DISPLAY_LIMITS.placeIntro}`}>
                <Textarea id={`${id}-intro`} rows={10} maxLength={2000} value={state.introText} onChange={(e) => setState({ ...state, introText: e.target.value })} />
              </FormField>
              <FormField label="대표 키워드" htmlFor={`${id}-kw`} help="쉼표로 나눠 주세요. 띄어쓰기는 자동으로 빠져요. 스마트플레이스에는 한 칸에 하나씩 넣어요.">
                <Input id={`${id}-kw`} value={state.keywordsText} maxLength={400} onChange={(e) => setState({ ...state, keywordsText: e.target.value })} />
              </FormField>

              <CopyBlock title="소개글 (플레이스 소개란에 붙여 넣기)" text={state.introText} copyLabel="소개글 복사" max={DISPLAY_LIMITS.placeIntro} testId="place-intro-copy" />
              {keywords.length > 0 && <KeywordChips keywords={keywords} />}

              <PrePublishCheck
                shopId={shop.id}
                surface="place"
                targetId={saver.postId}
                ensureSaved={async () => (await saveNow())?.id ?? null}
                items={[
                  { path: "introText", label: "소개글", text: state.introText, source: state.introText === state.original ? "ai" : "owner" },
                  ...keywords.map((k, i) => ({ path: `placeKeywords[${i}]`, label: "대표 키워드", text: k, source: "ai" as const })),
                ]}
              />
              <Button
                size="lg"
                block
                loading={saver.saving}
                data-testid="save-draft"
                onClick={saveNow}
              >
                {saver.postId ? "고친 내용 저장" : "초안 저장"}
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
