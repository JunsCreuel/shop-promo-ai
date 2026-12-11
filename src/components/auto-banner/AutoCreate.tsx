"use client";

import { LOGOS_MAX, logoDataUrl } from "./logoFile";
import { CloseMark } from "@/components/ui/CloseMark";
import { BLOG_OPEN, CARDS_OPEN, COUPON_OPEN, MENU_OPEN, fitDraft } from "./productRules";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BANNER_SIZES, exportPixels, screenPixels } from "../banner-editor/templates";
import { addWatermark } from "../banner-editor/watermark";
import type { MenuItem as ClientMenuItem } from "@/lib/clients/clients";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import {
  DEFAULT_OPTIONS,
  EMPTY_SHOP,
  SIZE_SHORT,
  type AutoOptions,
  type MenuItem,
  type ShopInput,
} from "./options";
import { composeStyled, type SetItem } from "./compose";
import { composeFree } from "./composeFree";
import { shipCheck } from "./shipCheck";
import { normalizePlan, type LayoutPlan } from "./layoutPlan";
import { buildContent, type AiCopy } from "./copy";
import { PALETTES, withAccent } from "./palettes";
import { STYLE_IDS, STYLE_PRESETS, orientationOf, type StyleId } from "./presets";
import { moodFrom, parsePrompt, type Parsed } from "./parse";
import { clearPrompt, peekPrompt } from "./promptStore";
import {
  clearLoginReturn,
  clearOrderDraft,
  markLoginReturn,
  peekLoginReturn,
  readFormDraft,
  readOrderDraft,
  saveFormDraft,
  saveOrderDraft,
} from "./formDraft";
import { LOGIN_PATH } from "@/lib/auth/constants";
import { clearPendingOrder, readPendingOrder, savePendingOrder } from "./pendingOrder";
import { PhotoFirst } from "./PhotoFirst";
import { menuHandoffQuery } from "@/components/menu-board/handoff";
import { CreateChat } from "./agent/CreateChat";
import { isPassed } from "./agent/arrows";
import { contactOf, freshStart } from "./agent/chatApply";
import { PERSONAL_SIZES, goodHidden } from "./agent/goods";
import {
  EMPTY_BRIEF,
  INDUSTRIES,
  briefSituationText,
  briefText,
  missingOf,
  ownCopy,
  shopForForm,
  type Brief,
  type IndustryId,
} from "./brief";
import { isWebEventId } from "./webEvents";
import { WEB_KEYS, eventSafeSlots, isWebGoods, webLooks, webSituationText } from "./agent/webFlow";
import {
  FULL_SIZE_ASPECT,
  LOOK_INFO,
  briefLooks,
  draftFrom,
  fullCost,
  fullCount,
  gridItems,
  isFullSize,
  lookChoices,
  ownerLines,
  photoFirstLooks,
  pickTitle,
  type CustomerLook,
} from "./fullEngine";
import { CLOSED_INDUSTRIES, situationById } from "./situations";
import { treatmentPoints } from "./medicalAd";
import { MakeProgress } from "./MakeProgress";
import { makeSteps, type PhotoSetState, type SlotState } from "./makeSteps";
import { FullResults, type FullJob } from "./FullResults";
import { DesignPanel } from "./agent/DesignPanel";
import { OrderSummary } from "./agent/OrderSummary";
import { TalkLines } from "./agent/TalkLines";
import { useWide } from "./agent/useWide";
import type { TalkLine } from "./agent/agentTalk";
import { UNDERSTAND_OPEN } from "./agent/understandCheck";
import { accountOf, makeUseLabel, remainLabel, usedTail, type Account } from "./usage";
import { TRIAL_LOCK_LABEL, trialLocked } from "@/lib/credits/trialLock";
import { firstShown, fullJobFromDesign } from "./fullSave";
import { wantsDrawing, wishLooks } from "./wish";
import { OptionsPanel } from "./OptionsPanel";
import {
  callAnalyze,
  callCutout,
  callFill,
  callHero,
  callImage,
  callResearch,
  photoData,
  researchBlock,
  shrinkForAi,
  sourceMessage,
  wantsResearch,
  type AiResult,
  type AiSource,
  type ImageResponse,
  type MarketResearch,
} from "./aiClient";
import { applyEdit, callEdit, callReview, withPhoto, type EditResult } from "./aiEdit";
import { LiveCanvas } from "./LiveCanvas";
import { loadDesign, saveDesign } from "./designsClient";
import type { Layer } from "../banner-editor/templates";
import type { ShopProfile } from "@/lib/profile/types";
import { tasteLooks } from "@/lib/taste/tasteLooks";
import { EMPTY_TASTE, type ShopTaste } from "@/lib/taste/tastes";
import type { FirstOffer } from "./agent/firstOffer";
import { onCredits } from "./aiClient";
import { RecentWorks } from "@/components/layout/RecentWorks";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { pingFunnel } from "@/components/funnel/ping";
import { lookFromText, type PhotoLook } from "./looks";
import {
  SCENE_FONTS,
  SCENE_FONT_LABELS,
  buildScene,
  type SceneFont,
  type SceneSpec,
} from "../scene3d/spec";
import { canRender3d, renderScene } from "../scene3d/render";
import {
  blogPhotosAllowed,
  cardsAllowed,
  CREDIT_COST,
  FULL_TICKET_MS,
  perkLabel,
  perkLockedMessage,
  researchAllowed,
  screenOnly,
  sizeAllowed,
  styleAllowed,
  unlockLabel,
  watermarkOn,
  type CreditStatus,
} from "@/lib/credits/plans";

/**
 * 자동 제작 화면 (/create). 입력창 하나 + 조건 설정 → 고른 크기·스타일로 디자인 1장.
 * - AI 담당자(Claude, /api/auto/analyze)가 문장·가게 홈페이지·메뉴판 사진을 읽고 문구·스타일을 정한다.
 * - 가이드 스타일(presets.ts): AI 그림(fal.ai)을 바탕에 깔고 글씨를 얹는다 (모든 크기).
 * - 예전 매장 배너형(설계도)으로 저장한 디자인은 다시 열어 보기만 한다.
 * - 원장님이 조건 설정에서 직접 바꾼 값은 AI 가 덮어쓰지 않는다.
 * - 크레딧은 서버가 센다 (lib/credits). 새 디자인은 분석 때 200크레딧 + 첫 설계·첫 사진 쿠폰(ticket), 다시 만들기·말로 고치기는 따로.
 */

const INPUT =
  "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink";

type AiState = {
  status: "idle" | "loading" | "done" | "off" | "error";
  message?: string;
  result?: AiResult;
  source?: AiSource;
};
type ResearchState = {
  status: "loading" | "done" | "locked" | "error";
  message?: string;
  research?: MarketResearch;
} | null;

/** AI 가 찾은 값으로 빈 칸만 채운다 (사장님이 양식에 적은 값이 먼저) */
function mergeAi(prev: ShopInput, r: AiResult["shop"]): ShopInput {
  const next = { ...prev };
  for (const k of ["name", "intro", "phone", "benefit", "period"] as const)
    if (!prev[k].trim() && r[k].trim()) next[k] = r[k].trim();
  const menus = r.menus
    .filter((m) => m.name.trim())
    .map((m) => ({ name: m.name.trim(), price: m.price.trim() }));
  if (menus.length && !prev.menus.some((m) => m.name.trim())) next.menus = menus.slice(0, 8);
  return next;
}

/** 결과 한 장의 상태 (가이드 스타일 그림). mode "shop" = 예전 매장 배너형으로 저장한 디자인을 다시 연 것 */
type Result = {
  mode: "style" | "shop";
  style: StyleId;
  sizeId: string;
  status: "loading" | "done" | "error" | "off";
  message?: string;
  photo?: string;
  /** 트렌디 배치용 누끼(배경 지운 주인공) 사진 */
  cutout?: string | null;
  /** AI 사진 시안 여러 장 (한 번에 4장, 고르면 photo 가 바뀜) · 고른 번호 · 시안별 누끼 */
  photos?: string[];
  pickPhoto?: number;
  /** 시안마다 스타일 (추천 스타일이면 시안 4장이 서로 다른 스타일) */
  draftStyles?: StyleId[];
  /** AI 배치 설계도 (2026-10-27 B): 고른 시안의 설계도 · 시안 4장의 설계도 */
  plan?: LayoutPlan;
  draftPlans?: LayoutPlan[];
  /** 시안마다 사진을 아직 그리는 중인지 (글자 배치는 먼저 보여 주고 사진은 오는 대로 채운다, 2026-11-10 속도) */
  pending?: boolean[];
  /** 그릴 때만 쓰는 표시: 사진 자리를 비워 둔 채 그린다 */
  wait?: boolean;
  /** 3D 디자인 배너 (2026-11-11): 사진 대신 입체 장면을 브라우저가 그린다. 사진을 따로 넣으면(photo) 평면 배치로 돌아간다 */
  scene?: boolean;
  /** 3D 제목 글꼴을 손님이 바꾼 것 (없으면 설계도 글꼴) */
  sceneFont?: SceneFont;
  /** 그릴 때만 쓰는 표시: 몇 번째 시안인지 (장면 구성이 시안마다 다르다) */
  variant?: number;
  /** 시안 4장 중 하나를 골랐는지 (고르기 전에는 4장을 나란히 보여 준다) */
  picked?: boolean;
  cutouts?: Record<number, string | null>;
  photoStatus: "idle" | "loading" | "error" | "off";
  photoMsg?: string;
  /** 다시 만든 횟수 */
  regen: number;
  /** 새 디자인 쿠폰 (첫 설계·첫 사진은 크레딧을 더 쓰지 않음) */
  ticket?: string | null;
  /** 말로 고친 버전들 (원본은 위 값으로 그린다) */
  versions?: {
    item: SetItem;
    summary: string;
    manual?: boolean;
    review?: boolean;
    issues?: string[];
    patch?: EditResult;
  }[];
  /** AI 검수 상태 (새 디자인마다 한 번 자동, 그 뒤엔 버튼으로) */
  review?: "loading" | "done" | "error";
  reviewMsg?: string;
  /** 보고 있는 버전 (-1 이면 원본) */
  view?: number;
  editing?: boolean;
  editMsg?: string;
  /** 내 디자인에서 불러온 것 (원본·다시 만들기 없음) */
  loaded?: boolean;
};

const CHOSEN_LABEL: Partial<Record<keyof AutoOptions, string>> = {
  purpose: "용도",
  tone: "문구 말투",
  audience: "손님층",
  sizes: "크기",
  color: "주 색",
  preset: "디자인 스타일",
  look: "사진 느낌",
};
/** 추천 스타일이 4개가 안 될 때 채우는 스타일 (사진형·트렌디형을 섞어 시안이 서로 달라 보이게) */
const DRAFT_FILL: StyleId[] = [
  "trend_event",
  "trend_clean",
  "directors_cut",
  "trend_pop",
  "opt_out_editorial",
  "trend_premium",
  "trend_soft",
];
const TREND_IDS = STYLE_IDS.filter((st) => Boolean(STYLE_PRESETS[st].layout));
/** 이 결과에 누끼 사진이 필요한지 (설계도면 누끼 자리일 때만, 아니면 트렌디 배치) */
const needsCut = (res: Pick<Result, "mode" | "style" | "plan">) =>
  res.mode === "style" &&
  (res.plan ? res.plan.photo === "cutout" : Boolean(STYLE_PRESETS[res.style].layout));
/** 분석 결과의 설계도 (2개 이상이면 시안을 설계도로 만든다) */
const plansOf = (r?: AiResult | null): LayoutPlan[] =>
  (r?.layouts ?? [])
    .map((x) => normalizePlan(x, STYLE_IDS, TREND_IDS))
    .filter((x): x is LayoutPlan => Boolean(x))
    .slice(0, 4);

/** 사용자가 적은 값은 두고, 문장에서 새로 알아낸 값만 덮어쓴다 */
function mergeShop(prev: ShopInput, p: Parsed): ShopInput {
  const next = { ...prev };
  for (const [k, v] of Object.entries(p.shop))
    if (v !== undefined && v !== "") (next as Record<string, unknown>)[k] = v;
  return next;
}

/** 크기는 하나만: 문장·AI 가 여러 개를 말해도 첫 번째만 쓴다 */
const one = (sizes: string[] | undefined) => (sizes?.length ? sizes.slice(0, 1) : undefined);

export default function AutoCreate({
  initialName = "",
  initialIndustry = "",
  personal = false,
  initialCredits,
  initialDesignId,
  initialShop,
  initialTaste = EMPTY_TASTE,
  initialOffer = null,
  owner = "",
  resumeDraft = false,
  initialWish = "",
  clientMenu = [],
  forClient = false,
  shopFiles,
}: {
  /** 관리자가 고른 관리 가게에 올려 둔 로고 · 가게 사진 */ shopFiles?: {
    logos: string[];
    photos: string[];
  };
  /** 관리자가 고른 관리 가게로 연 만들기 */ forClient?: boolean;
  /** 관리자가 고른 가게의 대표 색 · 느낌 */ initialWish?: string;
  /** 관리자가 고른 가게의 메뉴 · 가격 (있으면 쓰던 주문서 없이 새로, 메뉴 이름을 말하면 가격을 채움) */ clientMenu?: readonly ClientMenuItem[];
  initialName?: string;
  initialIndustry?: string;
  personal?: boolean;
  initialCredits?: CreditStatus | null;
  initialDesignId?: string | null;
  initialShop?: ShopProfile;
  /** 기억한 디자인 취향 */ initialTaste?: ShopTaste;
  /** PROMO 가 먼저 권하는 홍보물 */ initialOffer?: FirstOffer | null;
  /** 로그인한 계정 (3단계 이어서 하기를 계정별로, P-008 R2) */ owner?: string;
  /** 내 디자인·메뉴의 "이어서 만들기"로 옴 (?draft=1, P-013 ②) */ resumeDraft?: boolean;
}) {
  const router = useRouter();
  // 첫 화면에서 넘어온 입력 (새로고침하면 없음)
  const [handoff] = useState(() => peekPrompt());
  // 같은 탭에서 쓰던 주문서 (메뉴판·쿠폰 등 다른 화면에 갔다가 뒤로 오면, 2026-11-25 컨설팅 P0-2). 첫 화면 문장이나 내 디자인으로 왔으면 새로
  // 이어서 만들기 (P-013 ②): 탭을 닫았다 와도 이 계정이 2단계까지 적던 주문서 (7일, 전화·주소는 마이페이지 가게 정보로 다시 채움)
  // 카드뉴스 대화에서 이어 온 부탁 (arrows.ts) — 말은 CreateChat 이 보낸다
  const [passed] = useState(() => isPassed("promo"));
  // 관리 가게로 들어오면 다른 가게 · 개인 탭에서 쓰던 주문서를 이어 붙이지 않는다
  const fresh = forClient;
  const [saved] = useState(() =>
    !fresh && !handoff && !passed && !initialDesignId && resumeDraft ? readOrderDraft(owner) : null,
  );
  const [draft] = useState(
    () => saved ?? (!fresh && !handoff && !passed && !initialDesignId ? readFormDraft() : null),
  );
  // 로그인 전 "만들기"를 누르고 로그인하고 돌아옴 (P-013 ①): 적은 것 그대로 2단계부터, 넣은 사진도 (같은 탭 메모리)
  const [loginBack] = useState(() => (draft && owner ? peekLoginReturn() : null));
  // 3단계(사진·글 확인)에서 나갔다 온 주문 — 같은 계정·쿠폰 기한 안이면 3단계부터 다시 (P-008 R2 2026-11-25, 차감은 이미 2단계에서 됨)
  const [resume] = useState(() =>
    !fresh && !handoff && !passed && !initialDesignId && owner ? readPendingOrder(owner) : null,
  );
  const [first] = useState(() => (handoff?.go ? parsePrompt(handoff.text) : null));
  const [text, setText] = useState(handoff?.text ?? "");
  const [photos, setPhotos] = useState<string[]>(handoff?.photos ?? loginBack?.photos ?? []);
  // 초안이 있으면 그 탭(가게/개인)으로, 없으면 가입 질문의 답
  const personalNow = draft ? draft.mode === "personal" : personal;
  const [opt, setOpt] = useState<AutoOptions>(() => {
    const base = { ...DEFAULT_OPTIONS, ...(handoff?.opt ?? {}) };
    // 첫 화면에서 직접 고른 값이 문장보다 먼저
    const fromText = Object.fromEntries(
      Object.entries(first?.opt ?? {}).filter(
        ([k]) => !handoff?.touched.includes(k as keyof AutoOptions),
      ),
    );
    // 초안에 남은 상품·목적 (상황을 고를 때 골라 둔 것, P-013)
    const fromDraft = {
      ...(draft?.purpose ? { purpose: draft.purpose } : {}),
      ...(draft?.size && BANNER_SIZES.some((b) => b.id === draft.size)
        ? { sizes: [draft.size] }
        : {}),
    };
    const merged = { ...base, ...fromText, ...fromDraft };
    const sizes = one(merged.sizes) ?? DEFAULT_OPTIONS.sizes;
    // 요금제에서 못 쓰는 스타일·크기를 골라 왔으면 쓸 수 있는 것으로 바꾼다
    const plan = initialCredits && !initialCredits.unlimited ? initialCredits.plan : null;
    const allowed = plan && !sizeAllowed(plan, sizes[0]) ? ["xbanner"] : sizes;
    return {
      ...merged,
      // 개인으로 시작하면 개인 탭 상품(블로그 포스팅 사진 · 웹 배너 · 온라인 홍보물) 가운데서 (2026-11-24)
      sizes: personalNow && !PERSONAL_SIZES.includes(allowed[0] ?? "") ? ["sns"] : allowed,
      // 스타일은 고르지 않는다: 시안 4장이 서로 다른 스타일로 나온다 (2026-10-27 사용자 지시)
      preset: "auto",
    };
  });
  // 가게 이름은 미리 채우지 않는다 (2026-11-22 사용자 "여기에 내 이름이 왜 들어가 있지, 빼 줬으면": 가입 질문의 "이름이나 업장명" 답이 그대로 포스터 글이 됨). 업종만 미리 채운다
  // 가게 이름·전화는 마이페이지에서 저장한 가게 정보로 미리 채운다 (2026-11-22 결정 15, 가입 질문 답은 쓰지 않음)
  const [shop, setShop] = useState<ShopInput>(
    () =>
      (draft ? { ...draft.shop, phone: draft.shop.phone || initialShop?.phone || "" } : null) ?? {
        ...(first ? mergeShop(EMPTY_SHOP, first) : EMPTY_SHOP),
        ...(initialName && !first?.shop.name ? { name: initialName } : {}),
        ...(initialShop?.phone && !first?.shop.phone ? { phone: initialShop.phone } : {}),
      },
  );

  const [parsed, setParsed] = useState<Parsed | null>(first);
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontsTick, setFontsTick] = useState(0);
  const [ai, setAi] = useState<AiState>({ status: "idle" });
  // 입력 양식 (가게 이름·메뉴·혜택 등은 shop, 업종·알릴 내용·주소·등장 인물은 brief)
  const [taste, setTaste] = useState(initialTaste);
  const [brief, setBrief] = useState<Brief>(
    () =>
      (draft?.brief
        ? {
            ...draft.brief,
            copyMode: "auto",
            address: draft.brief.address || initialShop?.address || "",
          }
        : null) ?? {
        ...EMPTY_BRIEF,
        wish: initialWish,
        address: initialShop?.address ?? "",
        content: handoff?.text ?? "",
        industry:
          INDUSTRIES.some((i) => i.id === initialIndustry) &&
          !CLOSED_INDUSTRIES.has(initialIndustry as IndustryId)
            ? (initialIndustry as Brief["industry"])
            : "",
      },
  );
  const [missing, setMissing] = useState<string[]>([]);
  // 가게 ↔ 개인 탭 (2026-11-24 사용자): 처음은 가입 질문의 답, 가게를 하는 사람도 개인으로 만들 수 있다
  const [mode, setMode] = useState<"shop" | "personal">(
    draft?.mode ?? (personal ? "personal" : "shop"),
  );
  // 고르는 화면(넓은 주문서) → 만들기를 누르면 결과 화면. 내 디자인에서 열면 바로 결과 화면
  const [step, setStep] = useState<"form" | "result">(
    initialDesignId || resume ? "result" : "form",
  );
  // 대화형 만들기 (P-019): 예전 1·2단계 대신 대화 차례 — 차례는 주문서 값에서 계산하므로 따로 두지 않는다. 새로 만들기를 누르면 key 로 대화를 새로
  const [chatKey, setChatKey] = useState(0);
  // 만들기 첫 화면(가운데 입력창)인 동안은 오른쪽 디자인 패널을 펴지 않는다 (P-020 A, 대표 문서 1 "디자인 고르기는 입력한 뒤")
  useEffect(() => {
    if (loginBack) clearLoginReturn();
  }, [loginBack]);
  /**
   * 새로 만들기: 적던 대화를 비운다 — 업종 · 홍보 · 가게 이름 · 상품까지 (P-029 A 1, 2026-12-01 손님 시험: 앞 대화의 업종 · 이름 · 전단지가 남아 묻지 않고 넘어갔음).
   * 전화 · 주소는 그대로, 가게 이름은 마이페이지 이름으로 돌아가 대화에서 "○○ 맞나요?"로 다시 확인받는다 (chatApply.freshStart).
   */
  function resetChat() {
    const f = freshStart(brief, shop, initialName);
    setBrief(f.brief);
    setShop(f.shop);
    touched.current.delete("sizes");
    setOpt((o) => ({ ...o, sizes: mode === "personal" ? ["sns"] : DEFAULT_OPTIONS.sizes }));
    setPhotos([]);
    setMenuImages([]);
    // 로고 줄은 필요할 때만 넣는 선택 기능 (2026-12-08 대표 "필수기능은 아니고") — 다음 홍보물에 따라붙지 않게
    setLogos([]);
    setMissing([]);
    clearOrderDraft();
    setChatKey((k) => k + 1);
    topRef.current?.scrollTo?.({ top: 0 });
    window.scrollTo({ top: 0 });
  }
  useEffect(() => {
    if (step !== "form") return;
    const d = { shop, brief, mode, size: opt.sizes[0], purpose: opt.purpose };
    saveFormDraft(d);
    // 이어서 만들기 (P-013 ②): 대화를 시작했고(알릴 내용이나 홍보를 고름) 이 화면에서 아직 주문하지 않았으면 이 기기에 계정별로 (주문하면 runAi 가 지움)
    if (owner && (brief.content.trim() || brief.situation) && ai.status === "idle")
      saveOrderDraft(owner, d);
  }, [shop, brief, mode, step, opt.sizes, opt.purpose, owner, ai.status]);
  const [fill, setFill] = useState<{ busy: boolean; msg: string | null }>({
    busy: false,
    msg: null,
  });
  // 메뉴판·가격표·전단 사진 (AI 가 읽음, 배너에는 안 들어감)
  const [menuImages, setMenuImages] = useState<string[]>(() => loginBack?.docs ?? []);
  // 아래 로고 줄 (2026-12-08 대표 "로고 줄 진행해줘"): 기관 · 후원 로고 4개까지, 투명을 지키는 PNG 로 줄여 둠
  const [logos, setLogos] = useState<string[]>(() => loginBack?.logos ?? []);
  // 원장님이 조건 설정에서 직접 바꾼 항목 (AI 가 덮어쓰지 않음)
  const touched = useRef(new Set<keyof AutoOptions>(handoff?.touched ?? []));
  const req = useRef(0);
  const [result, setResult] = useState<Result | null>(null);
  // 내 디자인 자동 저장: 지금 디자인의 문서 id, 이미 올린 사진(data URL → 주소), 마지막으로 저장한 내용
  const designIdRef = useRef<string | null>(initialDesignId ?? null);
  const uploaded = useRef(new Map<string, string>());
  const lastSaved = useRef("");
  const snapshotRef = useRef<(() => string | null) | null>(null);
  // 결과 그림을 파일로 뽑는 함수 (다운로드 버튼)
  const exportRef = useRef<
    ((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null
  >(null);
  const [downloading, setDownloading] = useState(false);
  const { save: saveImages, retry: saveRetry } = useSaveFiles();
  const [savedId, setSavedId] = useState<string | null>(null);
  // 새 엔진(전체 렌더) 결과 — 포스터·SNS 피드 (2026-11-19)
  const [fullJob, setFullJob] = useState<FullJob | null>(null);
  // 사진 먼저 단계에 있는 작업 (사진·글을 고르면 fullJob 으로 넘어가 그리기 시작)
  const [photoPrep, setPhotoPrep] = useState<{ job: FullJob; photos: boolean } | null>(() =>
    resume ? { job: resume.job, photos: resume.photos } : null,
  );
  // 만드는 과정 보여 주기 (2026-11-19): 만들기를 누른 때·넣은 사진 장수·위에 보일 한 줄, 장마다 상태. 처음 만들기가 끝나면 멈춘다 (다시 그리기는 칸에서)
  // B9 (P-018, 2026-11-28 팀장 "사진 고르기에서 0:41 로 멈췄다가 디자인 단계에서 0부터 다시 셈"): 분석 → 사진 → 디자인을 한 시계로.
  // 손님이 사진·글을 고르는 동안(pausedAt)은 "고르는 중"으로 멈춰 두고, 다 고르면 멈춘 자리부터 이어 센다
  const [make, setMake] = useState<{
    at: number;
    photos: number;
    summary: string;
    pausedAt?: number;
  } | null>(null);
  const [slotStates, setSlotStates] = useState<SlotState[] | null>(null);
  // 사진 먼저의 사진 2장 (분석과 같은 패널·같은 시계로 이어 보임, P-013 기다림 — 병렬 없이 화면만, 차감 그대로)
  const [photoSet, setPhotoSet] = useState<PhotoSetState | null>(null);
  const makeDone = useRef(false);
  // 내 디자인에서 다시 연 새 홍보물의 저장된 그림 (2026-11-19 보안 점검 1번)
  const [fullSaved, setFullSaved] = useState<(string | null)[] | undefined>(undefined);
  const fullSeq = useRef(0);
  // 진행 중인 만들기 요청 키 (끝나면 비움)
  const makeKey = useRef<string | null>(null);
  const [credits, setCredits] = useState<{ balance: number | null; out: boolean; outMsg?: string }>(
    {
      balance: initialCredits && !initialCredits.unlimited ? initialCredits.balance : null,
      out: false,
    },
  );
  useEffect(
    () =>
      onCredits((e) =>
        setCredits(
          "out" in e
            ? (c) => ({ ...c, out: true, outMsg: e.message })
            : { balance: e.balance, out: false },
        ),
      ),
    [],
  );
  // 비동기 응답 안에서 지금 올린 사진이 있는지 보려고
  const photosRef = useRef<string[]>(photos);
  // 시장 조사 (요청 문장에 "평균 가격·주변 시세·다른 가게 참고"가 있을 때만, 프로부터 200크레딧)
  const [research, setResearch] = useState<ResearchState>(null);
  const researchRef = useRef("");
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  /** 원장님이 직접 고른 조건을 AI 에게 알려 줄 글 */
  function chosenText(o: AutoOptions): string {
    const lines = [...touched.current].flatMap((k) =>
      CHOSEN_LABEL[k] ? [`${CHOSEN_LABEL[k]}: ${JSON.stringify(o[k])}`] : [],
    );
    if (o.style.trim()) lines.unshift(`스타일: ${o.style.trim()}`);
    return lines.join("\n");
  }

  /** AI 결과로 조건을 채운다 (원장님이 직접 고른 항목은 그대로) */
  function mergeOpt(cur: AutoOptions, r: AiResult, ruleSizes: boolean): AutoOptions {
    const keep = (k: keyof AutoOptions) => touched.current.has(k);
    const sizes = r.design.sizes.filter((x) => BANNER_SIZES.some((b) => b.id === x));
    return {
      ...cur,
      purpose: keep("purpose") ? cur.purpose : r.design.purpose,
      tone: keep("tone") ? cur.tone : r.design.tone,
      audience: keep("audience") ? cur.audience : r.design.audience,
      mood: r.design.mood,
      sizes: keep("sizes") || ruleSizes || !sizes.length ? cur.sizes : sizes.slice(0, 1),
    };
  }

  /** 이번에 만들 크기·스타일 */
  function planOf(o: AutoOptions, r: AiResult | null): Pick<Result, "mode" | "style" | "sizeId"> {
    const sizeId = o.sizes[0] ?? "xbanner";
    const aiStyle = r?.design.styles.find((s) => s in STYLE_PRESETS) ?? "directors_cut";
    return { mode: "style", style: o.preset === "auto" ? aiStyle : o.preset, sizeId };
  }

  async function runAi(
    t: string,
    o: AutoOptions,
    images: string[],
    ruleSizes: boolean,
    rule: Partial<ShopInput> = {},
  ) {
    const id = ++req.current;
    designIdRef.current = null;
    setSavedId(null);
    setResult(null);
    setFullJob(null);
    setPhotoPrep(null);
    // 새 주문 → 예전 3단계 주문은 이어서 하지 않는다 (P-008 R2)
    clearPendingOrder();
    setResearch(null);
    researchRef.current = "";
    if (wantsResearch(t)) {
      const plan = initialCredits && !initialCredits.unlimited ? initialCredits.plan : null;
      if (plan && !researchAllowed(plan)) setResearch({ status: "locked" });
      else {
        setResearch({ status: "loading" });
        const rr = await callResearch(t, {
          name: (rule.name ?? shop.name).trim(),
          category: "",
          address: "",
        });
        if (id !== req.current) return;
        if (rr.kind === "ok") {
          setResearch({ status: "done", research: rr.research });
          researchRef.current = researchBlock(rr.research);
        } else
          setResearch({
            status: "error",
            message: rr.kind === "off" ? "시장 조사 기능이 아직 연결되지 않았어요." : rr.message,
          });
      }
    }
    const material = researchRef.current ? `${t}\n\n${researchRef.current}` : t;
    // 사장님이 넣은 사진이 있으면 AI 가 그 사진 색감·분위기에 맞춰 고르게 같이 보낸다
    const own = photosRef.current[0]
      ? await photoData(photosRef.current[0], 1024, 0.8).catch(() => null)
      : null;
    if (id !== req.current) return;
    // 만들기 요청 키: 이번 만들기가 끝날 때까지 같은 키 (두 번 눌러도 서버가 한 번만 차감, 보안 점검 2번)
    const requestKey = makeKey.current ?? (makeKey.current = crypto.randomUUID());
    // 웹배너는 업종 규칙 없이 (P-028 C · 약속 docs/agents/round1/P-027-web-banner.md 3장 "industryId 보내지 않음")
    const web = isWebGoods(o.sizes[0]);
    const industryNow: IndustryId | "" = web ? "" : brief.industry;
    const r = await callAnalyze(material, chosenText(o), images, own ? [own] : [], {
      industry: industryNow || undefined,
      size: o.sizes[0],
      purpose: o.purpose,
      requestKey,
      situation: brief.situation || undefined,
    });
    if (makeKey.current === requestKey) makeKey.current = null;
    if (id !== req.current) return; // 더 새 요청이 있음
    if (r.kind !== "ok") {
      setAi(r.kind === "off" ? { status: "off" } : { status: "error", message: r.message });
      // 새 엔진 상품은 분석이 있어야 그린다 (문구·주인공을 분석에서 받음)
      if (isFullSize(o.sizes[0])) return;
      // AI 담당자 없이도 고른 스타일 그림은 만든다
      const plan = planOf(o, null);
      if (plan.mode === "style")
        void start(id, { ...plan, status: "done", photoStatus: "idle", regen: 0 }, o);
      return;
    }
    // 주문이 들어갔다 → 이어서 만들기 초안은 지운다 (3단계부터는 P-008 R2 이어서 하기가 맡음)
    clearOrderDraft();
    const next = mergeOpt(o, r.result, ruleSizes);
    setShop((s) => mergeAi(s, r.result.shop));
    setOpt(next);
    setParsed((p) => p ?? { shop: {}, opt: {}, url: null, found: [] });
    setAi({ status: "done", result: r.result, source: r.source });
    // 새 엔진 상품(포스터·SNS 피드): 서로 다른 기법 4장(무료 체험 2장)을 전체 렌더로 (2026-11-19 손님 화면 연결)
    const fullSize = o.sizes[0];
    if (isFullSize(fullSize)) {
      const copy = brief.copyMode === "own" ? ownCopy(brief.own) : r.result.copy;
      // 상황 때문에 숨긴 칸(메뉴·혜택)은 AI 가 채운 것도 넣지 않는다 (2026-11-20 C-2)
      const shopNow = shopForForm(mergeAi({ ...shop, ...rule }, r.result.shop), brief);
      // 웹배너 조건 줄 ("5만 원 이상 구매 시")은 사장님 줄로 밑그림에 그대로 (가게 상황 칸 값과 같은 꼴)
      const sitNow = web ? webSituationText(brief) : briefSituationText(brief);
      // 시술 홍보: 큰 글자는 시술 이름 하나, 작은 글은 본문 · 항목 설명 (treatmentPoints)
      const treat = brief.situation === "clinic-treatment" && brief.copyMode !== "own";
      const made = draftFrom(
        shopNow,
        treat ? { ...copy, points: [] } : copy,
        brief.copyMode === "own"
          ? (copy.titles[0] ?? "")
          : pickTitle(copy.titles, situationById(brief.situation)?.label),
        sitNow,
        [brief.content],
      );
      const draft = fitDraft(
        fullSize,
        treat
          ? {
              ...made,
              label: "",
              headline: (brief.extra.treatment ?? "").trim().slice(0, 40) || made.headline,
              points: treatmentPoints(brief.extra.treatment ?? "", made.points, copy),
            }
          : made,
        industryNow,
      );
      const trial = Boolean(
        initialCredits && !initialCredits.unlimited && initialCredits.plan === "free",
      );
      const photo = photosRef.current[0]
        ? await photoData(photosRef.current[0], 1600, 0.88).catch(() => null)
        : null;
      if (id !== req.current) return;
      setFullSaved(undefined);
      const sitNowRow = situationById(brief.situation);
      // 사진 먼저 (2026-11-25): 음식점·카페 · 사장님 사진 없음 · 상품·가격 상황 · 유료 → 글자 없는 사진 2장 고르기 → 글 확인 → 그리기
      // 그림체로 그려 달라고 했으면 사진을 먼저 만들지 않는다
      const photoFirst =
        !wantsDrawing(brief.wish) &&
        !trial &&
        !photo &&
        (industryNow === "food" || industryNow === "cafe") &&
        (!sitNowRow || sitNowRow.hero === "product" || sitNowRow.hero === "number");
      // 디자인을 직접 안 골랐으면 말한 디자인 요청에 어울리는 것부터 (대표 2026-12-04)
      const wanted = brief.looks.length
        ? brief.looks
        : wishLooks(brief.wish, brief.industry, situationById(brief.situation), fullSize).slice(
            0,
            2,
          );
      const job: FullJob = {
        id: ++fullSeq.current,
        ticket: r.ticket ?? null,
        // 서버 쿠폰 기한과 같게 (③ 나머지 2장을 나중에 받아도 무료, 조금 일찍 끝나게 1분 뺌)
        ticketUntil: Date.now() + FULL_TICKET_MS - 60_000,
        sizeId: fullSize,
        draft,
        aspect: FULL_SIZE_ASPECT[fullSize],
        // 관리자 예시 그림용 (2026-11-20 상황별 예시): 주소에 ?one=1 이면 첫 디자인 한 장만 그린다 (관리자만, 손님 흐름은 그대로)
        // 웹배너 = 웹배너 틀 셋에서 (고른 것 먼저, 남은 칸은 이벤트 · 올릴 곳 추천 — webFlow webLooks)
        looks: ((l: CustomerLook[]) =>
          photoFirst ? photoFirstLooks(l, brief.industry, fullSize) : l)(
          (web
            ? webLooks(
                brief.looks,
                fullCount(trial),
                brief.situation,
                brief.extra[WEB_KEYS.place],
                brief.extra[WEB_KEYS.item],
                Boolean(photo),
              )
            : // 개인 탭(온라인 피드) · 웹배너 이벤트면 스티커 → 컬러 블록 (서버 WEB_EVENT_LOOK_SWAP 과 같게, 목록에서도 뺌)
              eventSafeSlots(
                tasteLooks(
                  briefLooks(
                    wanted,
                    fullCount(trial, situationById(brief.situation)),
                    brief.industry,
                    situationById(brief.situation),
                    fullSize,
                  ),
                  taste,
                  {
                    chosen: wanted,
                    choices: lookChoices(brief.industry, situationById(brief.situation), fullSize),
                    situation: situationById(brief.situation),
                  },
                ),
                { personal: mode === "personal", situation: brief.situation },
                lookChoices(brief.industry, situationById(brief.situation), fullSize),
              )
          ).slice(
            0,
            initialCredits?.unlimited && new URLSearchParams(window.location.search).has("one")
              ? 1
              : 4,
          ),
        ),
        industry: industryNow,
        industryEn: web ? "" : (r.result.design.industry ?? ""),
        // 웹배너 주인공 = "어떤 상품을 파세요?" 답 (포스터 디자인팀 메모 4)
        subject: (web && (brief.extra[WEB_KEYS.item] ?? "").trim()) || r.result.design.subject,
        focus: web ? undefined : r.result.design.focus || undefined,
        bigWord: (r.result.copy.word ?? "")
          .replace(/[^A-Za-z]/g, "")
          .toUpperCase()
          .slice(0, 14),
        situation: brief.situation,
        wish: brief.wish.trim() || undefined,
        // 웹배너 올릴 곳 id (P-028 C, 팀장 "place 를 요청에 실어 두면 그 커밋 뒤 바로 먹어요")
        place: web ? brief.extra[WEB_KEYS.place] || undefined : undefined,
        once: ownerLines(draft, shopNow, sitNow),
        items: gridItems(shopNow),
        // 상업 레이아웃의 아래 띠 (2026-11-24 사용자 레퍼런스: 모두 전화·주소가 있음)
        // 확인 카드 "전화 · 주소" 줄에 보인 값만 — 글 AI 가 주문 뒤 채운 전화는 넣지 않음, 비우면 빠짐 (P-029 C)
        contact: contactOf(shop, brief),
        photo,
        ...(logos.length ? { logos } : {}),
        watermark: trial,
        shopName: draft.shop,
      };
      // 문구 확인 칸 없이 바로 그린다 (2026-12-07 대표 "특징 줄마다 하나 이런 식으로 받지 말고, 채팅에서 판단해서 알아서 프롬프팅해 포스터로 완성") —
      // 음식점·카페 사진 먼저는 사진만 고르고 바로 그림. 문구는 대화 · 결과 뒤 "문구 수정"으로 고친다
      if (
        !photoFirst ||
        (initialCredits?.unlimited && new URLSearchParams(window.location.search).has("one"))
      ) {
        setPhotoPrep(null);
        clearPendingOrder();
        setFullJob(job);
      } else {
        setFullJob(null);
        setPhotoPrep({ job, photos: photoFirst });
        setPhotoSet("loading");
        // 나갔다 와도 이 단계부터 (P-008 R2)
        if (owner) savePendingOrder(owner, job, photoFirst);
      }
      return;
    }
    const plan = planOf(next, r.result);
    void start(
      id,
      { ...plan, status: "done", photoStatus: "idle", regen: 0, ticket: r.ticket },
      next,
      r.result,
    );
  }

  /** 결과 한 장 만들기 (가이드 스타일 그림) */
  async function start(id: number, base: Result, o: AutoOptions, r?: AiResult) {
    setResult(base);
    const plans = o.preset === "auto" && base.regen === 0 ? plansOf(r) : [];
    return photosRef.current.length
      ? applyOwnPhoto(id, base, photosRef.current[0], plans.length > 1 ? plans : [])
      : makePhoto(id, base, o, r);
  }

  /**
   * 사장님 사진을 배너 사진으로 넣는다. 저장해도 남게 data URL 로 바꾸고,
   * 트렌디 배치면 누끼도 만든다 (실패하면 원래 사진). 크레딧은 쓰지 않는다.
   */
  async function applyOwnPhoto(id: number, cur: Result, src: string, plans: LayoutPlan[] = []) {
    const trend = plans.length > 1 ? plans.some((pl) => pl.photo === "cutout") : needsCut(cur);
    setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
    const data = await photoData(src).catch(() => null);
    if (id !== req.current) return;
    if (!data)
      return setResult((x) =>
        x ? { ...x, photoStatus: "error", photoMsg: "넣은 사진을 읽지 못했어요." } : x,
      );
    const cut = trend ? await callCutout(data) : null;
    if (id !== req.current) return;
    // 설계도가 있으면 사장님 사진 한 장으로 설계도 4개의 시안을 보여 준다
    if (plans.length > 1)
      return setResult((x) =>
        x
          ? {
              ...x,
              style: plans[0].photoStyle,
              plan: plans[0],
              draftPlans: plans,
              photo: data,
              cutout: cut,
              photos: plans.map(() => data),
              cutouts: Object.fromEntries(plans.map((_, i) => [i, cut])),
              pickPhoto: 0,
              picked: false,
              photoStatus: "idle",
            }
          : x,
      );
    setResult((x) =>
      x
        ? {
            ...x,
            photo: data,
            cutout: cut,
            photos: undefined,
            cutouts: undefined,
            photoStatus: "idle",
          }
        : x,
    );
  }

  /**
   * 사진 만들기. 새 디자인 첫 사진은 시안 4장: 추천 스타일이면 서로 다른 스타일 4개(스타일마다 사진 1장),
   * 직접 고른 스타일·매장 배너형이면 같은 디자인에 사진 4장 (새 디자인 쿠폰으로 4번까지 무료).
   * "사진 다시 만들기"는 고른 스타일로 한 번에 4장 (CREDIT_COST.imageSet 200크레딧).
   */
  async function makePhoto(id: number, cur: Result, o: AutoOptions, r?: AiResult | null) {
    setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
    const first = Boolean(cur.ticket) && cur.regen === 0;
    const size = BANNER_SIZES.find((b) => b.id === cur.sizeId) ?? BANNER_SIZES[0];
    const pal = withAccent(PALETTES[o.mood][0], o.color);
    const bg = typeof pal.bg === "string" ? pal.bg : pal.bg.from;
    // 트렌디 배치는 자기 바탕색에 맞춘 사진을 받는다 (사진 가장자리가 바탕과 어울리게)
    const colorsOf = (st: StyleId) => {
      const sc = STYLE_PRESETS[st].scheme;
      return sc ? [sc.bg, o.color ?? sc.accent] : [pal.accent, bg];
    };
    // 고른 설계도가 있으면 그 설계도의 바탕색·강조색에 맞춘 사진을 받는다
    const shot = (st: StyleId, n: number) =>
      callImage(
        st,
        orientationOf(size.width, size.height),
        r?.design.subject ?? "",
        cur.plan ? [cur.plan.bg, o.color ?? cur.plan.accent] : colorsOf(st),
        o.mood,
        cur.ticket,
        r?.design.industry ?? "",
        true,
        o.look,
        n,
      );
    let res: ImageResponse;
    let styles: StyleId[] | undefined;
    let cutouts: Record<number, string | null> | undefined;
    // AI 배치 설계도가 있으면 시안 4장 = 설계도 4개 (설계도마다 사진 1장, 글자만인 설계도는 사진 없이)
    const plans = first && cur.mode === "style" && o.preset === "auto" ? plansOf(r) : [];
    // 3D 디자인 배너가 기본 (사진 느낌을 실사·일러스트 등으로 직접 고르면 예전처럼 사진을 만든다, WebGL 이 안 되는 기기도)
    if (plans.length > 1 && (o.look === "auto" || o.look === "3d") && canRender3d()) {
      setResult((x) =>
        x
          ? {
              ...x,
              scene: true,
              style: plans[0].photoStyle,
              plan: plans[0],
              draftPlans: plans,
              photo: undefined,
              cutout: null,
              photos: plans.map(() => ""),
              cutouts: {},
              pending: undefined,
              pickPhoto: 0,
              picked: false,
              photoStatus: "idle",
            }
          : x,
      );
      return;
    }
    if (plans.length > 1) {
      // 글자 배치(설계도 4개)를 바로 보여 주고, 사진은 한 장씩 오는 대로 채운다 (다 올 때까지 빈 화면으로 기다리지 않게)
      setResult((x) =>
        x
          ? {
              ...x,
              style: plans[0].photoStyle,
              plan: plans[0],
              draftPlans: plans,
              photos: plans.map(() => ""),
              cutouts: {},
              pending: plans.map((pl) => pl.photo !== "none"),
              pickPhoto: 0,
              picked: false,
              photoStatus: "loading",
            }
          : x,
      );
      let okCount = 0;
      let fail: ImageResponse | null = null;
      await Promise.all(
        plans.map(async (pl, i) => {
          if (pl.photo === "none") {
            okCount++;
            return;
          }
          const got = await callImage(
            pl.photoStyle,
            orientationOf(size.width, size.height),
            r?.design.subject ?? "",
            [pl.bg, o.color ?? pl.accent],
            o.mood,
            cur.ticket,
            r?.design.industry ?? "",
            true,
            o.look,
            1,
          );
          if (id !== req.current) return;
          if (got.kind === "ok") okCount++;
          else fail = got;
          const image = got.kind === "ok" ? got.image : "";
          const cut = got.kind === "ok" ? (got.cutout ?? null) : null;
          setResult((x) => {
            if (!x?.photos || !x.pending) return x;
            const photos = x.photos.map((p, j) => (j === i ? image : p));
            const pending = x.pending.map((p, j) => (j === i ? false : p));
            // 지금 고른(기본은 첫) 시안의 사진이면 결과 사진으로도 둔다
            const mine = i === (x.pickPhoto ?? 0) ? { photo: image || undefined, cutout: cut } : {};
            return { ...x, photos, pending, cutouts: { ...(x.cutouts ?? {}), [i]: cut }, ...mine };
          });
        }),
      );
      if (id !== req.current) return;
      const failed = fail as ImageResponse | null;
      setResult((x) =>
        x
          ? {
              ...x,
              pending: undefined,
              // 사진이 한 장도 안 됐으면 글자만 있는 시안으로 두고 이유를 알린다
              // 이미 시안을 골라 다른 작업(수정·검수)을 하는 중이면 그 상태를 건드리지 않는다
              photoStatus: x.picked
                ? x.photoStatus
                : okCount
                  ? "idle"
                  : failed?.kind === "off"
                    ? "off"
                    : "error",
              photoMsg: x.picked
                ? x.photoMsg
                : !okCount && failed?.kind === "error"
                  ? failed.message
                  : undefined,
            }
          : x,
      );
      return;
    } else if (first) {
      const plan: StyleId[] =
        cur.mode === "style" && o.preset === "auto"
          ? [...new Set([cur.style, ...(r?.design.styles ?? []), ...DRAFT_FILL])]
              .filter((st): st is StyleId => st in STYLE_PRESETS)
              .slice(0, 4)
          : [cur.style, cur.style, cur.style, cur.style];
      const all = await Promise.all(plan.map((st) => shot(st, 1)));
      const ok = all.flatMap((x, i) =>
        x.kind === "ok" ? [{ image: x.image, cutout: x.cutout ?? null, style: plan[i] }] : [],
      );
      res = ok.length
        ? {
            kind: "ok",
            image: ok[0].image,
            cutout: ok[0].cutout,
            images: ok.length > 1 ? ok.map((x) => x.image) : undefined,
          }
        : all[0];
      if (ok.length > 1 && cur.mode === "style" && o.preset === "auto")
        styles = ok.map((x) => x.style);
      cutouts = Object.fromEntries(ok.map((x, i) => [i, x.cutout]));
    } else res = await shot(cur.style, 4);
    if (id !== req.current) return;
    setResult((x) =>
      !x
        ? x
        : res.kind === "ok"
          ? // 사진이 오기 전에 고친 버전에도 사진을 채운다
            {
              ...x,
              style: styles?.[0] ?? x.style,
              draftStyles: styles,
              draftPlans: undefined,
              photo: res.image,
              cutout: "cutout" in res ? (res.cutout ?? null) : null,
              photos: res.images,
              pickPhoto: 0,
              picked: !(res.images && res.images.length > 1),
              cutouts: cutouts ?? { 0: ("cutout" in res ? res.cutout : null) ?? null },
              photoStatus: "idle",
              versions: x.versions?.map((v) =>
                v.item.layers.some((l) => l.kind === "image" && l.src)
                  ? v
                  : { ...v, item: withPhoto(v.item, res.image) },
              ),
            }
          : res.kind === "off"
            ? { ...x, photoStatus: "off" }
            : { ...x, photoStatus: "error", photoMsg: res.message },
    );
  }

  // 트렌디 배치는 시안 4장을 나란히 보여 줄 때도 누끼로 보이게, 나머지 시안의 누끼를 미리 만든다 (크레딧 없음)
  const cutoutsFor = useRef<string | null>(null);
  useEffect(() => {
    const ph = result?.photos;
    if (
      !result ||
      !ph ||
      ph.length < 2 ||
      result.draftStyles ||
      result.draftPlans ||
      !needsCut(result)
    )
      return;
    const key = ph[0].slice(-64);
    if (cutoutsFor.current === key) return;
    cutoutsFor.current = key;
    const id = req.current;
    ph.forEach((src, i) => {
      if (i === 0 || result.cutouts?.[i] !== undefined) return;
      void callCutout(src).then((cut) => {
        if (id !== req.current) return;
        setResult((x) =>
          x && x.photos?.[i] === src ? { ...x, cutouts: { ...(x.cutouts ?? {}), [i]: cut } } : x,
        );
      });
    });
  }, [result]);

  /** 다시 만들기 (크레딧). 매장 배너형은 설계부터(2), 가이드 스타일은 그림만(1) */
  function regenerate() {
    if (!result) return;
    const id = ++req.current;
    // 다시 만든 것은 새 디자인으로 저장한다 (먼저 만든 것도 목록에 남음)
    designIdRef.current = null;
    setSavedId(null);
    const r = ai.status === "done" ? (ai.result ?? null) : null;
    const base: Result = {
      ...result,
      ticket: null,
      versions: undefined,
      view: -1,
      editMsg: undefined,
      regen: result.regen + 1,
      photo: undefined,
      photos: undefined,
      draftStyles: undefined,
      draftPlans: undefined,
      pickPhoto: 0,
      cutouts: undefined,
      review: undefined,
      reviewMsg: undefined,
      photoStatus: "idle",
      status: "done",
    };
    void start(id, base, opt, r ?? undefined);
  }

  // 첫 화면에서 만들기를 누르고 넘어왔으면 바로 AI 담당자에게 맡긴다
  // 만드는 중 (보내기 버튼 잠금 + 결과 칸으로 화면 이동)
  const generating =
    ai.status === "loading" ||
    research?.status === "loading" ||
    result?.status === "loading" ||
    result?.photoStatus === "loading";
  const resultRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  // 만들기 대화를 결과 화면까지 잇는다 (한 줄이면 끝까지, 2026-12-04 대표): 주고받은 말 + 넓은 화면 왼쪽 칸에서 이어지는 수정 대화 자리
  const [said, setSaid] = useState<TalkLine[]>([]);
  const [talkHost, setTalkHost] = useState<HTMLDivElement | null>(null);
  const wide = useWide();
  const progressRef = useRef<HTMLDivElement>(null);

  /**
   * 로그인 전 (P-013 ①, 2026-11-26 대표 승인 P-012 ③): 1·2단계는 로그인 없이 적고, 서버(분석·그림·사진 읽기)가 필요한 버튼에서 로그인으로.
   * 초안은 탭 보관함, 사진은 같은 탭 메모리에 두고 돌아오면 2단계부터 — 자동으로 만들지는 않는다
   * (로그인 전엔 "무료 체험 1건 사용" 같은 꼬리가 없어서, 무엇이 줄어드는지 보고 한 번 더 누르게).
   */
  function toLogin() {
    saveFormDraft({ shop, brief, mode, size: opt.sizes[0], purpose: opt.purpose });
    markLoginReturn(photos, menuImages, logos);
    router.push(`${LOGIN_PATH}?next=${encodeURIComponent("/create")}`);
  }

  /** 만들기: 양식을 정리한 글로 분석 → 디자인 (빠진 필수 칸이 있으면 그 칸을 알려 준다) */
  function submit() {
    // 만드는 중에 조건 고치기로 왔으면 버튼은 만드는 중인 결과 화면으로 돌아가는 길
    if (generating) return setStep("result");
    if (makeLocked) return;
    const miss = missingOf(
      shop,
      brief,
      photos.length,
      mode === "personal",
      isWebGoods(opt.sizes[0]),
    );
    setMissing(miss);
    if (miss.length) {
      // 2026-11-25 컨설팅 "입력 오류": 휴대폰에서는 빠진 칸이 화면 위쪽에 있어 안 보였다 → 첫 빠진 칸으로 옮기고 입력에 커서
      window.setTimeout(() => {
        const row = document.querySelector<HTMLElement>("[data-missing]");
        row?.scrollIntoView({ behavior: "smooth", block: "center" });
        row?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
      }, 0);
      return;
    }
    // 로그인 전이면 여기서 로그인으로 (빠진 칸은 먼저 채우게 한 뒤)
    if (!owner) return toLogin();
    // 고르는 화면 → 결과 화면
    setStep("result");
    const sizeId = opt.sizes[0] ?? "xbanner";
    const t = briefText(shop, brief, opt.purpose, sizeId);
    touched.current.add("purpose");
    touched.current.add("sizes");
    setText(t);
    build(t, menuImages);
  }

  function build(t: string, images: string[]) {
    const p = parsePrompt(t);
    // 사진 느낌: 세부 설정에서 고른 것 > 글에 적힌 말 ("애니 느낌으로")
    const lk = touched.current.has("look") ? opt.look : (lookFromText(t) ?? opt.look);
    const nextOpt = { ...opt, look: lk };
    setParsed(p);
    setOpt(nextOpt);
    const size = nextOpt.sizes[0];
    makeDone.current = false;
    setSlotStates(null);
    setPhotoSet(null);
    setMake(
      isFullSize(size)
        ? {
            at: Date.now(),
            photos: photosRef.current.length,
            summary: [
              shop.name.trim(),
              isWebGoods(size)
                ? (brief.extra[WEB_KEYS.item] ?? "").trim()
                : INDUSTRIES.find((i) => i.id === brief.industry)?.label,
              SIZE_SHORT[size],
            ]
              .filter(Boolean)
              .join(" · "),
          }
        : null,
    );
    setAi({ status: "loading" });
    void runAi(t, nextOpt, images, true, shop);
  }

  // 첫 화면에서 넘어온 글은 "알릴 내용"에 넣어 둔다 (바로 만들지는 않음: 양식을 먼저 채운다)
  useEffect(() => {
    if (handoff) clearPrompt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addLogos(files: FileList | null) {
    if (!files?.length) return;
    const got = await Promise.all(
      Array.from(files)
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, LOGOS_MAX - logos.length)
        .map((f) => logoDataUrl(f).catch(() => null)),
    );
    setLogos((l) => [...l, ...got.filter((x): x is string => Boolean(x))].slice(0, LOGOS_MAX));
  }

  async function addDocs(files: FileList | null) {
    if (!files?.length) return;
    const imgs = await Promise.all(
      Array.from(files)
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, 3 - menuImages.length)
        .map(shrinkForAi),
    );
    setMenuImages((m) => [...m, ...imgs].slice(0, 3));
  }

  /** 사진으로 내용 채우기 (크레딧 없음): 빈 칸만 채운다 */
  async function fillFromPhotos() {
    if (fill.busy) return;
    if (!owner) return toLogin();
    setFill({ busy: true, msg: null });
    const own = await Promise.all(
      photos.slice(0, 2).map((src) => photoData(src, 1600, 0.85).catch(() => null)),
    );
    const images = [...own.filter((x): x is string => Boolean(x)), ...menuImages].slice(0, 4);
    if (!images.length) return setFill({ busy: false, msg: "사진을 읽지 못했어요." });
    const r = await callFill(
      briefText(shop, brief, opt.purpose, opt.sizes[0] ?? "xbanner"),
      images,
    );
    if (r.kind !== "ok") return setFill({ busy: false, msg: r.message });
    const f = r.result;
    setShop((s) => ({
      ...s,
      name: s.name.trim() ? s.name : f.name,
      phone: s.phone.trim() ? s.phone : f.phone,
      benefit: s.benefit.trim() ? s.benefit : f.benefit,
      period: s.period.trim() ? s.period : f.period,
      menus: s.menus.some((m) => m.name.trim()) || !f.menus.length ? s.menus : f.menus,
    }));
    setBrief((b) => ({
      ...b,
      industry: b.industry || (f.industry as Brief["industry"]),
      content: b.content.trim() ? b.content : f.content,
      address: b.address.trim() ? b.address : f.address,
    }));
    setFill({ busy: false, msg: null });
  }

  const eff: AutoOptions = useMemo(
    () => ({ ...opt, mood: moodFrom(opt.style) ?? moodFrom(text) ?? opt.mood, wish: opt.style }),
    [opt, text],
  );
  // 문구: 직접 넣기면 사장님이 적은 문구만 (AI 가 쓴 제목·부제 후보는 쓰지 않음, 2026-11-19)
  const ownText = useMemo(
    () => (brief.copyMode === "own" ? ownCopy(brief.own) : null),
    [brief.copyMode, brief.own],
  );
  // 상황 칸에 적은 값은 특징 줄 맨 앞에 그대로 (예전 엔진도 홍보물에 꼭 나오게, 2026-11-20)
  const sitText = useMemo(() => briefSituationText(brief), [brief]);
  const baseCopy = ownText ?? (ai.status === "done" ? (ai.result?.copy ?? null) : null);
  const aiCopy = useMemo(
    () =>
      baseCopy && sitText?.points.length
        ? {
            ...baseCopy,
            points: [
              ...sitText.points,
              ...(baseCopy.points ?? []).filter((x) => !sitText.points.includes(x)),
            ].slice(0, 4),
          }
        : baseCopy,
    [baseCopy, sitText],
  );
  // 결과 화면에서 고른 제목·부제 후보 (AI 문구가 새로 오면 처음 후보로)
  const [pickState, setPick] = useState<{ copy: AiCopy | null; title: number; sub: number }>({
    copy: null,
    title: 0,
    sub: 0,
  });
  const pick = pickState.copy === aiCopy ? pickState : { title: 0, sub: 0 };
  const footerFacts = useMemo(
    () => ({
      phone: shop.phone,
      address:
        brief.address.trim() || (ai.status === "done" ? (ai.result?.shop.address ?? "") : ""),
      contactLabel: "예약 및 문의",
      cta: "지금 예약하기",
      qr: null,
    }),
    [shop.phone, ai, brief.address],
  );

  // 3D 장면 그림: 장면 설계(글자·색·소품)가 같으면 한 번 그린 것을 다시 쓴다. null = 이 기기에서 그리지 못함
  const scenes = useRef(new Map<string, string | null>());
  const wanted = useRef(new Map<string, SceneSpec>());
  const [sceneTick, setSceneTick] = useState(0);

  /** 3D 디자인 배너면 지금의 장면 설계 (제목·글꼴·시안·색이 같으면 key 가 같다) */
  const sceneOf = useCallback(
    (res: Result) => {
      if (res.mode !== "style" || !res.plan || !res.scene || res.photo) return null;
      const size = BANNER_SIZES.find((b) => b.id === res.sizeId) ?? BANNER_SIZES[0];
      const content = buildContent(
        { ...shop, photo: null },
        eff,
        pick.title,
        new Date(),
        aiCopy,
        brief.address.trim() || (ai.status === "done" ? (ai.result?.shop.address ?? "") : ""),
        pick.sub,
      );
      const spec = buildScene(res.plan, content, size, {
        industry: brief.industry || "etc",
        variant: res.variant ?? res.pickPhoto ?? 0,
        accent: eff.color,
        font: res.sceneFont,
      });
      return { size, content, spec, key: JSON.stringify(spec), plan: res.plan };
    },
    [eff, shop, aiCopy, ai, pick.title, pick.sub, brief.address, brief.industry],
  );

  // 결과 한 장 그리기 (사진을 바꿔 바로 다시 그릴 때도 쓴다)
  const buildRaw = useCallback(
    (res: Result | null): SetItem | null => {
      if (!res || res.status !== "done") return null;
      const size = BANNER_SIZES.find((b) => b.id === res.sizeId) ?? BANNER_SIZES[0];
      if (res.mode === "shop") return null;
      const pal = withAccent(PALETTES[eff.mood][0], eff.color);
      const content = buildContent(
        { ...shop, photo: null },
        eff,
        pick.title,
        new Date(),
        aiCopy,
        brief.address.trim() || (ai.status === "done" ? (ai.result?.shop.address ?? "") : ""),
        pick.sub,
      );
      const sc = sceneOf(res);
      if (sc) {
        // 3D 밑그림: 그려 둔 그림이 있으면 쓰고, 없으면 평면 정보만 먼저 그린 뒤 그려지는 대로 채운다 (그리지 못한 기기는 평면 배치로)
        const src = scenes.current.get(sc.key);
        if (src === undefined) wanted.current.set(sc.key, sc.spec);
        if (src !== null)
          return {
            size,
            ...composeFree(sc.plan, content, size, null, null, eff.color, false, {
              src: src ?? null,
            }),
          };
        return { size, ...composeFree(sc.plan, content, size, null, null, eff.color) };
      }
      if (res.plan)
        return {
          size,
          ...composeFree(
            res.plan,
            content,
            size,
            res.photo || null,
            res.cutout ?? null,
            eff.color,
            Boolean(res.wait),
          ),
        };
      return {
        size,
        ...composeStyled(
          STYLE_PRESETS[res.style],
          content,
          pal,
          size,
          res.photo ?? null,
          eff.audience,
          { textScale: eff.textScale, decor: eff.decor },
          eff.color,
          res.cutout ?? null,
        ),
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      photos,
      footerFacts,
      eff,
      shop,
      aiCopy,
      ai,
      pick.title,
      pick.sub,
      brief.address,
      sceneOf,
      sceneTick,
    ],
  );
  // 출고 검수: 손님에게 보이기 전에 글자 뭉침·대비·화면 밖 글자를 코드가 재고 바로 고친다 (shipCheck.ts, AI·비용 없음)
  const buildItem = useCallback(
    (res: Result | null): SetItem | null => {
      const it = buildRaw(res);
      if (!it || !res) return it;
      return { ...it, layers: shipCheck(it.layers, it.size, sceneOf(res)?.spec ?? null).layers };
    },
    [buildRaw, sceneOf],
  );
  const item: SetItem | null = useMemo(() => buildItem(result), [buildItem, result]);

  /** 제목·부제 후보 (AI 가 만든 3개씩). 사진 배너(가이드·트렌디 스타일) 원본에서만 고른다 */
  const clean = (t: string) => t.replace(/\\n/g, "\n").trim();
  const copyChoice: CopyChoice | null =
    result &&
    result.mode === "style" &&
    !result.loaded &&
    aiCopy &&
    aiCopy.titles.filter((t) => t.trim()).length > 1
      ? {
          titles: aiCopy.titles.map(clean).filter(Boolean),
          // 가게 소개가 있으면 부제 자리에 소개가 들어가고, 가격 안내는 부제를 쓰지 않는다
          subs:
            shop.intro.trim() || eff.purpose === "price"
              ? []
              : aiCopy.subs.map(clean).filter(Boolean),
          title: pick.title,
          sub: pick.sub,
          onPick: (kind, i) =>
            setPick({
              copy: aiCopy,
              title: kind === "title" ? i : pick.title,
              sub: kind === "sub" ? i : pick.sub,
            }),
        }
      : null;

  // 말로 고친 버전을 보고 있으면 그 버전을 보여 준다
  const shown: SetItem | null =
    result && result.view !== undefined && result.view >= 0
      ? (result.versions?.[result.view]?.item ?? item)
      : item;
  // 처음에는 시안 4장을 완성된 배너로 나란히 보여 주고 고르게 한다 (2026-10-26 사용자 지시)
  const drafts: SetItem[] | null = useMemo(
    () =>
      result && result.photos && result.photos.length > 1 && !result.picked
        ? result.photos
            .map((p, i) =>
              buildItem({
                ...result,
                style:
                  result.draftPlans?.[i]?.photoStyle ?? result.draftStyles?.[i] ?? result.style,
                plan: result.draftPlans?.[i] ?? result.plan,
                photo: p,
                cutout: result.cutouts?.[i] ?? null,
                wait: result.pending?.[i],
                variant: i,
                view: -1,
              }),
            )
            .filter((d): d is SetItem => Boolean(d))
        : null,
    [result, buildItem],
  );

  // 아직 그리지 않은 3D 장면을 차례로 그린다 (그려지면 화면을 다시 짠다)
  useEffect(() => {
    if (!wanted.current.size) return;
    const jobs = [...wanted.current.entries()];
    wanted.current.clear();
    let alive = true;
    for (const [key, spec] of jobs) {
      if (scenes.current.has(key)) continue;
      void renderScene(spec)
        .then((url) => scenes.current.set(key, url))
        .catch((e) => {
          console.warn("[scene3d] 그리지 못함", e instanceof Error ? e.message : "");
          scenes.current.set(key, null);
        })
        .finally(() => alive && setSceneTick((t) => t + 1));
    }
    return () => {
      alive = false;
    };
  }, [item, drafts]);

  /** 결과 화면에서 바로 고친 것: "직접 수정" 버전에 담는다 (보고 있는 게 직접 수정 버전이면 그 자리에서 바꿈) */
  function manualEdit(layers: Layer[]) {
    setResult((x) => {
      if (!x) return x;
      const versions = [...(x.versions ?? [])];
      const v = x.view ?? -1;
      const base = v >= 0 ? versions[v]?.item : item;
      if (!base) return x;
      if (v >= 0 && versions[v].manual) {
        versions[v] = { ...versions[v], item: { ...base, layers } };
        return { ...x, versions };
      }
      versions.push({ item: { ...base, layers }, summary: "직접 수정", manual: true });
      return { ...x, versions, view: versions.length - 1 };
    });
  }

  /** 말로 고치기: 보고 있는 버전을 고쳐 새 버전을 만든다 (사진을 바꾸라면 새 사진까지) */
  /**
   * 말로 고치기. 사장님이 사진을 같이 넣으면: 그 사진을 원본 디자인의 메인 사진으로 넣어 다시 그린 뒤(트렌디면 누끼도),
   * AI 가 그 사진과 어울리게 글자색·바탕·위치를 다듬는다. 새 AI 사진은 만들지 않는다.
   */
  async function editWith(instruction: string, ownPhoto: string | null = null) {
    if (!result || !shown || result.editing) return;
    const id = req.current;
    let base = shown;
    let small: string | null = null;
    setResult((x) => (x ? { ...x, editing: true, editMsg: undefined } : x));
    if (ownPhoto) {
      const [data, preview] = await Promise.all([
        photoData(ownPhoto).catch(() => null),
        photoData(ownPhoto, 1024, 0.8).catch(() => null),
      ]);
      if (id !== req.current) return;
      if (!data)
        return setResult((x) =>
          x ? { ...x, editing: false, editMsg: "넣은 사진을 읽지 못했어요." } : x,
        );
      small = preview;
      if (result.loaded) {
        // 내 디자인에서 연 것: 다시 그릴 재료가 없으니 지금 모습의 메인 사진 칸만 바꾼다
        base = withPhoto(shown, data);
        const swapped = base;
        setResult((x) =>
          x
            ? {
                ...x,
                versions: [
                  ...(x.versions ?? []),
                  { item: swapped, summary: "사진을 바꿨어요", manual: true },
                ],
                view: (x.versions ?? []).length,
              }
            : x,
        );
      } else {
        const cut = needsCut(result) ? await callCutout(data) : null;
        if (id !== req.current) return;
        const next: Result = {
          ...result,
          photo: data,
          cutout: cut,
          photos: undefined,
          cutouts: undefined,
          view: -1,
          editing: true,
          editMsg: undefined,
          photoStatus: "idle",
        };
        const drawn = buildItem(next);
        setResult(next);
        if (!drawn) return setResult((x) => (x ? { ...x, editing: false } : x));
        base = drawn;
      }
    }
    const res = await callEdit(instruction, base, small);
    if (id !== req.current) return;
    if (res.kind !== "ok")
      return setResult((x) =>
        x
          ? {
              ...x,
              editing: false,
              editMsg: res.kind === "off" ? "수정 기능이 아직 연결되지 않았어요." : res.message,
            }
          : x,
      );
    const next = applyEdit(base, res.result);
    let at = -1;
    setResult((x) => {
      if (!x) return x;
      const versions = [...(x.versions ?? []), { item: next, summary: res.result.summary }];
      at = versions.length - 1;
      return { ...x, versions, view: at, editing: false };
    });
    if (!res.result.hero) return;
    setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
    const ph = await callHero(res.result.hero, undefined, opt.look);
    if (id !== req.current) return;
    setResult((x) => {
      if (!x) return x;
      if (ph.kind !== "ok")
        return {
          ...x,
          photoStatus: ph.kind === "off" ? "off" : "error",
          photoMsg: ph.kind === "error" ? ph.message : undefined,
        };
      const versions = (x.versions ?? []).map((v, i) =>
        i === at ? { ...v, item: withPhoto(v.item, ph.image) } : v,
      );
      return { ...x, versions, photoStatus: "idle" };
    });
  }

  /**
   * 시안 고르기: 한 번에 만든 AI 사진 4장 중 하나로 바꾼다 (크레딧 없음).
   * 트렌디 배치는 그 사진의 누끼를 만들어 쓰고(한 번 만든 것은 다시 씀), AI 검수 버전은 같은 수정을 새 사진 위에 다시 적용한다.
   */
  async function pickVariant(i: number) {
    // 글자만인 설계도는 사진이 빈 문자열이라 undefined 로만 확인한다
    // 다른 시안의 사진이 아직 오는 중이어도, 다 그려진 시안은 바로 고를 수 있다
    if (
      !result ||
      result.photos?.[i] === undefined ||
      result.pending?.[i] ||
      (result.photoStatus === "loading" && !result.pending)
    )
      return;
    // 퍼널: 시안을 고름 (관리자 통계 "가입부터 다운로드까지")
    pingFunnel("pick");
    if (result.pickPhoto === i)
      return setResult((x) =>
        x ? { ...x, picked: true, photoStatus: x.pending ? "idle" : x.photoStatus } : x,
      );
    const id = req.current;
    const src = result.photos![i];
    const plan = result.draftPlans?.[i] ?? result.plan;
    const style = result.draftPlans?.[i]?.photoStyle ?? result.draftStyles?.[i] ?? result.style;
    const trend = Boolean(src) && needsCut({ mode: result.mode, style, plan });
    let cut = result.cutouts?.[i];
    if (trend && cut === undefined) {
      setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
      cut = await callCutout(src);
      if (id !== req.current) return;
    }
    setResult((x) => {
      if (!x) return x;
      const next: Result = {
        ...x,
        style,
        plan,
        photo: src,
        cutout: trend ? (cut ?? null) : null,
        pickPhoto: i,
        picked: true,
        cutouts: { ...(x.cutouts ?? {}), [i]: cut ?? null },
        photoStatus: "idle",
      };
      const base = buildItem({ ...next, view: -1 });
      const versions = base
        ? (x.versions ?? []).map((v) => (v.patch ? { ...v, item: applyEdit(base, v.patch) } : v))
        : x.versions;
      return { ...next, versions };
    });
  }

  /**
   * AI 검수: 지금 보이는 디자인을 그림으로 찍어 상용 배너 레퍼런스와 비교해 고친 새 버전을 만든다.
   * 새 디자인은 다 그려지면 한 번 자동(쿠폰으로 무료), 그 뒤 "AI 검수" 버튼은 100크레딧.
   */
  async function runReview() {
    if (!result || !shown || !exportRef.current || result.review === "loading" || result.editing)
      return;
    const id = req.current;
    const base = shown;
    const ticket = result.ticket;
    setResult((x) => (x ? { ...x, review: "loading", reviewMsg: undefined, ticket: null } : x));
    // 사진·글꼴이 캔버스에 다 그려지도록 잠깐 기다린 뒤 찍는다 (긴 변 1400px)
    await new Promise((ok) => setTimeout(ok, 600));
    const long = 1400;
    const w =
      base.size.width >= base.size.height
        ? long
        : Math.round((long * base.size.width) / base.size.height);
    const blob = await exportRef.current?.({ width: w, mime: "image/jpeg" }).catch(() => null);
    const draft = blob
      ? await new Promise<string | null>((ok) => {
          const fr = new FileReader();
          fr.onload = () => ok(typeof fr.result === "string" ? fr.result : null);
          fr.onerror = () => ok(null);
          fr.readAsDataURL(blob);
        })
      : null;
    if (id !== req.current) return;
    if (!draft)
      return setResult((x) =>
        x ? { ...x, review: "error", reviewMsg: "디자인을 그림으로 찍지 못했어요." } : x,
      );
    const facts = [
      shop.name,
      shop.phone,
      shop.benefit,
      shop.period,
      ...shop.menus.filter((mn) => mn.name.trim()).map((mn) => `${mn.name} ${mn.price}`),
    ]
      .filter((v) => v.trim())
      .join("\n");
    const r = await callReview(
      base,
      draft,
      facts,
      ai.status === "done" ? (ai.result?.design.industry ?? "") : "",
      ticket,
    );
    if (id !== req.current) return;
    if (r.kind !== "ok")
      return setResult((x) =>
        x
          ? {
              ...x,
              review: "error",
              reviewMsg: r.kind === "off" ? "검수 기능이 아직 연결되지 않았어요." : r.message,
            }
          : x,
      );
    if (!r.result.patches.length && !r.result.background)
      return setResult((x) => (x ? { ...x, review: "done", reviewMsg: r.result.summary } : x));
    const next = applyEdit(base, r.result);
    setResult((x) => {
      if (!x) return x;
      const versions = [
        ...(x.versions ?? []),
        {
          item: next,
          summary: r.result.summary,
          review: true,
          issues: r.result.issues,
          patch: r.result,
        },
      ];
      return { ...x, versions, view: versions.length - 1, review: "done" };
    });
  }

  // 새 디자인이 다 그려지면(사진까지) AI 검수를 한 번 자동으로
  const autoReviewed = useRef<string | null>(null);
  useEffect(() => {
    if (
      !result ||
      result.loaded ||
      result.status !== "done" ||
      result.photoStatus === "loading" ||
      !result.ticket ||
      result.review ||
      result.editing ||
      (result.versions?.length ?? 0) > 0
    )
      return;
    // 3D 배너는 밑그림이 다 그려진 뒤에 검수한다
    if (result.scene && !result.photo) {
      const sc = sceneOf(result);
      if (sc && scenes.current.get(sc.key) === undefined) return;
    }
    // 시안 4장 중 하나를 고른 뒤에 검수한다
    if ((result.photos?.length ?? 0) > 1 && !result.picked) return;
    if (autoReviewed.current === result.ticket) return;
    autoReviewed.current = result.ticket;
    const t = window.setTimeout(() => void runReview(), 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, sceneTick]);

  // 내 디자인 자동 저장: 디자인이 다 그려지고(사진 포함) 1.5초 동안 더 바뀌지 않으면 저장한다
  useEffect(() => {
    if (
      !result ||
      result.status !== "done" ||
      !shown ||
      result.photoStatus === "loading" ||
      result.editing
    )
      return;
    if ((result.photos?.length ?? 0) > 1 && !result.picked) return;
    const id = req.current;
    const t = window.setTimeout(async () => {
      const layers = shown.layers.map((l) =>
        l.kind === "image" && l.src && uploaded.current.has(l.src)
          ? { ...l, src: uploaded.current.get(l.src)! }
          : l,
      );
      const sig = JSON.stringify([shown.size.id, shown.background, layers]);
      if (sig === lastSaved.current) return;
      const title =
        `${shop.name.trim() || "디자인"} · ${result.mode === "shop" ? "매장 배너형" : result.plan ? "맞춤 디자인" : STYLE_PRESETS[result.style].name}`.slice(
          0,
          60,
        );
      const r = await saveDesign(designIdRef.current, {
        title,
        sizeId: shown.size.id,
        style: result.style,
        mode: result.mode,
        background: shown.background,
        layers,
        thumb: snapshotRef.current?.() ?? undefined,
      });
      if (!r || id !== req.current) return;
      designIdRef.current = r.id;
      r.layers.forEach((l, i) => {
        const before = layers[i];
        if (
          before?.kind === "image" &&
          before.src?.startsWith("data:") &&
          l.kind === "image" &&
          l.src
        )
          uploaded.current.set(before.src, l.src);
      });
      lastSaved.current = JSON.stringify([shown.size.id, shown.background, r.layers]);
      setSavedId(r.id);
    }, 1500);
    return () => window.clearTimeout(t);
    // 보이는 디자인이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, result?.status, result?.photoStatus, result?.editing]);

  // 내 디자인에서 열기 (/create?d=…)
  useEffect(() => {
    if (!initialDesignId) return;
    let alive = true;
    void loadDesign(initialDesignId).then((d) => {
      if (!alive || !d) return;
      // 새 홍보물(전체 렌더)은 저장된 4장을 그대로 보여 준다
      const full = fullJobFromDesign(d);
      if (full) {
        setSavedId(d.id);
        setFullSaved(full.saved);
        setMake(null);
        setFullJob({ ...full.job, id: ++fullSeq.current });
        return;
      }
      const size = BANNER_SIZES.find((b) => b.id === d.sizeId) ?? BANNER_SIZES[0];
      const it: SetItem = { size, background: d.background, layers: d.layers };
      lastSaved.current = JSON.stringify([size.id, d.background, d.layers]);
      setSavedId(d.id);
      const style = (d.style in STYLE_PRESETS ? d.style : "directors_cut") as StyleId;
      setResult({
        mode: d.mode === "shop" ? "shop" : "style",
        style,
        sizeId: size.id,
        status: "done",
        photoStatus: "idle",
        regen: 0,
        versions: [{ item: it, summary: "", manual: true }],
        view: 0,
        loaded: true,
      });
    });
    return () => {
      alive = false;
    };
  }, [initialDesignId]);

  // 캔버스 글꼴을 미리 받아 둔 뒤 다시 그린다
  const fontKey = shown
    ? shown.layers
        .map((l) => (l.kind === "text" ? `${l.font}${l.fontWeight}${l.text}` : ""))
        .join("")
    : "";
  useEffect(() => {
    if (!shown) return;
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const l of shown.layers)
      if (l.kind === "text" && l.font && l.font !== "sans")
        jobs.push(loadFontFor(l.font, l.fontWeight, l.text, Boolean(l.italic)));
    Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
    // 글이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey, fontFamily]);

  const setS = <K extends keyof ShopInput>(k: K, v: ShopInput[K]) =>
    setShop((s) => ({ ...s, [k]: v }));
  const setMenu = (i: number, patch: Partial<MenuItem>) =>
    setS(
      "menus",
      shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)),
    );

  /**
   * 결과 화면에서 바로 다운로드 (편집기와 같은 요금제 규칙):
   * 유료 요금제·관리자 = 인쇄 크기 JPG, 무료 체험 = 워터마크 + 긴 변 1600px (화면용 PNG 만 받는 요금제는 2026-11-18 부터 없음)
   */
  async function downloadResult() {
    const it = shown;
    if (!it || !exportRef.current) return;
    const plan = initialCredits && !initialCredits.unlimited ? initialCredits.plan : null;
    const screen = plan ? screenOnly(plan) : false;
    const mark = plan ? watermarkOn(plan) : false;
    const out = screen || mark ? screenPixels(it.size) : exportPixels(it.size);
    const mime = screen ? "image/png" : "image/jpeg";
    setDownloading(true);
    try {
      let blob = await exportRef.current({ width: out.w, mime });
      if (!blob) return;
      if (mark) blob = await addWatermark(blob, mime);
      // 휴대폰은 공유 창(사진 저장·인스타·카톡), PC 는 파일 다운로드
      await saveImages([
        {
          blob,
          name: `banner-${it.size.id}-${out.w}x${out.h}${mark ? "-preview" : ""}.${mime === "image/png" ? "png" : "jpg"}`,
        },
      ]);
    } finally {
      setDownloading(false);
    }
  }

  // 고르는 화면 ↔ 결과 화면 (결과 화면인데 보여 줄 것이 없으면 고르는 화면)
  const onResult =
    step === "result" &&
    Boolean(result || fullJob || photoPrep || ai.status !== "idle" || research);
  // 화면이 바뀌면 맨 위부터 (휴대폰은 창 전체가, 태블릿은 오른쪽 칸이 스크롤된다)
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: "start" });
    // 대화가 길면 작업 단계가 화면 밖에 있다 → 보이게만
    progressRef.current?.scrollIntoView({ block: "nearest" });
  }, [onResult]);
  // 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, P-003 7장): 남은 양 · 만들기 옆 · 버튼 꼬리
  const account = accountOf(initialCredits);
  // 시장 조사가 같이 돌면 만들기 옆에 미리 (P-003 M9: 버튼 없이 200크레딧이 같이 빠졌음)
  // F1 (요금제팀 P-003 12장): 만들기가 시장 조사를 거는 글(runAi 의 briefText — 혜택·기간·추가 칸·메뉴까지)과 같은 글로 판단
  const researchOn = Boolean(
    initialCredits &&
    !initialCredits.unlimited &&
    researchAllowed(initialCredits.plan) &&
    wantsResearch(briefText(shop, brief, opt.purpose, opt.sizes[0] ?? "xbanner")),
  );
  // F2: 무료 체험을 다 쓴 계정은 만들기를 누르기 전에 잠금 ("유료 전용", 팀장 결정 — 누르면 "이용 횟수를 모두 사용했습니다."가 나왔음)
  const sizeForCost = opt.sizes[0] ?? "xbanner";
  const makeLocked =
    account === "trial" &&
    (credits.balance ?? 0) <
      (isFullSize(sizeForCost) ? CREDIT_COST.fullTrial : CREDIT_COST.analyze);
  const makeUse = makeLocked ? "유료 전용" : makeUseLabel(account, researchOn);
  const credit =
    credits.balance !== null && remainLabel(account, credits.balance, initialCredits?.trial) ? (
      <div className="flex items-center gap-3 text-sm">
        {/* 남은 양도 이용 횟수로 (2026-11-25 팀장 결정, usage.ts) */}
        <span className="tabular-nums font-semibold text-ink">
          {remainLabel(account, credits.balance, initialCredits?.trial)}
        </span>
        <a href="/pricing" className="text-body underline underline-offset-4 hover:text-ink">
          요금제
        </a>
      </div>
    ) : null;
  const outOfCredits = credits.out ? (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-subtle px-4 py-3 text-sm text-body"
      role="alert"
    >
      <span>{credits.outMsg ?? "이용 횟수를 모두 사용했습니다."}</span>
      <a
        href="/pricing"
        className="press inline-flex h-10 items-center rounded-btn bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800"
      >
        요금제 보기
      </a>
    </div>
  ) : null;

  if (!onResult) {
    const trial = Boolean(
      initialCredits && !initialCredits.unlimited && initialCredits.plan === "free",
    );
    // 예전 엔진 상품(전단지)의 세부 설정 — 휴대폰은 디자인 칩의 아래 판, 넓은 화면은 오른쪽 패널 (6장 질문 4)
    const optionsPanel = (
      <OptionsPanel
        opt={opt}
        inForm
        plan={initialCredits && !initialCredits.unlimited ? initialCredits.plan : null}
        onChange={(patch) => {
          for (const k of Object.keys(patch) as (keyof AutoOptions)[]) touched.current.add(k);
          setOpt((o) => ({ ...o, ...patch }));
        }}
      />
    );
    /** 상품 바꾸기 (입력창 상품 칩 · 오른쪽 디자인 갤러리 카드가 같이 씀, P-028 E) */
    const changeSize = (id: string) => {
      // 카드뉴스는 따로 만드는 화면으로 (적은 내용은 가져간다)
      if (id === "cards")
        return router.push(
          `/create/cards?q=${encodeURIComponent(briefText(shop, brief, opt.purpose, "sns").slice(0, 1600))}`,
        );
      // 블로그는 따로 만드는 화면으로
      if (id === "blogphoto") return router.push("/create/blog");
      // 메뉴판도 따로 만드는 화면으로 (메뉴 줄을 거기서 적음, 2026-11-21 — 닫혀 있는 동안 관리자만)
      // 2026-11-25 컨설팅 P0-2: 적은 상호·업종·메뉴를 메뉴판으로 넘긴다 (예전엔 빈 음식점 차림표로 열림)
      if (id === "menu")
        return router.push(
          `/create/menu?${menuHandoffQuery({ kind: brief.industry === "cafe" ? "cafe" : "food", shop: shop.name, menus: shop.menus })}`,
        );
      // 쿠폰도 따로 만드는 화면으로 (2026-11-22, 화면이 그리는 명함 크기 쿠폰)
      if (id === "coupon") return router.push("/create/coupon");
      touched.current.add("sizes");
      // 웹배너 ↔ 다른 상품: 이벤트(web-…)와 가게 홍보는 서로 맞지 않아 비운다 (P-028 C — 포스터에 웹배너 이벤트 줄이 붙지 않게)
      setBrief((x) =>
        x.situation && isWebGoods(id) !== isWebEventId(x.situation) ? { ...x, situation: "" } : x,
      );
      setOpt((o) => ({ ...o, sizes: [id] }));
    };
    /** 이 요금제에서 못 고르면 "○○ 전용", 고를 수 있으면 null */
    const goodsLock = (id: string): string | null => {
      if (goodHidden(id, brief.industry)) return "준비 중";
      if (!initialCredits || initialCredits.unlimited) return null;
      if (id === "cards") return null;
      if (id === "blogphoto")
        return blogPhotosAllowed(initialCredits.plan) ? null : perkLabel("blogPhotos");
      // 메뉴판·쿠폰도 체험은 고르기 전에 잠금 (2026-11-25 팀장 결정 L1, 요금제팀 P-003 12-7: 고른 뒤에야 막혔음)
      if ((id === "menu" || id === "coupon") && trialLocked(initialCredits))
        return TRIAL_LOCK_LABEL;
      if (id === "coupon") return null;
      return sizeAllowed(initialCredits.plan, id) ? null : unlockLabel("size", id) || "유료 전용";
    };
    /** 갤러리 카드의 "이 홍보로 만들까요?" → 좋아요: 업종 · 홍보(웹배너면 이벤트) · 목적 (P-028 E) */
    const takeSuggestion = (sg: { industry?: IndustryId; situation: string }) => {
      const x = situationById(sg.situation);
      if (sg.industry && goodHidden(opt.sizes[0] ?? "", sg.industry)) changeSize("a2");
      setBrief((b) => ({
        ...b,
        ...(sg.industry ? { industry: sg.industry } : {}),
        situation: sg.situation,
      }));
      if (x) {
        touched.current.add("purpose");
        setOpt((o) => ({ ...o, purpose: x.purpose }));
      }
    };
    return (
      // 대화형 만들기 (P-019 ①): 왼쪽(휴대폰은 전체) PROMO 대화 + 바닥 입력창. 넓은 화면 오른쪽은 아직 실시간 미리보기 (② 에서 디자인 예시 패널로)
      <div key="form" className="lg:h-full xl:flex">
        <div ref={topRef} className="lg:h-full lg:overflow-y-auto xl:min-w-0 xl:flex-1">
          <CreateChat
            key={chatKey}
            head={
              <>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <h1 className="font-display text-xl font-bold xl:text-2xl">홍보물 만들기</h1>
                  <div className="flex items-center gap-4">
                    {(result || ai.status !== "idle" || research) && (
                      <button
                        type="button"
                        onClick={() => setStep("result")}
                        className="text-sm font-semibold text-ink underline underline-offset-4"
                      >
                        만든 결과 보기
                      </button>
                    )}
                    {credit}
                    <button
                      type="button"
                      onClick={resetChat}
                      className="press -mr-2 inline-flex h-11 items-center rounded-btn px-2 text-sm font-semibold text-body hover:bg-subtle hover:text-ink"
                    >
                      새로 만들기
                    </button>
                  </div>
                </div>
                {outOfCredits && <div className="mb-6">{outOfCredits}</div>}
              </>
            }
            shop={shop}
            onShop={(patch) => setShop((x) => ({ ...x, ...patch }))}
            brief={brief}
            onBrief={(patch) => {
              setBrief((x) => ({ ...x, ...patch }));
              // 전단지 · 웹배너를 고른 채 병원을 고르면 포스터로
              if (patch.industry && goodHidden(opt.sizes[0] ?? "", patch.industry))
                changeSize("a2");
            }}
            taste={taste}
            offer={initialOffer}
            onTaste={setTaste}
            purpose={opt.purpose}
            onPurpose={(v) => {
              touched.current.add("purpose");
              setOpt((o) => ({ ...o, purpose: v }));
            }}
            size={opt.sizes[0] ?? "xbanner"}
            onSize={changeSize}
            menuOpen={MENU_OPEN || Boolean(initialCredits?.unlimited)}
            couponOpen={COUPON_OPEN || Boolean(initialCredits?.unlimited)}
            cardsOpen={CARDS_OPEN || Boolean(initialCredits?.unlimited)}
            blogOpen={BLOG_OPEN || Boolean(initialCredits?.unlimited)}
            sizeLock={goodsLock}
            photos={photos}
            onPhotos={setPhotos}
            docs={menuImages}
            onDocs={(f) => void addDocs(f)}
            onRemoveDoc={(i) => setMenuImages((m) => m.filter((_, j) => j !== i))}
            shopFiles={shopFiles}
            logos={logos}
            onLogos={(f) => void addLogos(f)}
            onRemoveLogo={(i) => setLogos((l) => l.filter((_, j) => j !== i))}
            onFill={() => void fillFromPhotos()}
            filling={fill.busy}
            fillMsg={fill.msg}
            options={optionsPanel}
            onSubmit={(lines) => {
              if (lines) setSaid(lines);
              submit();
            }}
            busy={generating}
            missing={missing}
            personal={mode === "personal"}
            onMode={(on) => {
              setMode(on ? "personal" : "shop");
              setMissing([]);
              // 개인 탭은 업종·상황 없이, 만들 것은 블로그 포스팅 사진 · 웹 배너 · 온라인 홍보물 셋
              if (on) {
                setBrief((x) => ({ ...x, industry: "", situation: "", extra: {} }));
                setOpt((o) =>
                  PERSONAL_SIZES.includes(o.sizes[0] ?? "") ? o : { ...o, sizes: ["sns"] },
                );
              }
            }}
            useLabel={makeUse}
            locked={makeLocked}
            account={account}
            onLogin={owner ? undefined : toLogin}
            // ③ 2026-11-24 사용자 "생성을 2가지로 줄여 선택도 2가지로": 먼저 그리는 2개만 고름 (나머지 2개는 "2개 더"에서 업종 추천으로)
            maxLooks={firstShown(fullCount(trial, situationById(brief.situation)))}
            // 진짜 문답 (P-023 2단계): 2026-12-01 대표 "손님이 문답하는 형식" — 손님에게 엶 (로그인 전에도, 횟수 제한은 서버)
            understand={UNDERSTAND_OPEN || Boolean(initialCredits?.unlimited)}
            menuBook={clientMenu}
          />
        </div>
        {/* P-019 ②: 넓은 화면 오른쪽 = 디자인 예시 패널 (회색 판 대신 흰 바탕, P-020 A).
            P-028 (2026-12-01 대표 "오른쪽 부분에 크게 레퍼런스를 확인할 수 있고 선택이 됐으면"): 패널을 화면 절반으로 — 견본 카드를 크게.
            P-028 D (같은 날 대표 "디자인이 이렇게 뜨잖아, 내 말은 젠스파크처럼 우측에 크게"): 첫 화면부터 늘 편다 (예전 P-020 A 는 입력한 뒤에만 — 그래서 첫 화면 디자인 칩이 가운데 판을 열었음) */}
        <aside className="hidden border-l border-line-soft bg-white xl:block xl:h-full xl:w-1/2 xl:shrink-0 xl:overflow-y-auto">
          <DesignPanel
            brief={brief}
            onBrief={(patch) => setBrief((x) => ({ ...x, ...patch }))}
            size={opt.sizes[0] ?? "xbanner"}
            personal={mode === "personal"}
            maxLooks={firstShown(fullCount(trial, situationById(brief.situation)))}
            options={optionsPanel}
            onGoods={changeSize}
            onSuggest={takeSuggestion}
            locked={(g) => Boolean(goodsLock(g))}
            photo={photos.length > 0}
          />
        </aside>
      </div>
    );
  }

  return (
    <div
      key="result"
      ref={topRef}
      className="lg:h-full lg:overflow-y-auto xl:flex xl:overflow-hidden"
    >
      {/* P-020 B · P-019 ③ (대표 문서 3 "결과물을 작업 화면 안에 — 왼쪽 작은 설정 · 가운데 큰 시안"): 넓은 화면 = 왼쪽 좁은 칸(적은 내용 · 만드는 과정) + 오른쪽 넓은 작업 칸(시안). 휴대폰은 위아래 한 줄 */}
      <div className="xl:flex xl:h-full xl:w-[400px] xl:shrink-0 xl:flex-col xl:overflow-y-auto xl:border-r xl:border-line-soft 2xl:w-[440px]">
        <div className="mx-auto w-full max-w-[880px] space-y-8 px-5 pt-6 xl:shrink-0 xl:space-y-6 xl:px-6 xl:pb-6 xl:pt-8">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep("form")}
              className="press -ml-2 inline-flex h-10 items-center gap-1 rounded-btn pl-1 pr-3 text-sm font-semibold text-body hover:bg-subtle hover:text-ink"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
              내용 고치기
            </button>
            {credit}
          </div>
          {outOfCredits}
          <TalkLines lines={said} />
          <div className="hidden xl:block">
            <OrderSummary
              brief={brief}
              shopName={shop.name}
              size={opt.sizes[0] ?? "xbanner"}
              personal={mode === "personal"}
            />
          </div>
          {parsed && (research || ai.status !== "idle") && (
            <div className="space-y-3">
              {/* 새 엔진 상품은 만드는 과정 패널이 "찾는 중·만드는 중"을 보여 주므로 여기서는 결과만 */}
              {!(make && research?.status === "loading") && <ResearchStatus state={research} />}
              {/* 분석이 실패하면 진행 패널만 멈춰 있고 이유가 안 보였음 (2026-11-20) → 실패·꺼짐은 늘 보여 주고 다시 시도 */}
              {/* 새 엔진 상품(make)은 분석 실패·꺼짐을 진행 패널이 "디자인을 시작하지 못했어요 · 다시 시도"로 보인다
                  (P-013 점검: 여기 "기본 배치로 만들었어요"·"간단 읽기로 만든 시안"은 새 엔진에선 아무것도 안 그려져 틀린 말이었음) */}
              {!(
                make &&
                (ai.status === "loading" || ai.status === "off" || ai.status === "error")
              ) && <AiStatus ai={ai} onRetry={submit} />}
            </div>
          )}
          {make && (
            <div ref={progressRef} className="scroll-mb-24">
              <MakeProgress
                summary={make.summary}
                startedAt={make.at}
                pausedAt={make.pausedAt}
                onRetry={submit}
                failMsg={ai.status === "error" ? ai.message : undefined}
                steps={makeSteps({
                  photos: make.photos,
                  research: research?.status ?? null,
                  analyzing: ai.status === "loading",
                  analyzed: ai.status === "done",
                  planFailed: ai.status === "error" || ai.status === "off",
                  photoSet,
                  picking: make.pausedAt ? (photoPrep?.photos ? "photo" : "copy") : null,
                  // ③ 처음 그리는 칸만, "2개 더"를 누르면 그 칸까지
                  slots: fullJob
                    ? fullJob.looks
                        .slice(
                          0,
                          Math.max(firstShown(fullJob.looks.length), slotStates?.length ?? 0),
                        )
                        .map((look, i) => ({
                          name: LOOK_INFO[look].name,
                          state: slotStates?.[i] ?? "loading",
                        }))
                    : null,
                })}
              />
            </div>
          )}
        </div>
        {/* 시안이 나온 뒤 수정 대화가 여기서 이어진다 (FullResults 가 채움, 휴대폰은 시안 아래) */}
        <div ref={setTalkHost} className="hidden xl:flex xl:flex-1 xl:flex-col" />
      </div>
      <div className="xl:h-full xl:min-w-0 xl:flex-1 xl:overflow-y-auto">
        <div className="mx-auto max-w-[880px] space-y-8 px-5 pb-24 pt-8">
          {/* 3 확인 (사진·글 고르기) — 주문서의 1 고르기 · 2 내용 적기에 이어서 (2026-11-25 P-002) */}
          {photoPrep && !fullJob && (
            <PhotoFirst
              key={photoPrep.job.id}
              job={photoPrep.job}
              withPhotos={photoPrep.photos}
              askCopy={false}
              onPhotoState={(s) => {
                setPhotoSet(s === "skip" ? null : s);
                // 사진 2장이 나오면 손님이 고를 차례 → 시계를 멈춰 둔다 (B9)
                if (s !== "skip")
                  setMake((m) => (m && !m.pausedAt ? { ...m, pausedAt: Date.now() } : m));
              }}
              onDone={(j) => {
                setPhotoPrep(null);
                // 그리기 시작 → 이어서 할 주문은 지운다 (그린 것은 내 디자인에 저장됨)
                clearPendingOrder();
                // 한 시계 (B9): 고르는 동안 멈춘 만큼 시작 시각을 늦춰, 멈춘 자리부터 이어 센다 (예전 = 여기서 0 부터 다시)
                setMake((m) =>
                  m
                    ? {
                        ...m,
                        at: m.at + (m.pausedAt ? Date.now() - m.pausedAt : 0),
                        pausedAt: undefined,
                      }
                    : m,
                );
                setFullJob(j);
              }}
            />
          )}
          {fullJob && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold">{SIZE_SHORT[fullJob.sizeId] ?? ""}</h2>
              <FullResults
                key={fullJob.id}
                job={fullJob}
                saved={fullSaved}
                unlimited={Boolean(initialCredits?.unlimited)}
                talkHost={wide ? talkHost : null}
                onTaste={setTaste}
                onCredits={(c) => setCredits({ balance: c, out: false })}
                onSaved={(id) => setSavedId(id)}
                onProgress={(st) => {
                  const busy = st.includes("loading");
                  if (makeDone.current) {
                    if (!busy) return;
                    // 2026-11-25 닭볶음탕: 다 실패한 뒤 "다시 만들기"를 눌러도 패널이 "완성하지 못했어요"에 멈춰 있었다 → 다시 "만드는 중", 시간도 새로
                    makeDone.current = false;
                    setMake((m) => (m ? { ...m, at: Date.now() } : m));
                  }
                  setSlotStates(st);
                  if (!busy) makeDone.current = true;
                }}
              />
            </section>
          )}
          {!fullJob && !isFullSize(opt.sizes[0]) && (result || ai.status === "loading") && (
            <section ref={resultRef} className="scroll-mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-bold">
                  {SIZE_SHORT[result?.sizeId ?? opt.sizes[0]] ?? ""}
                  {result && !result.loaded && !drafts && (
                    <span className="ml-2 text-sm font-semibold text-muted">
                      {result.mode === "shop"
                        ? "매장 배너형"
                        : result.plan
                          ? "맞춤 디자인"
                          : STYLE_PRESETS[result.style].name}
                    </span>
                  )}
                </h2>
                <div className="flex items-center gap-3">
                  {savedId && (
                    <Link
                      href="/designs"
                      className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      내 디자인에 저장됨
                    </Link>
                  )}
                  {result?.status === "done" && shown && !drafts && (
                    <button
                      type="button"
                      onClick={() => void downloadResult()}
                      disabled={downloading}
                      className="press inline-flex h-9 items-center gap-1.5 rounded-btn bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {downloading && (
                        <span
                          className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                          aria-hidden
                        />
                      )}
                      다운로드
                    </button>
                  )}
                  {saveRetry}
                </div>
              </div>
              <div className="mt-6">
                {result ? (
                  drafts ? (
                    <Drafts
                      key={`d-${result.regen}-${fontsTick}`}
                      items={drafts}
                      fontFamily={fontFamily}
                      onPick={(i) => void pickVariant(i)}
                      busy={result.photoStatus === "loading" && !result.pending}
                      pending={result.pending}
                      note={
                        result.photoStatus === "off"
                          ? "사진 기능이 아직 연결되지 않았어요."
                          : result.photoStatus === "error"
                            ? (result.photoMsg ?? "")
                            : ""
                      }
                      watermark={Boolean(
                        initialCredits &&
                        !initialCredits.unlimited &&
                        watermarkOn(initialCredits.plan),
                      )}
                    />
                  ) : (
                    <ResultCard
                      account={account}
                      key={`${result.sizeId}-${result.style}-${result.regen}-${fontsTick}`}
                      state={result}
                      item={shown}
                      fontFamily={fontFamily}
                      onRegen={regenerate}
                      onEdit={(t, p) => void editWith(t, p)}
                      onManual={manualEdit}
                      snapshotRef={snapshotRef}
                      exportRef={exportRef}
                      onView={(v) => setResult((x) => (x ? { ...x, view: v } : x))}
                      onReview={() => void runReview()}
                      onDrafts={() => setResult((x) => (x ? { ...x, picked: false } : x))}
                      onSceneFont={(f) => setResult((x) => (x ? { ...x, sceneFont: f } : x))}
                      copy={copyChoice}
                      watermark={Boolean(
                        initialCredits &&
                        !initialCredits.unlimited &&
                        watermarkOn(initialCredits.plan),
                      )}
                    />
                  )
                ) : (
                  <Waiting text="PROMO가 제작 중…" />
                )}
              </div>
            </section>
          )}
          <div className="pt-6">
            <RecentWorks refresh={savedId} current={savedId ?? initialDesignId} kind="banner" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** AI 담당자 상태 줄 */
function AiStatus({ ai, onRetry }: { ai: AiState; onRetry: () => void }) {
  if (ai.status === "idle") return null;
  if (ai.status === "loading")
    return (
      <p
        className="flex items-center gap-2 rounded-card bg-subtle px-4 py-3 text-sm text-body"
        role="status"
      >
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-ink"
          aria-hidden
        />
        PROMO가 제작 중…
      </p>
    );
  if (ai.status === "off")
    return (
      <p className="rounded-card bg-subtle px-4 py-3 text-sm text-muted">
        문구 추천 없이 적은 글로 만들었어요.
      </p>
    );
  if (ai.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-subtle px-4 py-3 text-sm text-body">
        <span>{ai.message} 문구 추천 없이 적은 글로 만든 시안이에요.</span>
        <button
          type="button"
          onClick={onRetry}
          className="press inline-flex h-11 items-center rounded-btn border border-line bg-white px-4 font-semibold hover:bg-subtle"
        >
          다시 시도
        </button>
      </div>
    );
  const r = ai.result!;
  const src = sourceMessage(ai.source ?? null);
  const found = [
    r.shop.name && `가게 ${r.shop.name}`,
    r.shop.category && r.shop.category,
    r.shop.phone && `전화 ${r.shop.phone}`,
    r.shop.benefit && `혜택 ${r.shop.benefit}`,
    r.shop.period && `기간 ${r.shop.period}`,
    r.shop.menus.length ? `메뉴 ${r.shop.menus.length}개` : "",
  ].filter(Boolean) as string[];
  // 양식에 적은 것을 다시 늘어놓지 않고 한 줄로 (고르는 화면과 같은 회색 톤)
  // 2026-11-25 컨설팅 "생성 중": 주문자가 말하지 않은 가게 성격·제작 의도를 길게 쓰던 디자인 이유(design.reason)는 보여 주지 않는다 (끝에 "}"가 붙던 흠도 여기)
  // "○○도 알려 주시면 더 채울 수 있어요" 같은 부탁 문장은 빼고 빠진 사실만 (2026-12-07 대표: 묻는 말 꼴 통일 — agent/asks.ts)
  const notes = r.notes
    .split(/(?<=[.!?요])\s+/)
    // 혜택 · 기간은 그리기 전 대화에서 묻는다 (chatFlow asksOffer) — 그린 뒤에 다시 알리지 않음
    .filter(
      (l) =>
        !/(?:알려|말씀해|적어)\s*주(?:시면|세요)|더\s*채울\s*수/.test(l) && !/기간|혜택/.test(l),
    )
    .join(" ")
    .replace(/\s*확인해\s*주세요[.!]?\s*$/, "")
    .trim();
  if (!src && !found.length && !notes) return null;
  return (
    <div className="space-y-1 rounded-card bg-subtle px-4 py-3 text-sm text-body">
      {src && <p className="text-muted">{src}</p>}
      {found.length > 0 && <p className="text-muted">{found.join(" · ")}</p>}
      {/* 글 AI 메모가 "확인해 주세요."로 끝나면 앞머리와 겹쳐 두 번 나왔다 (2026-11-25 닭볶음탕) */}
      {notes && <p className="text-muted">확인해 주세요: {notes}</p>}
    </div>
  );
}

/** 시장 조사 상태·결과 (찾은 시세·짜임새·출처) */
function ResearchStatus({ state }: { state: ResearchState }) {
  if (!state) return null;
  if (state.status === "loading")
    return (
      <p
        className="flex items-center gap-2 rounded-card bg-brand-50 px-4 py-3 text-sm text-body"
        role="status"
      >
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700"
          aria-hidden
        />
        PROMO가 시장 조사 중…
      </p>
    );
  if (state.status === "locked")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-subtle px-4 py-3 text-sm text-body">
        <span>{perkLockedMessage("research")}</span>
        <a
          href="/pricing"
          className="font-semibold text-brand-700 underline-offset-4 hover:underline"
        >
          요금제
        </a>
      </div>
    );
  if (state.status === "error")
    return <p className="rounded-card bg-subtle px-4 py-3 text-sm text-body">{state.message}</p>;
  const r = state.research!;
  const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  return (
    <div className="space-y-2 rounded-card border border-line-soft bg-white px-4 py-3 text-sm text-body">
      <p>
        <b className="font-semibold text-brand-700">시장 조사</b> {r.summary}
      </p>
      {r.prices.length > 0 && (
        <ul className="space-y-1">
          {r.prices.map((p) => (
            <li key={p.item} className="flex flex-wrap gap-x-2 tabular-nums">
              <span className="font-semibold text-ink">{p.item}</span>
              <span>보통 {won(p.typical || p.low || p.high)}</span>
              <span className="text-muted">
                {won(p.low || p.typical)}~{won(p.high || p.typical)} · {p.count}곳
              </span>
            </li>
          ))}
        </ul>
      )}
      {r.programs.length > 0 && (
        <ul className="space-y-1">
          {r.programs.map((p) => (
            <li key={p.name + p.outline}>
              <span className="font-semibold text-ink">{p.name}</span>{" "}
              <span className="text-muted">{p.outline}</span>
            </li>
          ))}
        </ul>
      )}
      {r.notes && <p className="text-muted">{r.notes}</p>}
      {r.sources.length > 0 && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          {r.sources.map((s, i) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="underline-offset-4 hover:underline"
            >
              출처 {i + 1}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <div
      className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-card bg-subtle text-sm text-muted"
      role="status"
    >
      <span
        className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700"
        aria-hidden
      />
      {text}
    </div>
  );
}

/** 결과 한 장 + 다시 만들기(횟수 제한)·편집하기 */
function ResultCard({
  state,
  item,
  fontFamily,
  onRegen,
  onEdit,
  onView,
  onReview,
  onDrafts,
  onSceneFont,
  onManual,
  snapshotRef,
  exportRef,
  watermark,
  copy,
  account,
}: {
  /** 버튼 꼬리 "· 1회 사용" (관리자는 안 붙임, usage.ts) */
  account: Account | null;
  state: Result;
  item: SetItem | null;
  fontFamily: string;
  onRegen: () => void;
  onEdit: (instruction: string, photo: string | null) => void;
  onView: (v: number) => void;
  onReview: () => void;
  onDrafts: () => void;
  onSceneFont: (f: SceneFont) => void;
  onManual: (layers: Layer[]) => void;
  snapshotRef: React.MutableRefObject<(() => string | null) | null>;
  exportRef: React.MutableRefObject<
    ((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null
  >;
  copy: CopyChoice | null;
  /** 무료 체험: 미리보기에 워터마크 */
  watermark: boolean;
}) {
  const [ask, setAsk] = useState("");
  // AI 로 고칠 때 같이 넣는 사장님 사진 (넣으면 그 사진으로 바꾸고 어울리게 다듬는다)
  const [askPhoto, setAskPhoto] = useState<string | null>(null);
  const askFile = useRef<HTMLInputElement>(null);
  if (state.status === "loading") return <Waiting text="PROMO가 제작 중…" />;
  if (state.status !== "done" || !item)
    return (
      <div className="rounded-card bg-subtle p-6 text-sm text-muted">
        {state.status === "off" ? "디자인 기능이 아직 연결되지 않았어요." : state.message}
      </div>
    );
  const versions = state.versions ?? [];
  const view = state.view ?? -1;
  const busy = state.photoStatus === "loading";
  // 3D 디자인 배너 원본을 보고 있을 때만 제목 글꼴을 고른다
  const sceneOn = Boolean(state.scene && state.plan && !state.photo && !state.loaded);
  // 3D 제목 글꼴: 고르지 않았으면 기본(동글동글). spec.ts buildScene 과 같은 규칙
  const sceneFont: SceneFont = state.sceneFont ?? "bagel";
  const wide = item.size.width / item.size.height > 1.6;
  return (
    <div className="space-y-4">
      <div className="relative grid">
        <LiveCanvas
          item={item}
          fontFamily={fontFamily}
          maxH={wide ? 420 : 720}
          onChange={onManual}
          snapshotRef={snapshotRef}
          exportRef={exportRef}
          watermark={watermark}
        />
        {busy && (
          <div
            className="pointer-events-none absolute inset-2 flex flex-col items-center justify-center gap-3 rounded-card bg-white/70 text-sm font-semibold text-body backdrop-blur-sm"
            role="status"
          >
            <span
              className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700"
              aria-hidden
            />
            PROMO가 사진 시안 제작 중…
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if ((!ask.trim() && !askPhoto) || state.editing) return;
          onEdit(ask.trim(), askPhoto);
          setAsk("");
          setAskPhoto(null);
        }}
        className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-2 shadow-sm focus-within:border-ink"
      >
        <input
          ref={askFile}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f && f.type.startsWith("image/")) setAskPhoto(URL.createObjectURL(f));
            e.target.value = "";
          }}
        />
        {askPhoto ? (
          <span className="relative h-10 w-10 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={askPhoto}
              alt="넣을 사진"
              className="h-10 w-10 rounded-full object-cover ring-1 ring-line"
            />
            <button
              type="button"
              onClick={() => setAskPhoto(null)}
              aria-label="넣을 사진 빼기"
              className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full text-ink"
            >
              <CloseMark size={22} className="rounded-full ring-2 ring-white" />
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => askFile.current?.click()}
            disabled={state.editing}
            aria-label="사진 추가"
            title="사진 추가"
            className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink hover:bg-subtle disabled:opacity-40"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M21 16l-5-5-8 8" />
            </svg>
          </button>
        )}
        <input
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          maxLength={300}
          disabled={state.editing}
          placeholder="예: 제목 더 크게, 색은 따뜻하게, 사진은 더 밝게"
          aria-label="고칠 내용"
          className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={(!ask.trim() && !askPhoto) || state.editing || account === "trial"}
          className="press inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {state.editing && (
            <span
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
              aria-hidden
            />
          )}
          수정 요청
          <span className="ml-1.5 text-white/60">
            {account === "trial" ? " · 유료 전용" : usedTail(account, "수정 1회")}
          </span>
        </button>
      </form>
      {(copy || sceneOn) && view < 0 && (
        <div className="space-y-3 rounded-card border border-line p-4">
          {copy && (
            <ChoiceRow
              label="제목"
              items={copy.titles}
              value={copy.title}
              onPick={(i) => copy.onPick("title", i)}
            />
          )}
          {copy && copy.subs.length > 1 && (
            <ChoiceRow
              label="부제"
              items={copy.subs}
              value={copy.sub}
              onPick={(i) => copy.onPick("sub", i)}
            />
          )}
          {sceneOn && (
            <ChoiceRow
              label="제목 글꼴"
              items={SCENE_FONTS.map((f) => SCENE_FONT_LABELS[f])}
              value={SCENE_FONTS.indexOf(sceneFont)}
              onPick={(i) => onSceneFont(SCENE_FONTS[i])}
            />
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!state.loaded && !(state.scene && !state.photo) && (
          <button
            type="button"
            onClick={onRegen}
            disabled={busy || account === "trial"}
            className="press inline-flex h-11 items-center rounded-btn border border-line bg-white px-4 text-sm font-semibold hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            {state.mode === "shop" ? "다른 디자인으로 다시 만들기" : "사진 다시 만들기"}{" "}
            <span className="ml-1.5 text-muted">
              {account === "trial" ? " · 유료 전용" : usedTail(account, "다시 만들기 1회")}
            </span>
          </button>
        )}
      </div>
      {state.photoStatus === "off" && (
        <p className="text-sm text-muted">사진 기능이 아직 연결되지 않았어요.</p>
      )}
      {state.photoStatus === "error" && <p className="text-sm text-danger">{state.photoMsg}</p>}

      {(state.photos?.length ?? 0) > 1 && (
        <button
          type="button"
          onClick={onDrafts}
          disabled={busy || state.editing}
          className="press inline-flex h-9 items-center rounded-btn border border-line bg-white px-4 text-sm font-semibold hover:bg-subtle disabled:opacity-50"
        >
          시안 다시 고르기
        </button>
      )}
      {state.editMsg && <p className="text-sm text-danger">{state.editMsg}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {state.review === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-body" role="status">
            <span
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700"
              aria-hidden
            />
            PROMO가 검수 중…
          </p>
        ) : (
          <button
            type="button"
            onClick={onReview}
            disabled={busy || state.editing || account === "trial"}
            className="press inline-flex h-9 items-center rounded-btn border border-line bg-white px-4 text-sm font-semibold hover:bg-subtle disabled:opacity-50"
          >
            디자인 검수
            <span className="ml-1.5 text-muted">
              {account === "trial" ? " · 유료 전용" : usedTail(account, "1회")}
            </span>
          </button>
        )}
        {state.review !== "loading" && state.reviewMsg && (
          <span className={`text-sm ${state.review === "error" ? "text-danger" : "text-muted"}`}>
            {state.reviewMsg}
          </span>
        )}
      </div>
      {versions.length > (state.loaded ? 1 : 0) && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {[...(state.loaded ? [] : [-1]), ...versions.map((_, i) => i)].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onView(v)}
                aria-pressed={view === v}
                className={`press inline-flex h-9 items-center rounded-full border px-3 text-sm ${view === v ? "border-ink bg-ink font-semibold text-white" : "border-line bg-white text-body hover:bg-subtle"}`}
              >
                {v < 0
                  ? "원본"
                  : versions[v].manual
                    ? `직접 수정 ${v + 1}`
                    : versions[v].review
                      ? "디자인 검수"
                      : `수정 ${v + 1}`}
              </button>
            ))}
          </div>
          {view >= 0 && !versions[view]?.manual && (
            <p className="text-sm text-body">{versions[view]?.summary}</p>
          )}
          {view >= 0 && (versions[view]?.issues?.length ?? 0) > 0 && (
            <ul className="space-y-1 text-sm text-muted">
              {versions[view].issues!.map((t) => (
                <li key={t}>· {t}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** 시안 4장: 완성된 배너를 나란히 보여 주고 하나를 고르게 한다 (고르면 크게 보며 고치기) */
function Drafts({
  items,
  fontFamily,
  onPick,
  busy,
  pending,
  note,
  watermark,
}: {
  items: SetItem[];
  fontFamily: string;
  onPick: (i: number) => void;
  busy: boolean;
  pending?: boolean[];
  note?: string;
  watermark: boolean;
}) {
  const tall = items[0] && items[0].size.height / items[0].size.width >= 2;
  const wide = items[0] && items[0].size.width / items[0].size.height > 1.6;
  return (
    <>
      <div
        className={`grid gap-4 ${wide ? "grid-cols-1" : tall ? "grid-cols-2 xl:grid-cols-4" : "grid-cols-2"}`}
        role="radiogroup"
        aria-label="시안"
      >
        {items.map((it, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={false}
            aria-label={`시안 ${i + 1}`}
            onClick={() => onPick(i)}
            disabled={busy || pending?.[i]}
            aria-busy={pending?.[i] || undefined}
            className={`press group relative overflow-hidden rounded-card border border-line-soft bg-subtle p-2 text-left transition-colors hover:border-brand-500 ${busy ? "disabled:opacity-60" : ""}`}
          >
            <span className="pointer-events-none block">
              <LiveCanvas
                item={it}
                fontFamily={fontFamily}
                maxH={wide ? 260 : tall ? 520 : 380}
                onChange={() => {}}
                watermark={watermark}
              />
            </span>
            <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-2.5 py-0.5 text-xs font-bold text-white">
              시안 {i + 1}
            </span>
            {pending?.[i] ? (
              <span
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm"
                role="status"
              >
                <span
                  className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700"
                  aria-hidden
                />
                사진
              </span>
            ) : (
              <span className="absolute inset-x-2 bottom-2 hidden items-center justify-center rounded-btn bg-brand-700 py-2 text-sm font-semibold text-white group-hover:flex">
                선택
              </span>
            )}
          </button>
        ))}
      </div>
      {note && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {note}
        </p>
      )}
    </>
  );
}

/** 결과 화면 제목·부제 후보 고르기 */
type CopyChoice = {
  titles: string[];
  subs: string[];
  title: number;
  sub: number;
  onPick: (kind: "title" | "sub", i: number) => void;
};

function ChoiceRow({
  label,
  items,
  value,
  onPick,
}: {
  label: string;
  items: string[];
  value: number;
  onPick: (i: number) => void;
}) {
  const cur = value % items.length;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {items.map((t, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={cur === i}
            onClick={() => onPick(i)}
            className={`press whitespace-pre-line rounded-xl border px-3 py-2 text-left text-sm leading-snug ${cur === i ? "border-brand-700 bg-brand-50 font-semibold text-ink" : "border-line bg-white text-body hover:bg-subtle"}`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
