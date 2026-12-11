"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import { withMenuPrices, type MenuItem as ClientMenuItem } from "@/lib/clients/clients";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { MenuItem, Purpose, ShopInput } from "../options";
import { INDUSTRIES, INDUSTRY_TILES, MODEL_MAX, type Brief, type IndustryId } from "../brief";
import { LOOK_INFO, isFullSize, lookChoices } from "../fullEngine";
import {
  CLOSED_INDUSTRIES,
  OPEN_INDUSTRIES,
  formFor,
  kstMonth,
  situationById,
  type Situation,
} from "../situations";
import { medicalAdLeftOut, medicalAdNote, medicalAdWords } from "../medicalAd";
import { fillOf, menuExample, prefillOf, untouchedWord } from "../situationExamples";
import { exampleFor } from "../examples";
import { PhotoTools } from "../PhotoTools";
import { RefDesign } from "./RefDesign";
import type { Account } from "../usage";
import { GOODS_SOON_LABEL, INDUSTRY_SOON_LABEL } from "@/config/site";
import { withJosa } from "@/lib/shop/korean";
import { Icon } from "@/components/ui/Icon";
import { ARROW_SOON, arrowIn, carryStory, passOn, takePassed, takePassedPhotos } from "./arrows";
import {
  CHAT_GOODS,
  PERSONAL_GOODS,
  STARTER_GOODS,
  goodLabel,
  goodThumb,
  type ChatGood,
} from "./goods";
import { TasteList } from "@/components/profile/TasteList";
import { likedLook, tasteRows } from "@/lib/taste/tasteLooks";
import type { ShopTaste } from "@/lib/taste/tastes";
import { offerHidden, hideOffer } from "../formDraft";
import type { FirstOffer } from "./firstOffer";
import { GoodsPreview, GoodsRow, type RowGood } from "./GoodsRow";
import { DESIGN_PANEL_ID, flashPanel, wideScreen } from "./DesignPanel";
import { DesignGallery, type Suggestion } from "./DesignGallery";
import { GALLERY, goodsTab, type GalleryCard } from "./gallery";
import {
  carryFrom,
  mergeCarry,
  priceLiteral,
  priceText,
  rebind,
  type BoundKey,
  type BoundPair,
  type Carry,
} from "./carryOver";
import {
  contactOf,
  contactRow,
  contentBubble,
  factsOf,
  goodsAfterPick,
  planUnderstood,
  requestBody,
  requestLine,
  type Facts,
} from "./chatApply";
import { UNDERSTAND_MAX, type Understood } from "./understandCheck";
import { WISH_MAX, addWish, withoutWish } from "../wish";
import {
  TALK_KEEP,
  changeNote,
  orderReply,
  orderSummary,
  type TalkChange,
  type TalkKind,
  type TalkLine,
} from "./agentTalk";
import { autoPlan, autoResult, normalizeAnswer, prefillAnswers, wantsAuto } from "./autoFill";
import { toPosterLine } from "../posterLine";
import { WEB_EVENTS, webEventById } from "../webEvents";
import { WEB_PLACES } from "../webPlaces";
import { WEB_KEYS, benefitExample, eventSafe, isWebGoods, webChoices } from "./webFlow";
import {
  askOf,
  chatTurns,
  contentOptional,
  currentTurn,
  exampleRows,
  guessSituation,
  refusesSituation,
  situationChips,
  startExamples,
  turnFilled,
  type ChatState,
  type Turn,
  type TurnId,
} from "./chatFlow";
import {
  askTogether,
  blankAfter,
  exampleTogether,
  needsNow,
  optionalBlank,
  readByRule,
  skippedAfter,
} from "./together";
import type { SituationExtra } from "../situations";
import { TitleBar } from "@/components/landing/TitleBar";

/**
 * 대화형 만들기 (P-019, 2026-11-28 대표 "Genspark 디자인 에이전트 같은 느낌 — 왼쪽 대화, 채팅 치는 곳에서 우리 디자인 스킬을 고르게").
 * 안 = docs/design/ux-review-2026-11-26/agent-create.md. 예전 1·2단계 주문서(BriefForm)를 대신한다 — 묻는 내용·순서·검사(missingOf)는 같고 모양만 대화.
 * - 차례는 주문서 값에서 계산한다 (chatFlow.ts). 대화마다 글 AI 를 부르지 않고, 분석은 "만들기" 뒤 한 번 (6장 질문 1).
 * - 바닥 입력창 안에 칩 셋: + 사진 · 상품(포스터 ▾) · 디자인(추천 ▾, 2개까지 · 예전 엔진 상품은 세부 설정, 6장 질문 2·4).
 * - 휴대폰 디자인 예시 = 입력창 위 한 줄 → 아래 판 80% (6장 질문 3). PC 오른쪽 패널은 ②에서.
 * - 손님 화면에는 "에이전트" · "AI" 라는 말을 쓰지 않는다. 주황은 확인 차례의 "만들기" 하나.
 */

const INPUT =
  "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none placeholder:text-faint focus:border-2 focus:border-ink";

type Props = {
  shop: ShopInput;
  onShop: (patch: Partial<ShopInput>) => void;
  brief: Brief;
  onBrief: (patch: Partial<Brief>) => void;
  purpose: Purpose;
  onPurpose: (p: Purpose) => void;
  size: string;
  onSize: (id: string) => void;
  /** 이 요금제에서 못 고르면 "○○ 전용", 고를 수 있으면 null */
  sizeLock: (id: string) => string | null;
  menuOpen?: boolean;
  couponOpen?: boolean;
  cardsOpen?: boolean;
  blogOpen?: boolean;
  photos: string[];
  onPhotos: (p: string[]) => void;
  /** 기억한 디자인 취향 (만들 내용 카드에 보이고 지울 수 있음, 2026-12-04) */
  taste: ShopTaste;
  onTaste: (t: ShopTaste) => void;
  /** PROMO 가 먼저 권하는 홍보물 (첫 화면, firstOffer.ts) */
  offer?: FirstOffer | null;
  docs: string[];
  onDocs: (files: FileList | null) => void;
  onRemoveDoc: (i: number) => void;
  /** 관리 가게에 올려 둔 로고 · 가게 사진 주소 (관리자가 고른 가게로 만들 때) */
  shopFiles?: { logos: string[]; photos: string[] };
  /** 아래 로고 줄 (기관 · 후원 로고, 4개까지) */
  logos?: string[];
  onLogos?: (files: FileList | null) => void;
  onRemoveLogo?: (i: number) => void;
  onFill: () => void;
  filling: boolean;
  fillMsg: string | null;
  /** 예전 엔진 상품(전단지)의 세부 설정 (OptionsPanel) — 디자인 칩 자리에 (6장 질문 4) */
  options: ReactNode;
  /** said = 이 대화에서 주고받은 말 (결과 화면에서 이어 보임) */
  onSubmit: (said?: TalkLine[]) => void;
  busy: boolean;
  missing: string[];
  /** 만들기로 무엇이 한 번 줄어드는지 ("새 홍보물 1건 사용", 관리자 null) */
  useLabel: string | null;
  locked?: boolean;
  account?: Account | null;
  onLogin?: () => void;
  personal: boolean;
  onMode?: (personal: boolean) => void;
  /** 처음 그리는 장수 = 고를 수 있는 디자인 수 (2) */
  maxLooks: number;
  /** 맨 위 줄 (제목 · 남은 횟수 · 새로 만들기) */
  head: ReactNode;
  /** 진짜 문답 (P-023 2단계): 자유 글을 글 AI 로 칸에 나눠 넣고 확인 차례는 "이렇게 만들게요" 카드. 2026-12-01 손님에게 엶 (understandCheck UNDERSTAND_OPEN) */
  understand?: boolean;
  /** 관리자가 고른 관리 가게의 메뉴 · 가격 — 글에 메뉴 이름만 있으면 가격을 붙여 다시 묻지 않음 */
  menuBook?: readonly ClientMenuItem[];
};

type SheetKind = "design" | "goods" | "plus" | "preview" | null;

type TalkEntry = { at: TurnId; owner: string; reply: string; side: boolean };
/** PROMO 가 아는 정보로 채운 차례를 보여 줄 짧은 이름 */
const KNOWN_LABEL: Partial<Record<TurnId, string>> = {
  industry: "업종",
  situation: "홍보",
  name: "가게 이름",
  price: "원래 가격",
  place: "올릴 곳",
  item: "파는 상품",
  event: "이벤트",
  benefit: "혜택",
  period: "기간",
  cond: "조건",
  photo: "사진",
};
/** 빠진 것을 한 번에 묻고 받은 답 */
type Joint = { at: TurnId; ask: string; owner: string; reply: string };
/** 답 검사에서 떨어졌을 때 (질문 · 잡담에 아무 말 없이 넘어가지 않게) */
/** 디자인 요청을 챙겼을 때 (무엇인지는 "이렇게 만들게요" 카드에 보임) */
const WISH_REPLY = "말씀하신 디자인으로 만들게요.";
const TALK_FALLBACK: Record<Exclude<TalkKind, "order">, string> = {
  question: "그건 정확히 말씀드리기 어려워요.",
  chat: "네, 말씀 들었어요.",
};

type AutoState = {
  on: boolean;
  ok: boolean;
  answers: Record<string, string>;
  facts?: Facts;
  request?: string;
  /** 먼저 권한 홍보의 글 틀 */ line?: string;
};
const AUTO_OFF: AutoState = { on: false, ok: false, answers: {} };

/** 아이콘 줄은 칸이 좁아 짧은 이름 (목록 · 칩은 원래 이름). ROW_SHORT = 휴대폰 칸 한 줄 (2026-11-28 팀장 "글자가 줄바꿈돼요") */
const ROW_NAMES: Readonly<Record<string, string>> = { web: "웹배너" };
const ROW_SHORT: Readonly<Record<string, string>> = { sns: "인스타", blogphoto: "블로그" };
const PERSONAL_SHORT: Readonly<Record<string, string>> = {
  blogphoto: "블로그",
  sns: "SNS 피드",
  cards: "카드배너",
};
/** 웹배너 글 차례 (P-028 C): 칸 이름 · 글자 수 */
const WEB_LABEL = { item: "파는 상품", benefit: "혜택", period: "기간", cond: "조건" } as const;
const WEB_MAX = { item: 40, benefit: 60, period: 40, cond: 60 } as const;
/** 알릴 내용과 묶이는 상황 칸 (날짜 칸 · 인원) — 그 밖의 칸은 묶지 않음 */
const boundOf = (x: SituationExtra): BoundKey | null =>
  x.key === "people" ? "people" : x.date ? "date" : null;

export function CreateChat(p: Props) {
  const router = useRouter();
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const curRef = useRef<HTMLElement>(null);
  const [skipped, setSkipped] = useState<ReadonlySet<TurnId>>(() => new Set());
  // 홍보 차례에 적은 답이 표의 홍보와 맞지 않을 때 그 말 (2026-12-08 대표 "기타 홍보 대신 손님이 쓴 말로 보이게")
  const [otherSaid, setOtherSaid] = useState("");
  const otherLabel = otherSaid || "기타 홍보";
  const [editing, setEditing] = useState<TurnId | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  // 휴대폰에서 누른 상품 아이콘 (아래 판에 결과물 카드, P-020 A)
  const [preview, setPreview] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  // 진짜 문답 (P-023 2단계): 글을 읽는 동안 · 오타 확인 질문 · 카드에서 펼친 줄
  const [reading, setReading] = useState(false);
  const [fixes, setFixes] = useState<{ from: string; to: string }[]>([]);
  const [openRow, setOpenRow] = useState<string | null>(null);
  // "알아서 정해 주세요" (P-023): 업종 · 홍보를 고르면 표의 틀을 보여 주고(ok 전) 사실만 하나씩 묻는다(answers)
  // facts = 문답 읽기가 알아들은 사실 (빈칸을 미리 채움), request = 사장님이 적은 부탁 글 (말풍선에 그대로 보임)
  const [auto, setAuto] = useState<AutoState>(AUTO_OFF);
  // 글 AI 답이 온 뒤에는 그때의 주문서 값으로 채운다 (기다리는 동안 바뀐 값을 덮지 않게)
  const latest = useRef(p);
  useEffect(() => {
    latest.current = p;
  });
  // 손님이 상품을 직접 고른 적이 있으면 상황을 바꿔도 상품을 다시 골라 두지 않는다
  const [goodsTouched, setGoodsTouched] = useState(false);
  // 빈칸 채우기: 예시 낱말을 하나도 안 고치고 보내거나 만들기를 누르면 한 번만 짚는다 (두 번째는 그대로, P-013 · P-018 D3)
  const [nudged, setNudged] = useState(false);
  const [nudgeOn, setNudgeOn] = useState(false);
  const selectAfter = useRef<string | null>(null);
  // 같은 것을 두 번 묻지 않기 (P-023 1단계): 알릴 내용에서 옮겨 둔 값 — 뒤 칸을 고치면 글의 같은 낱말도 바꾼다
  const carried = useRef<Carry>({});
  // 알릴 내용과 묶인 칸: 칸 값(value) · 글 속 낱말(text). 칸을 고치면 글의 그 낱말도 바꾼다 (한 곳으로 묶기)
  const bound = useRef<Partial<Record<BoundKey, BoundPair>>>({});
  // 글 AI 가 들은 값 (글 그대로일 때만) — 홍보를 아직 모를 때 채우지 않고 들고 있다가 홍보를 고르면 규칙 값 위에 (P-029 A 4)
  const heard = useRef<{ text: string; carry: Carry } | null>(null);
  // 추천으로 바꾼 상품 (홍보 말풍선 아래에 보임 — 말없이 바꾸지 않기, P-029 A 5)
  const [goodsSwap, setGoodsSwap] = useState<{ from: string; to: string } | null>(null);
  // 부탁 글 (웹배너 "배민 쿠폰 배너 만들어 줘") — 넣을 글은 아니지만 말풍선에는 그대로 (P-029 A 3)
  const [webAsk, setWebAsk] = useState<string | null>(null);
  const [said, setSaid] = useState<{ full: string; kept: string } | null>(null);
  // "직접 쓸게요" 뒤 입력창에 둘 손님 글 · 그 뒤 보낸 글은 부탁 글로 보지 않음
  const [seed, setSeed] = useState<string | null>(null);
  const [ownWords, setOwnWords] = useState(false);
  // "알아서" 틀로 넣을 글을 채운 뒤에도 첫 말풍선은 손님이 처음 쓴 글 (P-029 A 후속)
  const [firstWords, setFirstWords] = useState<string | null>(null);
  // 웹배너 파는 상품을 글 낱말로 짐작해 채운 값 — 확인 전이면 "○○ 맞나요?" (P-029 A 후속)
  const [itemCheck, setItemCheck] = useState<string | null>(null);
  // 대화 에이전트 1단계 (2026-12-02 대표 "에이전트와 사용자 간의 소통"): 글을 보낼 때마다 PROMO 가 짧게 답한다.
  // side = 질문 · 잡담 (주문서에 안 들어감, 손님 말풍선 + 답) / 아니면 그 차례 답 밑에 붙는 PROMO 답
  const [talk, setTalk] = useState<TalkEntry[]>([]);
  // PROMO 가 읽는 동안 보이는 손님 말 (보낸 말이 사라진 것처럼 보이지 않게)
  const [pending, setPending] = useState<string | null>(null);
  // 손님이 이 대화에서 직접 답한 차례 (오른쪽 말풍선). 나머지 채워진 차례는 PROMO 가 아는 정보로 채운 것 — 왼쪽 작은 줄
  const [byOwner, setByOwner] = useState<ReadonlySet<TurnId>>(() => new Set());
  // 한 줄이면 끝까지 (2026-12-04 대표 "요런 에이전트 느낌"): 빠진 것을 한 번에 묻고 받은 답 (together.ts)
  const [joint, setJoint] = useState<Joint | null>(null);
  // 먼저 제안 (2026-12-04 대표 "3번도 진행해"): 답하면 이 기기에서 7일 동안 다시 권하지 않는다
  const [offer, setOfferCard] = useState(() => (offerHidden() ? null : (p.offer ?? null)));

  const sit = situationById(p.brief.situation);
  // 웹배너 문답 (P-028 C, 2026-12-01 대표 "업종 대신 이벤트 종류"): 업종 · 홍보 대신 올릴 곳 · 파는 상품 · 이벤트 · 혜택 · 기간 · 조건 (webFlow.ts)
  const web = isWebGoods(p.size);
  const place = p.brief.extra[WEB_KEYS.place];
  // 예시 줄이 없는 홍보는 홍보 이름 대신 손님 글(부탁 말을 뺀 것)을 넣을 글로 (P-029 A 후속 3)
  const plan =
    !web && auto.on && sit
      ? autoPlan(
          sit.id,
          sit.label,
          p.brief.industry || sit.industry,
          formFor(sit, p.brief.industry || sit.industry),
          auto.request ? requestLine(auto.request, p.shop.name, sit.id) : "",
          auto.line,
          auto.request ?? "",
        )
      : null;
  // 말풍선을 눌러 고치는 동안은 그 질문이 먼저 (P-029 A 4: 빈칸 묻기 · "이렇게 넣을까요?"가 가려 말풍선이 안 열렸음)
  // 부탁 글("… 포스터 만들어 줘")은 "이렇게 넣을까요?"를 거치지 않고 빠진 것만 묻는다 — 들어갈 글은 확인 카드에 보인다
  const autoPropose = plan !== null && !auto.ok && editing === null;
  // 알아들은 사실로 먼저 채운 빈칸 + 손님 답 (한 번 물은 뒤에는 없어도 되는 빈칸은 비워 둠)
  const autoAnswers: Record<string, string> = plan
    ? {
        ...(joint ? blankAfter(plan) : auto.request ? optionalBlank(plan) : {}),
        ...prefillAnswers(plan, {
          ...auto.facts,
          menuName: auto.facts?.menuName || p.brief.extra.treatment,
        }),
        ...auto.answers,
      }
    : auto.answers;
  const autoAsk =
    plan && auto.ok && editing === null
      ? (plan.asks.find((a) => !(a.id in autoAnswers)) ?? null)
      : null;
  const itemOk = !itemCheck || (p.brief.extra[WEB_KEYS.item] ?? "") !== itemCheck;
  const told: ChatState = {
    personal: p.personal,
    web,
    brief: p.brief,
    name: p.shop.name,
    itemOk,
    menu: p.shop.menus[0],
    photoCount: p.photos.length,
    offer: { benefit: p.shop.benefit, period: p.shop.period },
    skipped,
  };
  const state: ChatState = joint ? { ...told, skipped: skippedAfter(chatTurns(told), told) } : told;
  const turns = chatTurns(state);
  const cur = currentTurn(turns, state, editing);
  const history = turns.slice(
    0,
    turns.findIndex((t) => t.id === cur.id),
  );
  // 빠진 글 칸이 둘 이상이면 질문 하나로 (부탁 글은 하나여도 글로 읽어 "없어요"를 알아듣는다). 한 대화에 한 번
  const askable =
    autoAsk !== null ||
    "extra" in cur ||
    cur.id === "price" ||
    cur.id === "name" ||
    cur.id === "item" ||
    cur.id === "benefit" ||
    cur.id === "period";
  const needs =
    p.understand && !joint && editing === null && !autoPropose && askable
      ? needsNow(turns, state, auto.ok ? plan : null, autoAnswers)
      : [];
  const together =
    needs.length > 1 || (needs.length === 1 && autoAsk !== null && Boolean(auto.request))
      ? {
          ask: needs.length === 1 && autoAsk ? autoAsk.ask : askTogether(needs),
          example: exampleTogether(needs),
        }
      : null;
  // 첫 화면 = 아직 알릴 내용을 안 보낸 첫 차례 (말풍선을 눌러 고치러 돌아온 것은 대화 모양 그대로)
  const start =
    cur.id === "content" &&
    editing === null &&
    !talk.some((e) => e.at === "content") &&
    pending === null;
  const month = kstMonth();
  const full = isFullSize(p.size);
  const ex = exampleFor(p.brief.industry, p.purpose);
  // 고른 예시는 줄에 남겨 둔다 (예시를 누르면 업종이 정해져 줄이 그 업종 예시로 바뀌어도 고른 것이 보이게)
  // 웹배너는 음식점 · 카페 · 헬스 예시 줄을 보이지 않는다 (대표 "관계없는 것 빼")
  const rows = p.personal || web ? [] : withChosen(exampleRows(p.brief.industry, month), sit);
  // 웹배너는 알릴 내용이 선택 (이벤트 · 혜택 · 기간을 차례로 물음)
  const optional = web || (!p.personal && Boolean(sit) && contentOptional(p.brief));
  const webText =
    cur.id === "item" || cur.id === "benefit" || cur.id === "period" || cur.id === "cond";
  // 업종 · 홍보 차례도 적어서 답할 수 있다 (PROMO 가 읽고 칸을 채우거나 답함)
  const chipText =
    Boolean(p.understand) &&
    ((!web && (cur.id === "industry" || cur.id === "situation")) || cur.id === "confirm");
  const isText =
    !reading &&
    fixes.length === 0 &&
    !autoPropose &&
    (together !== null ||
      autoAsk !== null ||
      cur.id === "content" ||
      cur.id === "name" ||
      cur.id === "price" ||
      webText ||
      chipText ||
      "extra" in cur);

  // 입력창 글은 차례마다 새로 (보내기 전에는 주문서에 들어가지 않음 — 적는 도중에 차례가 넘어가지 않게)
  const turnKey = `${cur.id}|${editing ?? ""}|${autoPropose ? "propose" : together ? "together" : (autoAsk?.id ?? "")}`;
  const webValue = (id: TurnId): string =>
    id === "item"
      ? (p.brief.extra[WEB_KEYS.item] ?? "")
      : id === "cond"
        ? (p.brief.extra[WEB_KEYS.cond] ?? "")
        : id === "benefit"
          ? p.shop.benefit
          : id === "period"
            ? p.shop.period
            : "";
  const initialDraft = () =>
    autoAsk || together
      ? ""
      : "extra" in cur
        ? (p.brief.extra[cur.extra.key] ?? "")
        : cur.id === "content"
          ? p.brief.content || seed || (sit ? prefillOf(sit) : "")
          : cur.id === "name"
            ? p.shop.name
            : cur.id === "price"
              ? (p.shop.menus[0]?.price ?? "")
              : webValue(cur.id);
  const [draftKey, setDraftKey] = useState(turnKey);
  const [draft, setDraft] = useState(initialDraft);
  if (draftKey !== turnKey) {
    setDraftKey(turnKey);
    setDraft(initialDraft());
    setNudgeOn(false);
  }

  // 차례가 바뀌면 그 질문으로 (처음 열 때는 그대로)
  const firstTurn = useRef(true);
  useEffect(() => {
    if (firstTurn.current) {
      firstTurn.current = false;
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const w = selectAfter.current;
    selectAfter.current = null;
    // 입력창 높이가 바뀐 뒤(글 칸이 생기거나 빠짐)에 옮긴다 — 같은 순간에 옮기면 휴대폰에서 중간에 멈췄음
    const id = window.requestAnimationFrame(() => {
      curRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      const el = areaRef.current;
      if (!el) return;
      // 짚을 낱말이 있으면 그 부분만 골라 둔다 (바로 덮어 적게). 휴대폰은 자판이 화면을 덮지 않게 누를 때만 연다
      if (w) return selectIn(el, w);
      if (window.matchMedia("(pointer: fine)").matches) el.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [turnKey]);

  // 질문 · 잡담에 답하면 차례는 그대로라 위 효과가 안 돈다 → 답이 보이게 그 차례로
  useEffect(() => {
    if (!talk.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.requestAnimationFrame(() =>
      curRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
    );
    return () => window.cancelAnimationFrame(id);
  }, [talk.length]);

  function selectIn(el: HTMLTextAreaElement, w: string) {
    const i = el.value.indexOf(w);
    if (i < 0) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(i, i + w.length);
  }
  const skip = (id: TurnId) => setSkipped((s) => new Set(s).add(id));
  const done = () => {
    setByOwner((v) => new Set(v).add(cur.id));
    setEditing(null);
  };

  /** 알릴 내용의 메뉴 · 가격 · 날짜 · 혜택 · 인원을 뒤 칸에 채워 둔다 (이미 적은 칸은 그대로, carryOver.ts) */
  function applyCarry(
    content: string,
    situationId: string | undefined,
    industry: IndustryId | "",
    decided = false,
  ) {
    if (!content.trim()) return;
    const h = heard.current?.text === content ? heard.current.carry : {};
    fillWith({ ...carryFrom(situationId, content), ...h }, situationId, industry, web, decided);
  }
  /** 옮길 값(c)을 뒤 칸에 채우고 알릴 내용과 묶는다 (이미 적은 칸은 그대로) */
  /** decided = 홍보를 "기타 홍보"로 정함 (홍보 없이 기본 칸에 채움) */
  function fillWith(
    c: Carry,
    situationId: string | undefined,
    industry: IndustryId | "",
    asWeb = web,
    decided = false,
  ) {
    // 홍보를 알기 전에는 채우지 않는다 (2026-11-29 운영 시험: 홍보를 모를 때 날짜가 혜택·기간의 기간으로 들어갔음) — 홍보를 고를 때 다시 채움
    // 웹배너는 날짜 = 기간이 맞는 자리라 이벤트를 고르기 전에도 채운다 (혜택 · 기간 차례를 두 번 묻지 않게)
    if (!situationId && !asWeb && !decided) return;
    const m = mergeCarry(
      c,
      carried.current,
      p.shop,
      p.brief.extra,
      asWeb ? formFor(undefined, "") : formFor(situationById(situationId), industry),
    );
    carried.current = c;
    bindFilled(m.filled, c);
    if (Object.keys(m.shop).length) p.onShop(m.shop);
    if (m.extra) p.onBrief({ extra: m.extra });
  }
  /** 채운 칸을 알릴 내용의 낱말과 묶어 둔다 (칸을 고치면 글도 — editBound) */
  function bindFilled(filled: readonly BoundKey[], c: Carry) {
    for (const f of filled) {
      const pair: Record<BoundKey, [string | undefined, string | undefined]> = {
        name: [c.menuName, c.menuName === c.nameText ? c.nameText : undefined],
        price: [c.price, c.priceText],
        benefit: [c.benefit, c.benefit],
        period: [c.date, c.date],
        date: [c.date, c.date],
        people: [c.people, c.people],
      };
      const [value, text] = pair[f];
      bound.current[f] = value !== undefined && text ? { value, text } : undefined;
    }
  }

  /** 진짜 문답 (P-023 2단계): 자유 글을 글 AI 로 칸에 나눠 넣는다. 안 되면 조용히 지금 규칙 흐름 (보낼 때 applyCarry 로 이미 채움) */
  async function readText(text: string, industry: IndustryId | "" = p.brief.industry) {
    setReading(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 12_000);
    let u: Understood | null = null;
    let design: string[] = [];
    try {
      const res = await fetch("/api/auto/understand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, UNDERSTAND_MAX),
          industry: web ? "" : industry,
          situation: web ? "" : p.brief.situation,
        }),
        signal: ctrl.signal,
      });
      const j = res.ok
        ? ((await res.json()) as { result?: Understood | null; talk?: { design?: string[] } })
        : null;
      u = j?.result ?? null;
      design = j?.talk?.design ?? [];
    } catch {
      u = null;
    } finally {
      window.clearTimeout(timer);
      setReading(false);
    }
    const rest = takeWish(text, design);
    if (u) applyUnderstood(u, rest || text);
  }
  /** 디자인 요청은 따로 챙기고 홍보 내용만 돌려준다 (2026-12-04 대표: 요청한 디자인이 그대로 나오게 — 문구에 찍히지 않게 뺌) */
  function takeWish(text: string, design: readonly string[]): string {
    if (!design.length) return text;
    const q = latest.current;
    q.onBrief({ wish: design.reduce(addWish, q.brief.wish) });
    return withoutWish(text, design);
  }
  /** 대화 에이전트: 글 하나를 PROMO 에게 (칸 값 + 대화 종류 + 짧은 답). 횟수 넘음 · 실패면 null → 예전 규칙 흐름 */
  /** PROMO 의 답 (칸 값 · 대화 종류 · 짧은 답 + 지금 질문의 답인지 · 바꿀 값 · "만들어 줘") */
  type Talked = {
    fills: Understood | null;
    kind: TalkKind;
    reply: string;
    answers: boolean;
    changes: TalkChange[];
    make: boolean;
    design: string[];
  };
  async function talkTo(text: string, ask: string): Promise<Talked | null> {
    setReading(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 12_000);
    const lines: TalkLine[] = talk
      .flatMap((e): TalkLine[] => [
        { who: "owner", text: e.owner.slice(0, UNDERSTAND_MAX) },
        { who: "promo", text: e.reply },
      ])
      .slice(-TALK_KEEP);
    try {
      const res = await fetch("/api/auto/understand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, UNDERSTAND_MAX),
          industry: web ? "" : p.brief.industry,
          situation: web ? "" : p.brief.situation,
          ask: ask.slice(0, 80),
          talk: lines,
          order: orderNow(),
        }),
        signal: ctrl.signal,
      });
      const j = res.ok
        ? ((await res.json()) as {
            result?: Understood | null;
            talk?: {
              kind?: TalkKind;
              reply?: string;
              answers?: boolean;
              changes?: TalkChange[];
              make?: boolean;
              design?: string[];
            };
          })
        : null;
      if (!j?.talk?.kind) return null;
      // answers 가 없는 예전 서버 답이면 지금 질문의 답으로 본다 (예전 흐름 그대로)
      return {
        fills: j.result ?? null,
        kind: j.talk.kind,
        reply: j.talk.reply ?? "",
        answers: j.talk.answers ?? true,
        changes: Array.isArray(j.talk.changes) ? j.talk.changes : [],
        make: Boolean(j.talk.make),
        design: Array.isArray(j.talk.design) ? j.talk.design : [],
      };
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
      setReading(false);
    }
  }
  /** 글 AI 가 읽은 값을 주문서에 (판단은 chatApply.planUnderstood — 이미 적은 칸은 그대로, 지어 넣지 않음) */
  /** answer = 빠진 것을 물은 답 (부탁 글로 보지 않고, 들은 글을 덮지 않음) */
  function applyUnderstood(u: Understood, text: string, answer = false) {
    const q = latest.current;
    const r = planUnderstood(u, text, {
      brief: q.brief,
      shop: q.shop,
      size: q.size,
      sizeLock: q.sizeLock,
      goodsTouched,
      carried: carried.current,
      ownWords: ownWords || answer,
    });
    if (!answer) heard.current = { text, carry: r.heard };
    if (r.purpose) q.onPurpose(r.purpose);
    if (r.goodsSaid) setGoodsTouched(true);
    if (r.size) q.onSize(r.size);
    if (!answer || r.goodsSwap) setGoodsSwap(r.goodsSwap ?? null);
    if (r.merged) {
      carried.current = r.carry;
      bindFilled(r.merged.filled, r.carry);
    }
    if (r.itemGuess) setItemCheck(r.itemGuess);
    if (r.request === "web") {
      // 웹배너 부탁 글 ("배민 쿠폰 배너 만들어 줘"): 글은 넣지 않고 웹배너 차례로 — 말풍선에는 손님 글 그대로
      setWebAsk(text);
      skip("content");
    } else if (r.request === "auto") {
      setAuto({ on: true, ok: true, answers: {}, request: text, facts: r.facts });
      skip("content");
    }
    if (Object.keys(r.brief).length) q.onBrief(r.brief);
    if (Object.keys(r.shop).length) q.onShop(r.shop);
    if (u.fixes?.length) setFixes(u.fixes);
  }
  /** 지금 주문서 요약 (PROMO 가 답할 때 · 바꿀 값을 알아볼 때, 에이전트 고도화 2026-12-03) */
  function orderNow(): string {
    const q = latest.current;
    const placeName = WEB_PLACES.find((x) => x.id === q.brief.extra[WEB_KEYS.place])?.name ?? "";
    return orderSummary({
      goods: goodName,
      industry: web ? undefined : industryLabel,
      situation: web
        ? webEventById(q.brief.situation)?.label
        : situationById(q.brief.situation)?.label,
      // 첫 글을 읽을 때는 저장된 이름을 주지 않는다 (글에 적은 새 이름을 이미 있는 값으로 여겨 빠뜨렸음)
      name: cur.id === "content" ? "" : q.shop.name,
      menu: q.shop.menus[0]?.name,
      price: q.shop.menus[0]?.price,
      benefit: q.shop.benefit,
      period: q.shop.period,
      extra: web
        ? [
            ["올릴 곳", placeName],
            ["파는 상품", q.brief.extra[WEB_KEYS.item] ?? ""],
            ["조건", q.brief.extra[WEB_KEYS.cond] ?? ""],
          ]
        : form.extras.map((f): [string, string] => [f.label, q.brief.extra[f.key] ?? ""]),
      content: q.brief.content,
      wish: q.brief.wish,
    });
  }
  /**
   * 이미 들어간 값을 바꾸는 말 (에이전트 고도화 2026-12-03 — 예전엔 이름을 묻는 차례에 "가격 9500원으로 바꿔 줘"가 통째로 가게 이름이 됐음).
   * 바꿀 칸만 바꾸고 알릴 내용 속 같은 낱말도 함께 (rebind — 여러 칸이어도 글이 덮이지 않게 차례로). 돌려주는 말 = 실제로 바꾼 것만.
   */
  function applyChanges(list: readonly TalkChange[]): string {
    if (!list.length) return "";
    const q = latest.current;
    const f = web
      ? formFor(undefined, "")
      : formFor(situationById(q.brief.situation), q.brief.industry);
    let content = q.brief.content;
    const extra = { ...q.brief.extra };
    let extraTouched = false;
    const shopPatch: Partial<ShopInput> = {};
    let menu: MenuItem | null = q.shop.menus[0] ? { ...q.shop.menus[0] } : null;
    let menuTouched = false;
    const applied: TalkChange[] = [];
    const rebound = (key: BoundKey, cur: string, value: string, toText?: (v: string) => string) => {
      const r = rebind(bound.current[key], cur, value, content, toText);
      content = r.content;
      bound.current[key] = r.bound;
    };
    for (const c of list) {
      if (c.field === "shopName") {
        shopPatch.name = c.value.slice(0, 40);
      } else if (c.field === "menuName" && web) {
        extra[WEB_KEYS.item] = c.value.slice(0, WEB_MAX.item);
        extraTouched = true;
      } else if (c.field === "menuName") {
        rebound("name", menu?.name ?? "", c.value);
        menu = { name: c.value.slice(0, 40), price: menu?.price ?? "" };
        menuTouched = true;
      } else if (c.field === "price" && !web) {
        rebound("price", menu?.price ?? "", c.value, priceText);
        menu = { name: menu?.name ?? "", price: c.value };
        menuTouched = true;
      } else if (c.field === "benefit" && (web || f.offer)) {
        rebound("benefit", q.shop.benefit, c.value);
        shopPatch.benefit = c.value.slice(0, WEB_MAX.benefit);
      } else if (c.field === "date") {
        const d = web
          ? undefined
          : (f.extras.find((x) => x.date && x.required) ?? f.extras.find((x) => x.date));
        if (d) {
          rebound("date", extra[d.key] ?? "", c.value);
          extra[d.key] = c.value;
          extraTouched = true;
        } else if (web || f.offer) {
          rebound("period", q.shop.period, c.value);
          shopPatch.period = c.value.slice(0, WEB_MAX.period);
        } else continue;
      } else if (c.field === "people" && f.extras.some((x) => x.key === "people")) {
        rebound("people", extra.people ?? "", c.value);
        extra.people = c.value;
        extraTouched = true;
      } else continue;
      applied.push(c);
    }
    if (menu && menuTouched) shopPatch.menus = [menu, ...q.shop.menus.slice(1)];
    if (Object.keys(shopPatch).length) q.onShop(shopPatch);
    const briefPatch: Partial<Brief> = {
      ...(content !== q.brief.content ? { content } : {}),
      ...(extraTouched ? { extra } : {}),
    };
    if (Object.keys(briefPatch).length) q.onBrief(briefPatch);
    return changeNote(applied);
  }
  /** "알아서 정해 주세요" 시작: 알릴 내용은 비워 두고 업종 · 홍보로 */
  function startAuto() {
    setAuto({ ...AUTO_OFF, on: true });
    skip("content");
    setDraft("");
    done();
  }
  /** 직접 쓸게요 · 홍보를 안 고름: 알릴 내용 차례로 돌아감 */
  function stopAuto() {
    setAuto(AUTO_OFF);
    unskip("content");
  }
  function unskip(id: TurnId) {
    setSkipped((v) => {
      const n = new Set(v);
      n.delete(id);
      return n;
    });
  }
  function answerAuto(id: string, value: string) {
    const answers = { ...autoAnswers, [id]: value };
    if (!plan || plan.asks.some((a) => !(a.id in answers)))
      return setAuto({ ...auto, answers: { ...auto.answers, [id]: value } });
    finishAuto(answers);
  }
  /** 빈칸을 다 채움: 틀에 넣은 한 줄 = 알릴 내용, 메뉴 · 혜택 칸도 (지어 넣은 것 없음 — 손님 글 · 답만) */
  function finishAuto(answers: Record<string, string>) {
    if (!plan) return;
    const r = autoResult(plan, answers, auto.facts);
    if (auto.request) setFirstWords(auto.request);
    // 손님이 말한 값으로 채운 글이라 예시와 같아도 "바꿀 낱말"로 짚지 않는다 ("크리스마스 케이크 예약"이 만들기를 막았음)
    setNudged(true);
    p.onBrief({ content: r.content });
    stopAuto();
    // 답한 메뉴 · 가격 · 혜택을 같은 규칙으로 뒤 칸에 (글 속 낱말과 묶기 포함)
    fillWith(
      {
        ...carryFrom(p.brief.situation, r.content),
        ...(r.menu?.name ? { menuName: r.menu.name, nameText: r.menu.name } : {}),
        ...(r.menu?.price
          ? { price: r.menu.price, priceText: priceLiteral(r.content, r.menu.price) }
          : {}),
        ...(r.benefit ? { benefit: r.benefit } : {}),
      },
      p.brief.situation,
      p.brief.industry,
    );
  }
  /** 오타 확인 ("혹시 '쯔유'인가요?"): 맞아요 = 글 · 가게 이름 · 메뉴 이름의 그 낱말을 바꿈, 그대로 = 두기. 손님이 고른 값만 쓴다 */
  function resolveFix(ok: boolean) {
    const f = fixes[0];
    setFixes((v) => v.slice(1));
    if (!ok || !f) return;
    const q = latest.current;
    const swap = (v: string) => v.split(f.from).join(f.to);
    if (q.brief.content.includes(f.from)) q.onBrief({ content: swap(q.brief.content) });
    const shopPatch: Partial<ShopInput> = {};
    if (q.shop.name.includes(f.from)) shopPatch.name = swap(q.shop.name);
    if (q.shop.menus.some((m) => m.name.includes(f.from)))
      shopPatch.menus = q.shop.menus.map((m) => ({ ...m, name: swap(m.name) }));
    if (Object.keys(shopPatch).length) q.onShop(shopPatch);
    const b = bound.current.name;
    if (b) bound.current.name = { value: swap(b.value), text: swap(b.text) };
    const c = carried.current;
    carried.current = {
      ...c,
      ...(c.menuName ? { menuName: swap(c.menuName) } : {}),
      ...(c.nameText ? { nameText: swap(c.nameText) } : {}),
    };
  }
  /** 묶인 칸을 고치면 알릴 내용의 같은 낱말도 바꾼다 (carryOver.rebind). cur = 고치기 전 칸 값, toText = 칸 값 → 글 꼴 */
  function editBound(key: BoundKey, cur: string, value: string, toText?: (v: string) => string) {
    const r = rebind(bound.current[key], cur, value, p.brief.content, toText);
    if (r.content !== p.brief.content) p.onBrief({ content: r.content });
    bound.current[key] = r.bound;
  }

  /** 상황 고르기: 목적 · 어울리는 상품 하나 (직접 고른 적 없으면, 잠긴 상품이면 포스터) — 예전 주문서 pickSituation 과 같음 */
  function pickSituation(x: Situation) {
    // 같은 홍보를 다시 고르면 아무것도 바꾸지 않는다 (P-019 ② 점검: 고친 차례에서 같은 홍보를 누르면 고른 전단지가 포스터로 돌아갔음)
    if (x.id === p.brief.situation) return;
    p.onBrief({ situation: x.id, ...(p.brief.industry ? {} : { industry: x.industry }) });
    p.onPurpose(x.purpose);
    // 손님이 고른 상품은 그대로 · 추천으로 바꾸면 홍보 말풍선 아래에 보인다 (P-029 A 5, chatApply.goodsAfterPick)
    const next = goodsAfterPick(sit?.id, x.id, p.size, goodsTouched, p.sizeLock);
    if (next) {
      p.onSize(next);
      setGoodsSwap({ from: p.size, to: next });
    }
    applyCarry(p.brief.content, x.id, p.brief.industry || x.industry);
  }
  /**
   * "기타 홍보" (P-029 A 후속 2, 2026-12-01 운영 시험: 부탁 글 뒤 이걸 누르면 대화가 빈 첫 화면으로 돌아감 — 3686902 전부터 있던 결함).
   * 부탁 글이면 표의 틀 대신 손님 글(부탁 말 · 가게 이름만 뺌)을 넣을 글로 하고 다음 차례로. 첫 말풍선은 손님 글 그대로.
   * 홍보가 정해졌으니 들은 혜택 · 날짜를 기본 칸(혜택 · 기간)에 채운다.
   */
  /** said = 홍보 차례에 적어서 답했는데 맞는 홍보가 없을 때 그 답 (2026-12-08 대표 "버튼 대신 문답": 억지로 틀에 넣지 않고 손님 말 그대로 넣을 글에 더함) */
  function pickNone(said = "") {
    skip("situation");
    setOtherSaid(said);
    const add = (base: string) =>
      said && !base.includes(said) ? [base.trim(), said].filter(Boolean).join("\n") : base;
    const request = auto.on ? auto.request : undefined;
    const body = request ? add(requestBody(request, p.shop.name)) : "";
    if (auto.on) setAuto(AUTO_OFF);
    if (!request && said) {
      const next = add(p.brief.content);
      unskip("content");
      p.onBrief({ content: next });
      applyCarry(next, undefined, p.brief.industry, true);
      return done();
    }
    if (auto.on && !body) {
      // 넣을 글이 없으면 알릴 내용을 대화 안에서 묻는다 (첫 화면으로 돌아가지 않게)
      unskip("content");
      return setEditing("content");
    }
    if (request) {
      setFirstWords(request);
      unskip("content");
      p.onBrief({ content: body });
      const h = heard.current?.text === request ? heard.current.carry : {};
      fillWith({ ...carryFrom(undefined, body), ...h }, undefined, p.brief.industry, false, true);
    } else applyCarry(p.brief.content, undefined, p.brief.industry, true);
    done();
  }
  /** 첫 차례 예시 줄: 상황이 골라지고 입력창에 예시가 들어간다 (바꿀 낱말은 칩, 빈칸 채우기). 예시를 넣지 않는 상황(날짜가 겹침)은 알릴 내용을 넘긴다 */
  function pickExample(x: Situation) {
    pickSituation(x);
    const pre = prefillOf(x);
    if (!pre && contentOptional({ ...p.brief, industry: x.industry, situation: x.id })) {
      skip("content");
      return done();
    }
    setDraft(pre);
    setNudgeOn(false);
    const w = fillOf(x.id).words[0];
    window.setTimeout(() => areaRef.current && w && selectIn(areaRef.current, w), 0);
  }

  /** 다른 것을 만들어 달라는 말: 하던 이야기를 들고 그 대화로 이어 간다 (arrows.ts) */
  function goArrow(to: "cards" | "blog", text: string) {
    setDraft("");
    if (!(to === "blog" ? p.blogOpen : p.cardsOpen))
      return setTalk((v) => [...v, { at: cur.id, owner: text, reply: ARROW_SOON[to], side: true }]);
    passOn(to, carryStory(to, text, p.brief.content));
    router.push(`/create/${to}`);
  }
  function send() {
    const text = withMenuPrices(draft.trim(), p.menuBook ?? []);
    const to = arrowIn(text);
    if (to && to !== "promo") return goArrow(to, text);
    if (together) {
      if (text) void sendTogether(text, together.ask);
      return;
    }
    if (autoAsk) {
      if (text) answerAuto(autoAsk.id, text);
      return;
    }
    if (cur.id === "content") {
      // "모르겠어 · 알아서 해 줘": 글은 넣지 않고 업종 · 홍보부터 (그 글에 업종이 있으면 문답 읽기로 채움)
      // 웹배너는 표의 틀이 없어 "알아서"면 글 없이 웹배너 차례로
      if (web && text && wantsAuto(text)) {
        skip("content");
        return done();
      }
      if (p.understand && text && wantsAuto(text)) {
        startAuto();
        void readText(text);
        return;
      }
      if (!text) {
        if (!optional) return;
        skip("content");
        return done();
      }
      const w = untouchedWord(p.brief.situation, text);
      if (w && !nudged) {
        setNudged(true);
        setNudgeOn(true);
        if (areaRef.current) selectIn(areaRef.current, w);
        return;
      }
    }
    if (!text) return;
    if (p.understand) return void sendTalk(text);
    commit(text, null);
  }
  /** 대화 에이전트: PROMO 에게 먼저 보내고, 주문 말이면 그 차례에 넣고(commit) · 질문 · 잡담이면 답만 (차례 그대로) */
  async function sendTalk(text: string) {
    const at = cur.id;
    const chip = at === "industry" || at === "situation";
    setDraft("");
    setPending(text);
    const r = await talkTo(text, askOf(cur, state)).finally(() => setPending(null));
    const side = (reply: string) => setTalk((v) => [...v, { at, owner: text, reply, side: true }]);
    if (r && r.kind !== "order")
      return side(r.reply || TALK_FALLBACK[r.kind as Exclude<TalkKind, "order">]);
    const rest = r ? takeWish(text, r.design) : text;
    if (r?.design.length) {
      // 디자인 말만 한 글: 챙겨 두고 지금 질문 그대로
      if (!rest) {
        if (at === "confirm" && r.make) makeSoon.current = true;
        return side(r.reply || WISH_REPLY);
      }
      if (at === "content") setSaid({ full: text, kept: rest });
    }
    if (at === "industry" && !r) return side("아래에서 골라 주세요.");
    if (at === "confirm" && !r) return side("아래 '만들기'를 눌러 주세요.");
    // 만들기 차례의 말 · 지금 질문의 답이 아니라 이미 들어간 값을 바꾸는 말: 차례는 그대로, 새로 들은 것 · 바꾼 것만 넣는다
    if (r && (at === "confirm" || (!chip && at !== "content" && !r.answers))) {
      if (r.fills) applyUnderstood(r.fills, rest, true);
      // 주문서 값이 바뀐 다음에 바꾼다 (같은 칸을 덮지 않게). "만들어 줘"는 바꾼 값이 들어간 다음 그리기에서 만든다 (makeSoon)
      window.setTimeout(() => {
        const note = applyChanges(r.changes);
        const go = at === "confirm" && r.make;
        if (go) makeSoon.current = true;
        side(
          note
            ? [note, r.design.length ? WISH_REPLY : go ? "이 내용으로 만들게요." : ""]
                .filter(Boolean)
                .join(" ")
            : r.reply || (go ? "이 내용으로 만들게요." : TALK_FALLBACK.chat),
        );
      }, 0);
      return;
    }
    commit(rest, r?.fills ?? null);
    // 지금 질문의 답과 함께 다른 값도 바꾸라고 했으면 (예: "온기국밥이고 가격은 9500원으로") 그 값도 — 알릴 내용 차례는 글 자체가 답이라 빼고
    window.setTimeout(() => {
      const note = r && at !== "content" ? applyChanges(r.changes) : "";
      const reply =
        note || orderReply(text, r?.reply ?? "") || (r?.design.length ? WISH_REPLY : "");
      if (reply)
        setTalk((v) => [
          ...v.filter((e) => chip || e.at !== at || e.side),
          { at, owner: text, reply, side: chip },
        ]);
    }, 0);
  }
  /** 빠진 것을 한 번에 물은 답: 글에서 읽어 여러 칸에 나눠 넣는다 (질문 · 잡담이면 답만, 다시 물음) */
  async function sendTogether(text: string, ask: string) {
    const at = cur.id;
    setDraft("");
    setPending(text);
    const r = await talkTo(text, ask).finally(() => setPending(null));
    if (r && r.kind !== "order")
      return setTalk((v) => [
        ...v,
        {
          at,
          owner: text,
          reply: r.reply || TALK_FALLBACK[r.kind as Exclude<TalkKind, "order">],
          side: true,
        },
      ]);
    const rest = r ? takeWish(text, r.design) : text;
    if (r && !rest)
      return setTalk((v) => [...v, { at, owner: text, reply: r.reply || WISH_REPLY, side: true }]);
    // 이미 정해진 업종 · 홍보 · 상품은 답으로 바꾸지 않는다 (가게 이름에 든 낱말로 업종이 바뀌지 않게)
    const u: Understood = {
      ...(r?.fills ?? readByRule(rest)),
      industry: undefined,
      situation: undefined,
      goods: undefined,
    };
    applyUnderstood(u, rest, true);
    if (auto.on)
      setAuto((v) => ({
        ...v,
        facts: { ...v.facts, ...factsOf(u, rest), said: `${v.facts?.said ?? ""} ${rest}` },
      }));
    // 이름을 직접 말했으면 그 이름이 이긴다 (저장한 이름 · 글에서 짐작한 이름보다)
    if (u.shopName) p.onShop({ name: u.shopName });
    setJoint({
      at,
      ask,
      owner: text,
      reply: orderReply(text, r?.reply ?? "") || (r?.design.length ? WISH_REPLY : ""),
    });
    window.setTimeout(() => {
      const note = r ? applyChanges(r.changes) : "";
      if (note) setJoint({ at, ask, owner: text, reply: note });
    }, 0);
  }
  // 부탁 글의 빈칸을 다 알면 넣을 글을 짓는다 (물을 것이 없으면 묻지 않고 확인 카드로)
  const autoReady =
    plan !== null &&
    auto.ok &&
    editing === null &&
    !reading &&
    together === null &&
    autoAsk === null;
  useEffect(() => {
    if (autoReady) finishAuto(autoAnswers);
  });
  // 카드뉴스 대화에서 이어 온 부탁을 바로 보낸다 (arrows.ts)
  useEffect(() => {
    // 제작 요청에 사장님이 보낸 사진이 있으면 먼저 넣을 사진으로 (3장까지)
    const sent = takePassedPhotos("promo").slice(0, Math.max(0, 3 - p.photos.length));
    if (sent.length)
      void Promise.all(
        sent.map((src) =>
          fetch(src)
            .then((r) => (r.ok ? r.blob() : null))
            .catch(() => null),
        ),
      ).then((blobs) => {
        const urls = blobs.filter((b): b is Blob => Boolean(b)).map((b) => URL.createObjectURL(b));
        if (urls.length) p.onPhotos([...p.photos, ...urls]);
      });
    const text = takePassed("promo");
    if (text) window.setTimeout(() => void sendTalk(text), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면을 열 때 한 번
  }, []);
  // "만들어 줘": 바꾼 값이 들어간 그리기 다음에 만든다 (먼저 만들면 바꾸기 전 주문서로 만들어짐)
  const makeSoon = useRef(false);
  useEffect(() => {
    if (!makeSoon.current) return;
    makeSoon.current = false;
    make();
  });
  /** 보낸 글을 지금 차례에 넣는다 (u = PROMO 가 읽은 칸 값, 없으면 예전 규칙 그대로) */
  function commit(text: string, u: Understood | null) {
    if (cur.id === "industry" || cur.id === "situation") {
      // 홍보 차례에 적은 답이 표의 홍보와 맞지 않으면 "그 밖의 홍보"로, 손님 말 그대로 (주제 칩 없음)
      if (cur.id === "situation" && !(u?.situation && !refusesSituation(u.situation, text))) {
        if (u) applyUnderstood({ ...u, situation: undefined }, text);
        return void window.setTimeout(() => pickNone(text.trim().slice(0, 120)), 0);
      }
      if (u) applyUnderstood(u, text);
      return;
    }
    if (cur.id === "content") {
      // 손님이 직접 쓴 글이면 "알아서" 틀 · 부탁 글 말풍선은 끝 (말풍선을 눌러 고쳐 보낸 경우)
      if (auto.on) stopAuto();
      if (webAsk !== null) {
        setWebAsk(null);
        unskip("content");
      }
      setSeed(null);
      setFirstWords(null);
      p.onBrief({ content: text });
      applyCarry(text, p.brief.situation, p.brief.industry);
      done();
      // 주문서 값이 바뀐 다음 그리기에서 칸을 채운다 (이미 적은 칸은 그대로)
      if (u) window.setTimeout(() => applyUnderstood(u, text), 0);
      return;
    }
    if ("extra" in cur) {
      // 알릴 내용에서 옮겨 온 날짜 · 인원을 고치면 글의 같은 낱말도 (두 날짜가 홍보물에 들어가지 않게)
      setExtra(cur.extra.key, text);
    } else if (cur.id === "name") {
      p.onShop({ name: (u?.shopName || text).slice(0, 40) });
    } else if (cur.id === "price") setMenu(0, { price: (u?.price || text).replace(/[^\d]/g, "") });
    else if (cur.id === "item" || cur.id === "cond") {
      if (cur.id === "item") setItemCheck(null);
      p.onBrief({
        extra: { ...p.brief.extra, [WEB_KEYS[cur.id]]: text.slice(0, WEB_MAX[cur.id]) },
      });
    } else if (cur.id === "benefit" || cur.id === "period")
      setOffer(cur.id, text.slice(0, WEB_MAX[cur.id]));
    done();
  }
  function make() {
    if (p.busy) return p.onSubmit();
    if (banned.length) return;
    const w = untouchedWord(p.brief.situation, p.brief.content);
    if (w && !nudged) {
      // 예시 그대로 만들려 하면 알릴 내용 차례로 한 번 돌아가 바꿀 낱말을 짚는다 (안내 문장 없이 빨간 테두리)
      setNudged(true);
      selectAfter.current = w;
      setEditing("content");
      window.setTimeout(() => setNudgeOn(true), 0);
      return;
    }
    p.onSubmit(transcript());
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    // 한글 조합 중 Enter 는 글자 확정 (보내지 않음)
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    const multi = cur.id === "content" || ("extra" in cur && Boolean(cur.extra.lines));
    // 여러 줄 칸은 휴대폰에서 Enter = 줄바꿈, PC 는 Enter = 보내기 (Shift+Enter 줄바꿈)
    if (multi && !window.matchMedia("(pointer: fine)").matches) return;
    e.preventDefault();
    send();
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const urls = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 3 - p.photos.length)
      .map((f) => URL.createObjectURL(f));
    p.onPhotos([...p.photos, ...urls]);
  }
  /** 가게 자료 한 장을 넣을 사진 · 로고로 (서버 그림을 받아 브라우저 파일로) */
  async function takeShopFile(src: string, as: "photo" | "logo") {
    const blob = await fetch(src)
      .then((r) => (r.ok ? r.blob() : null))
      .catch(() => null);
    if (!blob) return;
    if (as === "photo") {
      if (p.photos.length < 3) p.onPhotos([...p.photos, URL.createObjectURL(blob)]);
      return;
    }
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "logo.png", { type: blob.type || "image/png" }));
    p.onLogos?.(dt.files);
  }
  const removePhoto = (i: number) => {
    URL.revokeObjectURL(p.photos[i]);
    p.onPhotos(p.photos.filter((_, j) => j !== i));
  };

  // 업종 칸: 열린 업종만 고르고, 닫힌 업종은 이름만 한 줄 (예전 주문서와 같음)
  const isClosedTile = (i: (typeof INDUSTRY_TILES)[number]) =>
    Boolean(i.later) || i.members.every((m) => CLOSED_INDUSTRIES.has(m));
  const openTiles = INDUSTRY_TILES.filter((i) => !isClosedTile(i));
  const soonTiles = INDUSTRY_TILES.filter(isClosedTile);
  const industryLabel =
    INDUSTRY_TILES.find(
      (i) => !i.later && (i.members as readonly string[]).includes(p.brief.industry),
    )?.label ??
    INDUSTRIES.find((i) => i.id === p.brief.industry)?.label ??
    "";

  /** 그 차례에서 주고받은 말 (side = 질문 · 잡담: 손님 말 + 답 / 아니면 그 차례 답 밑 PROMO 답) */
  const talkFor = (at: TurnId) => talk.filter((e) => e.at === at);
  function talkView(at: TurnId, side: boolean) {
    const list = talk.filter((e) => e.at === at && e.side === side);
    if (!list.length) return null;
    return (
      <div className="mt-3 space-y-3">
        {list.map((e, i) => (
          <div key={i} className="space-y-3">
            {side && (
              <div className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-line break-keep rounded-card border border-line-soft bg-subtle px-4 py-3 text-base text-ink">
                  {e.owner}
                </p>
              </div>
            )}
            <p className="max-w-[85%] whitespace-pre-line break-keep text-base leading-relaxed text-ink">
              {e.reply}
            </p>
          </div>
        ))}
      </div>
    );
  }

  /** 첫 말풍선은 디자인 말을 빼기 전, 손님이 쓴 글 그대로 */
  const asSaid = (kept: string) => (said && kept === said.kept ? said.full : kept);
  const firstSaid = () =>
    asSaid(
      contentBubble({
        content: p.brief.content,
        skipped: skipped.has("content"),
        autoOn: auto.on,
        request: auto.request,
        webAsk,
        firstWords,
      }),
    );
  /** 손님이 답하지 않았는데 채워진 차례 (가입 때 고른 업종 · 저장한 가게 이름 · PROMO 가 글에서 알아낸 값) */
  const knownTurn = (t: Turn): boolean =>
    t.id !== "content" && !byOwner.has(t.id) && !talkFor(t.id).length;
  function answerOf(t: Turn): string {
    if (t.id === "content") return firstSaid();
    if (skipped.has(t.id))
      return t.id === "situation" ? otherLabel : t.id === "event" ? "기타 이벤트" : "해당 없음";
    if ("extra" in t) return p.brief.extra[t.extra.key] ?? "";
    switch (t.id) {
      case "industry":
        return industryLabel;
      case "situation":
        return sit?.label ?? "";
      case "photo":
        return `사진 ${p.photos.length}장`;
      case "price":
        return priceText(p.shop.menus[0]?.price ?? "");
      case "name":
        return p.shop.name;
      case "confirm":
        return "";
      case "place":
        return WEB_PLACES.find((x) => x.id === place)?.name ?? "";
      case "event":
        return webEventById(p.brief.situation)?.label ?? "";
      case "item":
      case "benefit":
      case "period":
      case "cond":
        return webValue(t.id);
    }
  }

  /** 결과 화면으로 넘길 대화 (PROMO 가 아는 정보로 채운 차례는 빼고, 실제로 주고받은 말만) */
  function transcript(): TalkLine[] {
    const out: TalkLine[] = [];
    const add = (who: TalkLine["who"], text: string) =>
      text.trim() && out.push({ who, text: text.trim() });
    const addJoint = (j: Joint) => [
      add("promo", j.ask),
      add("owner", j.owner),
      add("promo", j.reply),
    ];
    for (const t of turns) {
      if (joint?.at === t.id) addJoint(joint);
      const a = answerOf(t);
      const mine = Boolean(a) && !knownTurn(t);
      if (mine && t.id !== "content") add("promo", askOf(t, state));
      for (const e of talkFor(t.id).filter((x) => x.side))
        [add("owner", e.owner), add("promo", e.reply)];
      if (mine) add("owner", a);
      for (const e of talkFor(t.id).filter((x) => !x.side)) add("promo", e.reply);
    }
    if (joint && !turns.some((t) => t.id === joint.at)) addJoint(joint);
    return out;
  }

  // 디자인 칩: 그 업종 · 그 상황에서 고를 수 있는 기법 (INDUSTRY_LOOKS · INDUSTRY_AVOID 는 lookChoices 가 거름)
  // 웹배너 = 웹배너 틀 셋 (예전 음식점 · 카페 · 헬스 디자인은 뺌, 포스터 디자인팀 메모 1)
  // 개인 탭(온라인 피드) · 웹배너 이벤트면 이벤트에 안 맞는 틀(스티커)을 뺌 (포스터 디자인팀 edb2f2a)
  const choices = web
    ? webChoices(place, p.photos.length > 0)
    : eventSafe(lookChoices(p.brief.industry, sit, p.size), {
        personal: p.personal,
        situation: p.brief.situation,
      });
  // 고른 디자인은 지금 업종에서 고를 수 있는 것만 센다 (업종을 바꾸면 앞 업종 기법은 그리지 않는다 — briefLooks 와 같은 거름, 오른쪽 패널 n/2 와 같게).
  // 예전 업종 기법이 남아 칸을 차지하면 새로 고를 때 보이는 것이 빠졌음 (P-019 점검: 음식점 → 카페)
  const pickedLooks = p.brief.looks.filter((l) => choices.includes(l));
  // 이번 홍보물에 반영할 취향 (지난번 받은 디자인은 그 디자인을 실제로 그릴 때만)
  const taste: ShopTaste = {
    ...p.taste,
    look: web ? null : likedLook(p.taste, { chosen: p.brief.looks, choices, situation: sit }),
  };
  const tastes = tasteRows(taste, (l) => LOOK_INFO[l].name);
  const openDesign = () => {
    // 넓은 화면은 오른쪽 디자인 예시 패널이 첫 화면부터 늘 펼쳐져 있다 → 판을 열지 않고 패널 맨 위로 + 잠깐 테두리 (P-019 ② · P-028 D)
    const panel = wideScreen() ? document.getElementById(DESIGN_PANEL_ID) : null;
    if (panel) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // 포커스를 먼저 (스크롤 뒤에 포커스를 옮기면 부드러운 스크롤이 멈췄음)
      panel.focus({ preventScroll: true });
      panel.parentElement?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      flashPanel(panel);
      return;
    }
    // 휴대폰 · 태블릿 = 아래 판 (같은 갤러리, P-028 E)
    setSheet("design");
  };
  /** 갤러리 카드의 "이 홍보로 만들까요?" → 좋아요 (업종 · 홍보 · 목적 + 알릴 내용의 값 옮기기 — 홍보 칩을 고른 것과 같게) */
  function takeSuggestion(sg: Suggestion) {
    const x = situationById(sg.situation);
    if (!x) return p.onBrief({ situation: sg.situation });
    const ind = sg.industry ?? x.industry;
    p.onBrief({ industry: ind, situation: x.id });
    p.onPurpose(x.purpose);
    applyCarry(p.brief.content, x.id, ind);
  }
  const designLabel = full
    ? pickedLooks.length
      ? pickedLooks.map((l) => LOOK_INFO[l].name).join(" · ")
      : "디자인: 추천"
    : "세부 설정";
  const goodName = goodLabel(p.size, p.personal);

  // 상품 목록 (예전 주문서와 같은 거름: 업종에 안 맞는 칸 · 닫힌 상품 · 메뉴판은 "메뉴판·가격표" 상황에서만)
  const isSoon = (g: ChatGood) =>
    Boolean(g.soon) &&
    !(
      (g.id === "menu" && p.menuOpen) ||
      (g.id === "cards" && p.cardsOpen) ||
      (g.id === "blogphoto" && p.blogOpen) ||
      (g.id === "coupon" && p.couponOpen)
    );
  const menuHere = Boolean(sit?.id.endsWith("-price"));
  // 개인 탭은 이름만 개인에 맞게 (준비 중인 것은 아래 한 줄로 — 블로그 포스팅 사진 · 카드뉴스, 2026-11-28 대표)
  const personalGoods = PERSONAL_GOODS.flatMap((x) => {
    const g = CHAT_GOODS.find((y) => y.id === x.id);
    return g ? [{ g, name: x.name, spec: x.spec }] : [];
  });
  const goodsList: { g: ChatGood; name: string; spec: string }[] = p.personal
    ? personalGoods.filter(({ g }) => !isSoon(g))
    : CHAT_GOODS.filter(
        (g) =>
          !(p.brief.industry && g.hideFor?.includes(p.brief.industry as IndustryId)) &&
          !isSoon(g) &&
          (g.id !== "menu" || menuHere),
      ).map((g) => ({ g, name: g.name, spec: g.spec }));
  const soonGoods: { name: string }[] = p.personal
    ? personalGoods.filter(({ g }) => isSoon(g))
    : CHAT_GOODS.filter(
        (g) =>
          isSoon(g) && !(p.brief.industry && g.hideFor?.includes(p.brief.industry as IndustryId)),
      );

  const confirm = cur.id === "confirm";
  // 병원: 의료광고에 쓸 수 없는 표현이 든 채로는 만들지 않는다 (서버도 크레딧을 빼기 전에 막음)
  const banned =
    p.brief.industry === "clinic"
      ? medicalAdWords(
          [p.brief.content, p.shop.name, p.shop.benefit, ...Object.values(p.brief.extra)].join(
            "\n",
          ),
        )
      : [];
  // 부탁에는 있었지만 넣을 글에서 빠진 표현: 왜 빠졌는지 말해 준다
  const leftOut =
    p.brief.industry === "clinic" && confirm && banned.length === 0
      ? medicalAdWords(firstSaid())
      : [];
  const overlay =
    reading || fixes.length > 0 || autoPropose || together !== null || autoAsk !== null;
  const leftWords =
    cur.id === "content" && !autoAsk
      ? fillOf(p.brief.situation).words.filter((w) => draft.includes(w))
      : [];
  const canSend =
    cur.id === "content" && !autoAsk && !together
      ? Boolean(draft.trim()) || optional
      : Boolean(draft.trim());
  const webHolder: Partial<Record<TurnId, string>> = {
    item: "예) 겨울 니트 · 가디건",
    benefit: `예) ${web || !ex.benefit ? benefitExample(p.brief.situation) : ex.benefit}`,
    period: `예) ${web ? "12월 1일 ~ 12월 7일" : ex.period}`,
    cond: "예) 5만 원 이상 구매 시",
  };
  const menuEx = web
    ? { name: "겨울 니트", price: "39,000" }
    : menuExample(p.brief.situation, p.brief.industry, p.purpose);
  // 홍보 차례 예시 (2026-12-08 대표 "버튼 대신 문답"): 그 업종 홍보 셋 — 고르는 칩은 없고 적어서 답함
  const sitHolder = `예) ${situationChips(p.brief.industry, month)
    .slice(0, 3)
    .map((c) => c.situation.label)
    .join(" · ")}`;
  const placeholder = together
    ? together.example
    : autoAsk
      ? autoAsk.placeholder
      : cur.id === "situation"
        ? sitHolder
        : "extra" in cur
          ? cur.extra.placeholder
          : cur.id === "price"
            ? `예) ${menuEx.price}`
            : cur.id === "name"
              ? p.personal
                ? "예) 김지은 · 활동명"
                : web
                  ? "예) 니트공방"
                  : `예) ${ex.name}`
              : cur.id === "content"
                ? "홍보 내용"
                : (webHolder[cur.id] ?? "");
  const form = web ? formFor(undefined, "") : formFor(sit, p.brief.industry);
  const setMenu = (i: number, patch: Partial<MenuItem>) => {
    p.onShop({ menus: p.shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
    // 첫 줄이 알릴 내용에서 옮겨 온 메뉴면 글의 같은 낱말도 (P-023 한 곳으로 묶기 — 손님이 따로 적은 줄이면 글은 그대로)
    const row = p.shop.menus[0];
    if (i !== 0 || !row) return;
    if (patch.price !== undefined) editBound("price", row.price, patch.price, priceText);
    if (patch.name !== undefined) editBound("name", row.name, patch.name);
  };
  /** 혜택 · 기간 칸도 알릴 내용에서 옮겨 온 값이면 글과 같이 */
  const setOffer = (key: "benefit" | "period", v: string) => {
    p.onShop({ [key]: v });
    editBound(key, p.shop[key], v);
  };
  const person = sit?.hero === "person";

  // 가게 ↔ 개인 (2026-11-24 사용자): 가게 = 업종 · 상황, 개인 = 블로그 포스팅 사진 · 웹 배너 · 온라인 홍보물 · 고른 쪽 주황 (2026-11-29 대표 "가게 개인 여기를 주황 버튼으로")
  const toggle = p.onMode && (
    <div className={`mb-8 flex ${start ? "justify-center" : ""}`}>
      <div
        className="inline-flex gap-1 rounded-btn border border-line p-1"
        role="radiogroup"
        aria-label="만드는 사람"
      >
        {(
          [
            [false, "가게"],
            [true, "개인"],
          ] as const
        ).map(([v, label]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={p.personal === v}
            onClick={() => p.onMode?.(v)}
            className={`press h-10 rounded-btn px-6 text-sm font-semibold ${p.personal === v ? "bg-brand-700 text-white" : "text-body hover:bg-subtle"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  // 첫 화면 상품 아이콘 한 줄 (P-020 A): 가게 = 포스터 · 전단지 · 웹배너 · 인스타 피드 · 블로그 사진, 개인 = 개인 탭 상품. 준비 중 · 잠금 표시는 상품 목록과 같게
  const rowGoods: RowGood[] = p.personal
    ? personalGoods.map(({ g, name, spec }) => ({
        id: g.id,
        name,
        short: PERSONAL_SHORT[g.id],
        spec,
        soon: isSoon(g),
        lock: isSoon(g) ? null : p.sizeLock(g.id),
      }))
    : STARTER_GOODS.filter((id) => id !== "cards" || p.cardsOpen).flatMap((id) => {
        const g = CHAT_GOODS.find((x) => x.id === id);
        return g
          ? [
              {
                id,
                name: ROW_NAMES[id] ?? g.name,
                short: ROW_SHORT[id],
                spec: g.spec,
                soon: isSoon(g),
                lock: isSoon(g) ? null : p.sizeLock(id),
              },
            ]
          : [];
      });
  const pickGoods = (id: string) => {
    // 카드뉴스 · 블로그 = 입력창에 적던 말을 들고 그 대화로
    const to =
      id === "cards" && p.cardsOpen ? "cards" : id === "blogphoto" && p.blogOpen ? "blog" : null;
    if (to) {
      passOn(to, draft.trim());
      return router.push(`/create/${to}`);
    }
    setGoodsTouched(true);
    setGoodsSwap(null);
    p.onSize(id);
  };
  const previewGood = rowGoods.find((g) => g.id === preview);

  // 예시에서 시작하기 (2026-12-02 대표 "그 방향으로 진행해" — 필모라 분석 문서에서 빌려 온 입구 하나, docs/agents/consult-2026-12-02-filmora.md):
  // 첫 화면에 완성 견본을 크게 → 누르면 그 디자인 · 상품 · 업종 · 홍보가 정해지고, 에이전트는 남은 것(알릴 내용 · 가게 이름)만 묻는다
  const sampleGoods = goodsTab(p.size) ?? "a2";
  const samplePool =
    p.personal || web
      ? []
      : GALLERY.filter(
          (c) =>
            c.goods === sampleGoods &&
            c.look &&
            c.industry &&
            situationById(c.situation) &&
            (!p.brief.industry || c.industry === p.brief.industry),
        ).filter((c, i, all) => all.findIndex((d) => d.situation === c.situation) === i);
  // 업종을 고르기 전이면 음식점 · 카페 · 헬스를 번갈아 (운영 확인: 음식점 견본만 줄지어 나왔음)
  const byIndustry = [...OPEN_INDUSTRIES].map((k) => samplePool.filter((c) => c.industry === k));
  const startSamples = p.brief.industry
    ? samplePool.slice(0, 8)
    : Array.from(
        { length: 8 },
        (_, i) => byIndustry[i % byIndustry.length][Math.floor(i / byIndustry.length)],
      ).filter((c): c is GalleryCard => Boolean(c));
  /** 먼저 제안을 받음: 그 홍보를 부탁한 것과 같은 길 (빠진 것만 묻고 확인 카드로) */
  function takeOffer(o: FirstOffer) {
    const x = situationById(o.situation);
    if (!x) return;
    closeOffer();
    p.onBrief({ industry: o.industry, situation: x.id });
    p.onPurpose(x.purpose);
    pickGoods("a2");
    setAuto({
      on: true,
      ok: true,
      answers: {},
      request: `${o.what} 포스터`,
      line: o.line,
      facts: o.menu ? { menuName: o.menu } : {},
    });
    skip("content");
    done();
  }
  function closeOffer() {
    hideOffer();
    setOfferCard(null);
  }
  function startFrom(card: GalleryCard) {
    const x = situationById(card.situation);
    if (!x || !card.look) return;
    pickExample(x);
    if (card.goods !== sampleGoods) pickGoods(card.goods);
    p.onBrief({ looks: [card.look] });
  }

  // 첫 화면 예시 문장 카드 (P-020 A, 대표 문서 3): 업종을 알면 그 업종 6개, 모르면 음식점 · 카페 · 헬스 번갈아. 휴대폰은 4개
  const startRows =
    p.personal || web ? [] : withChosen(startExamples(p.brief.industry, month), sit);
  const tileName = (id: string) =>
    INDUSTRY_TILES.find((i) => !i.later && (i.members as readonly string[]).includes(id))?.label ??
    "";
  const startCards = startRows.length > 0 && (
    <ul className="mt-10 grid gap-3 sm:grid-cols-2" aria-label="예시">
      {startRows.map(({ situation: x, text }, i) => {
        const on = p.brief.situation === x.id;
        return (
          <li key={x.id} className={i >= 4 ? "hidden sm:block" : ""}>
            <button
              type="button"
              onClick={() => pickExample(x)}
              aria-pressed={on}
              className={`press flex h-full w-full flex-col items-start gap-1 rounded-card border bg-white p-4 text-left transition-shadow duration-200 ease-out hover:shadow-float ${on ? "border-brand-500 ring-2 ring-brand-100" : "border-line-soft"}`}
            >
              <span className="text-sm text-muted">
                {p.brief.industry
                  ? x.label
                  : [tileName(x.industry), x.label].filter(Boolean).join(" · ")}
              </span>
              <span className="break-keep text-base text-ink">{text}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  // 확인 차례 칸들 (P-023: 예전 확인 차례와 "이렇게 만들게요" 카드가 같이 씀)
  const menusInputs = (
    <div className="space-y-2">
      {p.shop.menus.map((m, i) => (
        <div key={i} className="flex gap-2">
          <input
            className={`${INPUT} min-w-0 flex-1`}
            value={m.name}
            onChange={(e) => setMenu(i, { name: e.target.value })}
            placeholder={`예) ${menuEx.name}`}
            aria-label={`메뉴 ${i + 1} 이름`}
          />
          <input
            className={`${INPUT} !w-32 shrink-0 sm:!w-40`}
            value={m.price}
            onChange={(e) => setMenu(i, { price: e.target.value })}
            placeholder={menuEx.price}
            inputMode="numeric"
            aria-label={`메뉴 ${i + 1} 가격`}
          />
          {p.shop.menus.length > 1 && (
            <button
              type="button"
              onClick={() => p.onShop({ menus: p.shop.menus.filter((_, j) => j !== i) })}
              className="press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-btn text-ink hover:text-body"
              aria-label="이 줄 지우기"
            >
              <CloseMark size={26} />
            </button>
          )}
        </div>
      ))}
      {p.shop.menus.length < 8 && (
        <button
          type="button"
          onClick={() => p.onShop({ menus: [...p.shop.menus, { name: "", price: "" }] })}
          className="press h-11 rounded-btn px-1 text-sm font-semibold text-body hover:text-ink"
        >
          + 추가
        </button>
      )}
    </div>
  );
  const offerInputs = (
    <div className="grid gap-2 sm:grid-cols-2">
      <input
        className={INPUT}
        value={p.shop.benefit}
        maxLength={60}
        onChange={(e) => setOffer("benefit", e.target.value)}
        placeholder={ex.benefit ? `예) ${ex.benefit}` : "혜택"}
        aria-label="혜택"
      />
      <input
        className={INPUT}
        value={p.shop.period}
        maxLength={40}
        onChange={(e) => setOffer("period", e.target.value)}
        placeholder={`예) ${ex.period}`}
        aria-label="기간"
      />
    </div>
  );
  // 전화 · 주소 (P-029 C): 마이페이지 값이 미리 채워져 그림 아래 띠에 들어가므로 카드에 늘 보이게 — 지우면 그림에서 빠짐
  const contactInputs = (
    <div className="grid gap-2 sm:grid-cols-2">
      <input
        className={INPUT}
        value={p.shop.phone}
        maxLength={30}
        onChange={(e) => p.onShop({ phone: e.target.value })}
        placeholder="예) 02-123-4567"
        inputMode="tel"
        aria-label="전화"
      />
      <input
        className={INPUT}
        value={p.brief.address}
        maxLength={80}
        onChange={(e) => p.onBrief({ address: e.target.value })}
        placeholder="예) 강남구 테헤란로 12, 2층"
        aria-label="주소"
      />
    </div>
  );
  const moreBlock = (
    <div>
      <button
        type="button"
        onClick={() => setMore((v) => !v)}
        aria-expanded={more}
        className="press flex h-12 w-full items-center justify-between rounded-btn border border-line bg-white px-4 text-left text-sm font-semibold text-body hover:border-ink"
      >
        <span>추가 정보 삽입</span>
        <span
          className={`ml-3 text-lg leading-none text-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${more ? "rotate-45" : ""}`}
          aria-hidden
        >
          +
        </span>
      </button>
      {more && (
        <div className="mt-4 space-y-6">
          <Field title="크게 그릴 것">
            <input
              className={INPUT}
              value={p.brief.model}
              maxLength={MODEL_MAX}
              onChange={(e) => p.onBrief({ model: e.target.value })}
              placeholder={`예) ${ex.model}`}
              aria-label="크게 그릴 것"
            />
          </Field>
        </div>
      )}
    </div>
  );
  const toggleRow = (k: string) => setOpenRow((v) => (v === k ? null : k));
  /** 상황 칸: 알릴 내용과 묶인 날짜 · 인원이면 글의 같은 낱말도 (P-029 A 4 — 확인 카드에서 고쳐도) */
  const setExtra = (key: string, v: string) => {
    const x = form.extras.find((f) => f.key === key);
    const k = x ? boundOf(x) : null;
    if (k) editBound(k, p.brief.extra[key] ?? "", v);
    p.onBrief({ extra: { ...p.brief.extra, [key]: v } });
  };
  const cardRows: {
    key: string;
    label: string;
    value: string;
    onClick: () => void;
    open?: boolean;
    body?: ReactNode;
  }[] = [
    { key: "goods", label: "만들 것", value: goodName, onClick: () => setSheet("goods") },
    ...(web
      ? [
          {
            key: "place",
            label: "올릴 곳",
            value: answerOf({ id: "place" }),
            onClick: () => setEditing("place"),
          },
          {
            key: "item",
            label: "파는 상품",
            value: answerOf({ id: "item" }),
            onClick: () => setEditing("item"),
          },
          {
            key: "event",
            label: "이벤트",
            value:
              webEventById(p.brief.situation)?.label ?? (skipped.has("event") ? "기타 이벤트" : ""),
            onClick: () => setEditing("event"),
          },
        ]
      : p.personal
        ? []
        : [
            {
              key: "situation",
              label: "홍보",
              value: sit?.label ?? (skipped.has("situation") ? otherLabel : ""),
              onClick: () => setEditing("situation"),
            },
          ]),
    // 포스터에는 문장을 넣지 않는다 (P-026): 사장님이 문장으로 적어도 카드에는 들어갈 이름꼴로 (그림 쪽도 같은 toPosterLine)
    {
      key: "content",
      label: "포스터 문구",
      value: toPosterLine(p.brief.content),
      onClick: () => setEditing("content"),
    },
    ...form.extras
      .filter((x) => x.required || (p.brief.extra[x.key] ?? "").trim())
      .map((x) => ({
        key: `x:${x.key}`,
        label: x.label.replace(/\s*\(.*\)$/, ""),
        value: p.brief.extra[x.key] ?? "",
        onClick: () => (x.required ? setEditing(`extra:${x.key}`) : toggleRow(`x:${x.key}`)),
        open: openRow === `x:${x.key}`,
        body: x.lines ? (
          <textarea
            className="block w-full rounded-btn border border-line bg-white px-4 py-3 text-base outline-none placeholder:text-faint focus:border-2 focus:border-ink"
            rows={x.lines}
            maxLength={200}
            value={p.brief.extra[x.key] ?? ""}
            onChange={(e) => setExtra(x.key, e.target.value)}
            placeholder={x.placeholder}
            aria-label={x.label}
          />
        ) : (
          <input
            className={INPUT}
            maxLength={200}
            value={p.brief.extra[x.key] ?? ""}
            onChange={(e) => setExtra(x.key, e.target.value)}
            placeholder={x.placeholder}
            aria-label={x.label}
          />
        ),
      })),
    ...(form.menus
      ? [
          {
            key: "menus",
            label: web ? "상품·가격" : form.menus,
            value: p.shop.menus
              .filter((m) => m.name.trim() || m.price.trim())
              .map((m) =>
                [m.name.trim(), m.price.trim() ? priceText(m.price) : ""]
                  .filter(Boolean)
                  .join(" · "),
              )
              .join("\n"),
            onClick: () => toggleRow("menus"),
            open: openRow === "menus",
            body: menusInputs,
          },
        ]
      : []),
    ...(web
      ? (["benefit", "period", "cond"] as const).map((id) => ({
          key: id,
          label: WEB_LABEL[id],
          value: webValue(id),
          onClick: () => setEditing(id),
        }))
      : form.offer
        ? [
            {
              key: "offer",
              label: "혜택과 기간",
              value: [p.shop.benefit, p.shop.period].filter((v) => v.trim()).join(" · "),
              onClick: () => toggleRow("offer"),
              open: openRow === "offer",
              body: offerInputs,
            },
          ]
        : []),
    {
      key: "name",
      label: p.personal ? "이름·활동명" : "가게 이름",
      value: p.shop.name,
      onClick: () => setEditing("name"),
    },
    {
      key: "contact",
      label: "전화·주소",
      value: contactRow(contactOf(p.shop, p.brief)),
      onClick: () => toggleRow("contact"),
      open: openRow === "contact",
      body: contactInputs,
    },
    ...(full
      ? [
          {
            key: "wish",
            label: "디자인 요청",
            value: p.brief.wish,
            onClick: () => toggleRow("wish"),
            open: openRow === "wish",
            body: (
              <textarea
                className="block w-full rounded-btn border border-line bg-white px-4 py-3 text-base outline-none placeholder:text-faint focus:border-2 focus:border-ink"
                rows={2}
                maxLength={WISH_MAX}
                value={p.brief.wish}
                onChange={(e) => p.onBrief({ wish: e.target.value })}
                placeholder="예) 검은 배경에 금색 글씨, 고급스럽게"
                aria-label="디자인 요청"
              />
            ),
          },
        ]
      : []),
    ...(full
      ? [
          {
            key: "design",
            label: "디자인",
            value: pickedLooks.length
              ? pickedLooks.map((l) => LOOK_INFO[l].name).join(" · ")
              : "추천 디자인",
            onClick: openDesign,
          },
        ]
      : []),
    ...(full && tastes.length
      ? [
          {
            key: "taste",
            label: "디자인 취향",
            value: tastes.map((t) => t.label).join(" · "),
            onClick: () => toggleRow("taste"),
            open: openRow === "taste",
            body: <TasteList taste={taste} onTaste={p.onTaste} />,
          },
        ]
      : []),
  ];
  const makeCard = (
    <div className="mt-6 space-y-6">
      <ul
        className="divide-y divide-line-soft rounded-card border border-line-soft bg-white"
        aria-label="만들 내용"
      >
        {cardRows.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              onClick={r.onClick}
              aria-expanded={r.body ? Boolean(r.open) : undefined}
              className="press flex w-full items-start justify-between gap-3 rounded-card px-4 py-3 text-left hover:bg-subtle"
            >
              <span className="min-w-0">
                <span className="block text-sm text-muted">{r.label}</span>
                <span
                  className={`block whitespace-pre-line break-keep text-base ${r.value ? "text-ink" : "text-muted"}`}
                >
                  {r.value || "+ 추가"}
                </span>
              </span>
              <Icon name="edit" className="mt-1 h-4 w-4 shrink-0 text-muted" />
            </button>
            {r.open && r.body && <div className="px-4 pb-4">{r.body}</div>}
          </li>
        ))}
      </ul>
      {moreBlock}
    </div>
  );

  // 입력창 (Genspark 짜임: 입력창 하나 안에 사진 + · 설정 칩 · 보내기). 첫 화면은 가운데 큰 상자(P-020 A), 그 뒤 차례는 화면 바닥에 붙음
  const composer = (
    <>
      {full && !start && (
        <button
          type="button"
          onClick={openDesign}
          className="press mb-2 inline-flex h-10 items-center gap-2 rounded-btn px-2 text-sm font-semibold text-body hover:bg-subtle hover:text-ink xl:hidden"
        >
          <Icon name="layout" className="h-4 w-4" />
          <span className="tabular-nums">{`디자인 예시 보기 · ${choices.length}`}</span>
        </button>
      )}
      {p.missing.length > 0 && (
        <p className="mb-2 text-sm text-danger" role="alert">
          {withJosa(
            p.missing.map((m) => (m === "가게 이름" && p.personal ? "이름·활동명" : m)).join(" · "),
            "을/를",
          )}{" "}
          채워 주세요
        </p>
      )}
      {banned.length > 0 && (
        <p className="mb-2 text-sm text-danger" role="alert">
          {medicalAdNote(banned)}
        </p>
      )}
      {leftOut.length > 0 && <p className="mb-2 text-sm text-muted">{medicalAdLeftOut(leftOut)}</p>}
      <div
        className={`border bg-white ${start ? "rounded-panel shadow-float" : "rounded-card"} ${nudgeOn && cur.id === "content" ? "border-danger" : "border-line focus-within:border-ink focus-within:ring-1 focus-within:ring-ink"}`}
      >
        {p.photos.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-3 pt-3" aria-label="넣은 사진">
            {p.photos.map((src, i) => (
              <li key={src.slice(-40) + i} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 사진 미리보기 */}
                <img
                  src={src}
                  alt={`넣은 사진 ${i + 1}`}
                  className="h-12 w-12 rounded-btn object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  aria-label="이 사진 빼기"
                  className="absolute -right-2.5 -top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-ink"
                >
                  <CloseMark size={24} className="ring-2 ring-white rounded-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* 바꿀 낱말 (메뉴 · 가격 · 날짜): 아직 남은 것만, 누르면 그 부분만 골라짐 (빈칸 채우기, 안내 문장 없음) */}
        {leftWords.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3" role="group" aria-label="변경할 부분">
            {leftWords.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => areaRef.current && selectIn(areaRef.current, w)}
                className={`press inline-flex h-9 items-center rounded-full border border-dashed bg-white px-3 text-sm font-semibold text-ink hover:border-ink ${nudgeOn ? "border-danger" : "border-line"}`}
              >
                {w}
              </button>
            ))}
          </div>
        )}
        {/* 글 칸 + 보내기 (보내기는 글 칸이 있는 차례에만 — 칩 줄을 넓게 써서 휴대폰에서 상품 · 디자인 이름이 잘리지 않게) */}
        {isText && (
          <div className="flex items-end gap-2 pr-2">
            <textarea
              ref={areaRef}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setNudgeOn(false);
              }}
              onKeyDown={onKey}
              rows={
                start
                  ? 3
                  : !autoAsk && (cur.id === "content" || ("extra" in cur && cur.extra.lines))
                    ? 2
                    : 1
              }
              maxLength={
                together
                  ? 400
                  : cur.id === "name"
                    ? 40
                    : cur.id === "price"
                      ? 12
                      : "extra" in cur
                        ? 200
                        : webText
                          ? WEB_MAX[cur.id as keyof typeof WEB_MAX]
                          : 800
              }
              inputMode={cur.id === "price" && !autoAsk && !together ? "numeric" : undefined}
              placeholder={
                chipText && !together && cur.id !== "situation" ? "직접 입력" : placeholder
              }
              aria-label={
                chipText
                  ? "메시지"
                  : together
                    ? together.ask
                    : autoAsk
                      ? autoAsk.ask
                      : "extra" in cur
                        ? cur.extra.label
                        : cur.id === "price"
                          ? "원래 가격"
                          : cur.id === "name"
                            ? p.personal
                              ? "이름·활동명"
                              : "가게 이름"
                            : webText
                              ? WEB_LABEL[cur.id as keyof typeof WEB_LABEL]
                              : "홍보 내용"
              }
              aria-invalid={nudgeOn && cur.id === "content"}
              // 포커스는 입력창 테두리(ink)가 보여 준다 — 전역 :focus-visible 주황 외곽선이 겹치지 않게
              style={{ outline: "none" }}
              className={`block max-h-40 min-w-0 flex-1 resize-none bg-transparent text-base leading-relaxed text-ink outline-none [field-sizing:content] placeholder:text-faint ${start ? "min-h-24 py-4 pl-5" : "py-3 pl-4"}`}
            />
            {/* 만들기 차례는 주황 "만들기"가 주 버튼이라 보내기는 검정 (주황은 한 화면에 하나, DESIGN.md) */}
            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              aria-label="보내기"
              className={`press mb-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white disabled:cursor-not-allowed disabled:bg-line ${confirm ? "bg-ink hover:bg-body" : "bg-brand-700 hover:bg-brand-800 active:bg-brand-900"}`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
        )}
        <div className="flex items-center gap-2 p-2">
          <button
            type="button"
            onClick={() => setSheet("plus")}
            aria-label="사진 추가"
            className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink hover:border-ink"
          >
            <Icon name="plus" className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 flex-1 gap-2">
            <ChipButton onClick={() => setSheet("goods")} label={`상품 ${goodName}`} on>
              {goodName}
            </ChipButton>
            <ChipButton
              onClick={openDesign}
              label={designLabel}
              on={full && pickedLooks.length > 0}
            >
              {designLabel}
            </ChipButton>
          </div>
        </div>
        {/* 확인 차례: 누르기 전에 무엇이 한 번 줄어드는지 (카피 기준집 4장 "비용 드는 버튼은 누르기 전 대상·수량·추가 비용") */}
        {/* 글 읽는 중 · 오타 확인 · "이렇게 넣을까요?" · 빈칸 묻는 동안에는 만들기를 숨김 (주황 버튼은 한 차례에 하나) */}
        {confirm && !overlay && (
          <div className="flex items-center justify-between gap-3 border-t border-line-soft px-3 py-3">
            <p className="min-w-0 truncate text-sm text-muted">
              {[goodName, p.useLabel].filter(Boolean).join(" · ")}
            </p>
            <button
              type="button"
              onClick={make}
              disabled={p.locked && !p.busy}
              aria-busy={p.busy}
              aria-label={p.busy ? "진행 상황 확인" : undefined}
              className="press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-btn bg-brand-700 px-8 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:cursor-not-allowed disabled:bg-brand-300"
            >
              {p.busy && (
                <span
                  className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden
                />
              )}
              {p.busy ? "제작 중" : "만들기"}
            </button>
          </div>
        )}
      </div>
    </>
  );

  const known = turns.filter(
    (t) => t.id !== cur.id && turnFilled(t, state) && knownTurn(t) && answerOf(t),
  );
  const jointView = joint && (
    <li key="joint" className="space-y-3">
      <p className="text-sm text-muted">{joint.ask}</p>
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-line break-keep rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-base text-ink">
          {joint.owner}
        </p>
      </div>
      {joint.reply && (
        <p className="max-w-[85%] whitespace-pre-line break-keep text-base leading-relaxed text-ink">
          {joint.reply}
        </p>
      )}
    </li>
  );

  return (
    <div className="flex min-h-[calc(100dvh-4rem-var(--tabbar,0px))] flex-col md:min-h-screen">
      {start ? (
        // 만들기 첫 화면 (P-020 A, 대표 문서 1·2·3 — 젠스파크 홈 짜임): 가운데 질문 + 큰 입력창 + 상품 아이콘 한 줄 + 예시 문장 카드. 디자인 고르기는 입력한 뒤(오른쪽 패널 · 칩)
        <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-16 pt-6 xl:pt-10">
          {p.head}
          <section ref={curRef} key="start" className="pt-4 sm:pt-10" aria-live="polite">
            {toggle}
            {offer && !p.personal && !web && (
              <div className="mb-8 rounded-card border border-line-soft bg-white p-4" role="status">
                <p className="break-keep text-base font-semibold text-ink">{offer.ask}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => takeOffer(offer)}
                    className="press h-11 flex-1 rounded-btn bg-ink px-4 text-base font-semibold text-white sm:flex-none"
                  >
                    포스터 만들기
                  </button>
                  <button
                    type="button"
                    onClick={closeOffer}
                    className="press h-11 rounded-btn px-4 text-base font-semibold text-body hover:text-ink"
                  >
                    아니요
                  </button>
                </div>
              </div>
            )}
            <h2 className="text-center font-display text-2xl font-bold leading-snug text-ink xl:text-3xl">
              {askOf(cur, state)}
              <TitleBar />
            </h2>
            <div className="mt-6 sm:mt-8">{composer}</div>
            <div className="mt-8">
              <GoodsRow
                goods={rowGoods}
                chosen={p.size}
                industry={p.brief.industry}
                personal={p.personal}
                onPick={pickGoods}
                onPreview={(id) => {
                  setPreview(id);
                  setSheet("preview");
                }}
              />
            </div>
            {startSamples.length > 0 && (
              <section className="mt-10" aria-label="예시에서 시작하기">
                <h3 className="mb-3 text-sm font-semibold text-muted">예시에서 시작하기</h3>
                <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-3 [scrollbar-width:none]">
                  {startSamples.map((c) => {
                    const on = p.brief.situation === c.situation && p.brief.looks.includes(c.look!);
                    return (
                      <li key={c.src} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[23%]">
                        {/* 첫 화면 쇼케이스와 같은 칸: 결과물 무대 위 포스터 + 왼쪽 위 업종 꼬리표, 아래 홍보 이름 */}
                        <button
                          type="button"
                          onClick={() => startFrom(c)}
                          aria-pressed={on}
                          className="press block w-full text-left"
                        >
                          <span
                            className={`relative block rounded-panel bg-subtle px-[11%] pb-4 pt-9 ${on ? "ring-2 ring-brand-500" : ""}`}
                          >
                            {c.industry && (
                              <span className="absolute left-2.5 top-2.5 rounded-btn bg-white px-2 py-0.5 text-xs font-semibold text-ink">
                                {tileName(c.industry).split("·")[0]}
                              </span>
                            )}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={c.src}
                              alt=""
                              loading="lazy"
                              className="h-auto w-full rounded-print bg-white shadow-object"
                            />
                          </span>
                          <span className="mt-2 block truncate text-sm font-semibold text-ink">
                            {situationById(c.situation)?.label ?? tileName(c.industry ?? "")}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {startCards}
            {(optional || (p.understand && !p.personal && !web)) && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {optional && (
                  <Chip
                    on={false}
                    onClick={() => {
                      skip("content");
                      done();
                    }}
                  >
                    해당 없음
                  </Chip>
                )}
                {/* "알아서 정해 주세요" (P-023): 넣을 글 틀은 PROMO 가 표에서 고르고, 사실만 묻는다 */}
                {p.understand && !p.personal && !web && (
                  <Chip on={false} onClick={startAuto}>
                    자동 생성하기
                  </Chip>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-[720px] flex-1 px-5 pb-10 pt-6 xl:pt-10">
            {p.head}
            {toggle}
            {/* 지나온 차례: PROMO 질문(작게) + 사장님 답(오른쪽 말풍선). 말풍선을 누르면 그 차례로 돌아가 고친다 */}
            {history.length > 0 && (
              <ol className="space-y-5" aria-label="적은 내용">
                {history.map((t) => {
                  const a = answerOf(t);
                  const asked = joint?.at === t.id ? jointView : null;
                  if (!a || knownTurn(t)) return asked;
                  return (
                    <Fragment key={t.id}>
                      {asked}
                      <li>
                        {t.id !== "content" && (
                          <p className="text-sm text-muted">{askOf(t, state)}</p>
                        )}
                        {talkView(t.id, true)}
                        <div className="mt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setEditing(t.id)}
                            aria-label={`${a} 바꾸기`}
                            className="press flex max-w-[85%] items-start gap-2 rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-left hover:border-brand-500"
                          >
                            <span className="min-w-0 whitespace-pre-line break-keep text-base text-ink">
                              {a}
                            </span>
                            <Icon name="edit" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                          </button>
                        </div>
                        {talkView(t.id, false)}
                      </li>
                    </Fragment>
                  );
                })}
                {joint && !history.some((t) => t.id === joint.at) && jointView}
                {/* PROMO 가 아는 정보로 채운 것: 누르면 고침 (확인 차례에는 카드에 다 있어 뺌) */}
                {!reading && !confirm && known.length > 0 && (
                  <li className="flex flex-wrap gap-2" aria-label="아는 정보">
                    {known.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setEditing(t.id)}
                        aria-label={`${answerOf(t)} 바꾸기`}
                        className="press inline-flex max-w-full items-center gap-2 rounded-btn border border-line-soft bg-white px-3 py-2 text-left text-sm hover:border-ink"
                      >
                        <span className="shrink-0 text-muted">
                          {"extra" in t
                            ? t.extra.label.replace(/\s*\(.*\)$/, "")
                            : KNOWN_LABEL[t.id]}
                        </span>
                        <span className="min-w-0 break-keep font-semibold text-ink">
                          {answerOf(t)}
                        </span>
                        <Icon name="edit" className="h-4 w-4 shrink-0 text-muted" />
                      </button>
                    ))}
                  </li>
                )}
                {/* 홍보에 맞춰 바꾼 상품 — 말없이 바꾸지 않고 바뀐 모양 + 되돌리기 (P-029 A 5) */}
                {!reading && goodsSwap && p.size === goodsSwap.to && (
                  <li className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-muted">
                      <span className="line-through">{goodLabel(goodsSwap.from, p.personal)}</span>{" "}
                      →{" "}
                      <span className="font-semibold text-ink">
                        {goodLabel(goodsSwap.to, p.personal)}
                      </span>
                    </p>
                    <Chip on={false} onClick={() => pickGoods(goodsSwap.from)}>
                      {`${goodLabel(goodsSwap.from, p.personal)}로 두기`}
                    </Chip>
                  </li>
                )}
              </ol>
            )}

            {/* 지금 차례: 큰 질문 하나 + 고를 것 */}
            {reading ? (
              <div className="pt-10">
                {pending && (
                  <div className="mb-5 flex justify-end">
                    <p className="max-w-[85%] whitespace-pre-line break-keep rounded-card border border-line-soft bg-subtle px-4 py-3 text-base text-ink">
                      {pending}
                    </p>
                  </div>
                )}
                <p className="flex items-center gap-2 text-sm text-muted" role="status">
                  <span
                    className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-100 border-t-brand-500"
                    aria-hidden
                  />
                  {joint || talk.length
                    ? "확인하고 있어요"
                    : "가게 정보와 요청 내용을 확인하고 있어요"}
                </p>
              </div>
            ) : fixes.length > 0 ? (
              // 오타 확인 (P-023): 말없이 고치지 않고 묻는다
              <section className="pt-10" aria-live="polite">
                <h2 className="font-display text-xl font-bold leading-snug text-ink xl:text-2xl">{`혹시 '${fixes[0].to}'인가요?`}</h2>
                {/* 어느 낱말인지 (설명 문장 없이 바뀌는 모양만) */}
                <p className="mt-2 text-base text-muted">
                  <span className="line-through">{fixes[0].from}</span> →{" "}
                  <span className="font-semibold text-ink">{fixes[0].to}</span>
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Chip on={false} onClick={() => resolveFix(true)}>
                    맞아요
                  </Chip>
                  <Chip on={false} onClick={() => resolveFix(false)}>
                    그대로
                  </Chip>
                </div>
              </section>
            ) : autoPropose && plan ? (
              // "이렇게 넣을까요?" (P-023 알아서 정해 주세요): 표의 틀 — 빈칸은 손님에게 물을 사실
              <section
                ref={curRef}
                key="auto-propose"
                className="scroll-mt-20 pt-10"
                aria-live="polite"
              >
                <h2 className="font-display text-xl font-bold leading-snug text-ink xl:text-2xl">
                  이 문구로 제작을 원하시나요?
                </h2>
                {/* 줄마다: 큰 글(표의 틀) · 메뉴(메뉴 칸이 있는 홍보) · 혜택(있으면). 빈칸 = 물어볼 사실 */}
                <dl className="mt-6 divide-y divide-line-soft rounded-card border border-line-soft bg-white">
                  <div className="px-4 py-3">
                    <dt className="text-sm text-muted">큰 글</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-2 text-lg font-bold text-ink">
                      {(() => {
                        let n = 0;
                        return plan.parts.map((part, i) => {
                          if (typeof part === "string") return <span key={i}>{part.trim()}</span>;
                          const a = plan.asks[n++];
                          const v = a && autoAnswers[a.id];
                          return v ? (
                            <span key={i}>{normalizeAnswer(a.kind, a.placeholder, v)}</span>
                          ) : (
                            <Blank key={i}>{part.blank}</Blank>
                          );
                        });
                      })()}
                    </dd>
                  </div>
                  {plan.menuPrice && (
                    <div className="px-4 py-3">
                      <dt className="text-sm text-muted">
                        {formFor(sit, p.brief.industry).menus ?? "메뉴"}
                      </dt>
                      <dd className="mt-1 flex flex-wrap items-center gap-2">
                        <Blank>
                          {plan.parts.find(
                            (x): x is { blank: string; ask: string } => typeof x !== "string",
                          )?.blank ?? "메뉴 이름"}
                        </Blank>
                        <Blank>가격</Blank>
                      </dd>
                    </div>
                  )}
                  {plan.asks.some((a) => a.kind === "benefit") && (
                    <div className="px-4 py-3">
                      <dt className="text-sm text-muted">혜택</dt>
                      <dd className="mt-1 flex flex-wrap items-center gap-2">
                        <Blank>있으면</Blank>
                      </dd>
                    </div>
                  )}
                </dl>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Chip
                    on={false}
                    onClick={() =>
                      plan.asks.every((a) => a.optional || a.id in autoAnswers)
                        ? finishAuto(autoAnswers)
                        : setAuto({ ...auto, ok: true })
                    }
                  >
                    좋아요
                  </Chip>
                  <Chip
                    on={false}
                    onClick={() => {
                      // 손님 글을 지우거나 예시로 바꾸지 않고 그대로 둔다 (P-029 A 3) — 고쳐 보낸 글은 부탁 글로 보지 않음
                      setSeed(auto.request ?? null);
                      setOwnWords(true);
                      stopAuto();
                      setEditing("content");
                    }}
                  >
                    직접 쓸게요
                  </Chip>
                </div>
              </section>
            ) : together ? (
              // 빠진 것은 질문 하나로 — 답은 바닥 입력창으로
              <section
                ref={curRef}
                key="together"
                className="scroll-mt-20 pt-10"
                aria-live="polite"
              >
                {talkFor(cur.id).length > 0 && <div className="mb-8">{talkView(cur.id, true)}</div>}
                <h2 className="break-keep font-display text-xl font-bold leading-snug text-ink xl:text-2xl">
                  {together.ask}
                </h2>
              </section>
            ) : autoAsk ? (
              // 빈칸 사실 묻기 — 답은 바닥 입력창으로
              <section
                ref={curRef}
                key={`auto-${autoAsk.id}`}
                className="scroll-mt-20 pt-10"
                aria-live="polite"
              >
                <h2 className="font-display text-xl font-bold leading-snug text-ink xl:text-2xl">
                  {autoAsk.ask}
                </h2>
                {autoAsk.optional && (
                  <div className="mt-6">
                    <Chip on={false} onClick={() => answerAuto(autoAsk.id, "")}>
                      해당 없음
                    </Chip>
                  </div>
                )}
              </section>
            ) : (
              <section
                ref={curRef}
                key={cur.id}
                className={`scroll-mt-20 ${history.length ? "pt-10" : ""}`}
                aria-live="polite"
              >
                {talkFor(cur.id).length > 0 && <div className="mb-8">{talkView(cur.id, true)}</div>}
                <h2 className="font-display text-xl font-bold leading-snug text-ink xl:text-2xl">
                  {p.understand && confirm ? "이렇게 만들게요" : askOf(cur, state)}
                </h2>

                {cur.id === "content" && rows.length > 0 && (
                  <div className="mt-6">
                    <p className="text-sm text-muted">예시</p>
                    <ul className="mt-2 space-y-2">
                      {rows.map(({ situation: x, text }) => (
                        <li key={x.id}>
                          <button
                            type="button"
                            onClick={() => pickExample(x)}
                            aria-pressed={p.brief.situation === x.id}
                            className={`press flex min-h-12 w-full items-center justify-between gap-3 rounded-btn border bg-white px-4 py-3 text-left hover:border-ink ${p.brief.situation === x.id ? "border-brand-500 ring-2 ring-brand-100" : "border-line"}`}
                          >
                            <span className="min-w-0 break-keep text-base text-ink">{text}</span>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="shrink-0 text-muted"
                              aria-hidden
                            >
                              <path d="m8 5 5 5-5 5" />
                            </svg>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {cur.id === "content" && optional && (
                  <div className="mt-6">
                    <Chip
                      on={false}
                      onClick={() => {
                        skip("content");
                        done();
                      }}
                    >
                      해당 없음
                    </Chip>
                  </div>
                )}

                {cur.id === "industry" && (
                  <div className="mt-6">
                    <div className="flex flex-wrap gap-2" role="group" aria-label="업종">
                      {openTiles.map((i) => {
                        const on = (i.members as readonly string[]).includes(p.brief.industry);
                        return (
                          <button
                            key={i.key}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                              p.onBrief({
                                industry: i.id,
                                ...(sit?.industry === i.id ? {} : { situation: "" }),
                              });
                              done();
                              // 업종을 모르고 읽은 부탁 글은 업종을 알고 다시 읽는다 (글에 있는 홍보 · 알릴 내용을 또 묻지 않게)
                              if (p.understand && auto.request && !p.brief.industry)
                                void readText(auto.request, i.id);
                            }}
                            className={`press inline-flex h-12 items-center gap-2 rounded-full border pl-1.5 pr-4 text-base font-semibold ${on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-ink hover:border-ink"}`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- 업종 사진 (public 고정 파일) */}
                            <img
                              src={`/create/kinds/${i.img}.webp`}
                              alt=""
                              className="h-9 w-9 shrink-0 rounded-full object-cover"
                            />
                            {i.label}
                          </button>
                        );
                      })}
                    </div>
                    {soonTiles.length > 0 && (
                      <p className="mt-5 break-keep text-sm text-muted">
                        <span className="mr-1.5 font-semibold text-body">
                          {INDUSTRY_SOON_LABEL}
                        </span>
                        {soonTiles.map((i) => i.label).join(", ")}
                      </p>
                    )}
                  </div>
                )}

                {/* 홍보 칩은 글 AI 를 못 쓸 때만 (2026-12-08 대표 "버튼 대신 문답") */}
                {cur.id === "situation" && !p.understand && (
                  <SituationPick
                    industry={p.brief.industry}
                    month={month}
                    chosen={p.brief.situation}
                    guess={guessSituation(
                      p.brief.industry,
                      p.brief.content || (auto.request ?? ""),
                    )}
                    onPick={(x) => {
                      pickSituation(x);
                      done();
                    }}
                    onNone={() => pickNone()}
                  />
                )}

                {cur.id === "photo" && (
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => photoRef.current?.click()}
                      className="press inline-flex h-12 items-center gap-2 rounded-btn border border-line bg-white px-5 text-base font-semibold text-ink hover:bg-subtle"
                    >
                      <Icon name="image" className="h-5 w-5" />
                      사진 추가
                    </button>
                    {/* 웹배너 상품 사진은 선택 (없으면 이벤트 혜택 물건, 포스터 디자인팀 메모 5) */}
                    {web && (
                      <Chip
                        on={false}
                        onClick={() => {
                          skip("photo");
                          done();
                        }}
                      >
                        해당 없음
                      </Chip>
                    )}
                  </div>
                )}

                {cur.id === "place" && (
                  <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="올릴 곳">
                    {WEB_PLACES.map((x) => (
                      <Chip
                        key={x.id}
                        on={place === x.id}
                        onClick={() => {
                          setExtra(WEB_KEYS.place, x.id);
                          done();
                        }}
                      >
                        {x.name}
                      </Chip>
                    ))}
                  </div>
                )}

                {cur.id === "event" && (
                  <div className="mt-6">
                    <ul className="grid grid-cols-2 gap-2" role="group" aria-label="이벤트">
                      {WEB_EVENTS.map((x) => {
                        const on = p.brief.situation === x.id;
                        return (
                          <li key={x.id}>
                            <button
                              type="button"
                              aria-pressed={on}
                              onClick={() => {
                                p.onBrief({ situation: x.id });
                                done();
                              }}
                              className={`press flex min-h-12 w-full items-center rounded-btn bg-white px-4 py-2.5 text-left text-base font-semibold text-ink ${on ? "border-2 border-brand-500 px-[15px] py-[9px]" : "border border-line hover:border-ink"}`}
                            >
                              {x.label}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-3">
                      <Chip
                        on={false}
                        onClick={() => {
                          skip("event");
                          done();
                        }}
                      >
                        그 밖의 이벤트
                      </Chip>
                    </div>
                  </div>
                )}

                {/* 웹배너 파는 상품 짐작 확인 (P-029 A 후속): 맞으면 그대로, 아니면 입력창에 */}
                {cur.id === "item" && !itemOk && (
                  <div className="mt-6">
                    <Chip
                      on={false}
                      onClick={() => {
                        setItemCheck(null);
                        done();
                      }}
                    >
                      맞아요
                    </Chip>
                  </div>
                )}
                {/* 원래 가격 (P-029 A 2): 모르면 넘김 */}
                {cur.id === "price" && (
                  <div className="mt-6">
                    <Chip
                      on={false}
                      onClick={() => {
                        skip("price");
                        done();
                      }}
                    >
                      해당 없음
                    </Chip>
                  </div>
                )}

                {/* 혜택 · 기간 · 조건은 없을 수 있다 (신상품 · 브랜드데이) */}
                {(cur.id === "benefit" || cur.id === "period" || cur.id === "cond") && (
                  <div className="mt-6">
                    <Chip
                      on={false}
                      onClick={() => {
                        skip(cur.id);
                        done();
                      }}
                    >
                      해당 없음
                    </Chip>
                  </div>
                )}

                {confirm && !p.understand && (
                  <div className="mt-6 space-y-6">
                    {form.menus && <Field title={form.menus}>{menusInputs}</Field>}
                    {/* 혜택·기간은 접지 않는다 (2026-11-25 P-002 측정: 할인 칸이 "더 넣기" 안에 숨어 있었음) */}
                    {form.offer && <Field title="혜택과 기간">{offerInputs}</Field>}
                    <Field title="전화·주소">{contactInputs}</Field>
                    {moreBlock}
                  </div>
                )}
                {/* 진짜 문답 (P-023 2단계): 확인 차례 = "이렇게 만들게요" 카드 — 만들 내용을 줄마다, 누르면 그 질문으로 돌아가거나 그 자리에서 고침 */}
                {confirm && p.understand && makeCard}
              </section>
            )}
          </div>

          {/* 휴대폰 아래 탭(StudioShell --tabbar) 바로 위에 붙음 (P-020 C) */}
          <div className="sticky bottom-[var(--tabbar,0px)] z-20 border-t border-line-soft bg-white px-5 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-var(--tabbar,0px)))] pt-3">
            <div className="mx-auto max-w-[680px]">{composer}</div>
          </div>
        </>
      )}

      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          addPhotos(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={logoRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          p.onLogos?.(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={docRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          p.onDocs(e.target.files);
          e.target.value = "";
        }}
      />

      {sheet === "design" && (
        <Sheet
          title="디자인"
          aside={
            full ? (
              <span className="text-sm tabular-nums text-muted">{`${pickedLooks.length}/${p.maxLooks}`}</span>
            ) : null
          }
          onClose={() => setSheet(null)}
        >
          {/* P-028 E: 갈래 탭 + 큰 카드 갤러리 (PC 오른쪽 판과 같은 부품). 예전 엔진 상품(전단지)은 아래 세부 설정 */}
          <DesignGallery
            brief={p.brief}
            size={p.size}
            personal={p.personal}
            maxLooks={p.maxLooks}
            locked={(g) => Boolean(p.sizeLock(g))}
            onBrief={p.onBrief}
            onGoods={pickGoods}
            onSuggest={takeSuggestion}
            photo={p.photos.length > 0}
          />
          {!full && (
            <div className="mt-10">
              <p className="mb-3 text-sm font-semibold text-ink">세부 설정</p>
              {p.options}
            </div>
          )}
        </Sheet>
      )}

      {sheet === "goods" && (
        <Sheet title="어떤 홍보물로 제작을 원하시나요?" onClose={() => setSheet(null)}>
          <ul className="space-y-2" role="group" aria-label="만들 것">
            {goodsList.map(({ g, name, spec }) => {
              const on = p.size === g.id || (g.id === "sns" && p.size === "sns45");
              const lock = p.sizeLock(g.id);
              const thumb = goodThumb(g, p.brief.industry, p.personal);
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    disabled={Boolean(lock)}
                    aria-pressed={on}
                    aria-label={lock ? `${name} ${lock}` : name}
                    onClick={() => {
                      setGoodsTouched(true);
                      p.onSize(g.id);
                      if (g.id !== "sns") setSheet(null);
                    }}
                    className={`press flex w-full items-center gap-4 rounded-card border bg-white p-3 text-left disabled:cursor-not-allowed ${on ? "border-brand-500 ring-2 ring-brand-100" : "border-line-soft enabled:hover:border-ink"} ${lock ? "opacity-50" : ""}`}
                  >
                    <span className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-print bg-subtle">
                      {/* eslint-disable-next-line @next/next/no-img-element -- 상품 견본 (우리 결과물) */}
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          className={`block w-9 rounded-print border border-line bg-white ${g.aspect}`}
                          aria-hidden
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-ink">{name}</span>
                      <span className="block break-keep text-sm tabular-nums text-muted">
                        {lock ?? spec}
                      </span>
                    </span>
                    {on && <Check />}
                  </button>
                  {/* 인스타 피드는 비율까지 (1:1 · 4:5) */}
                  {g.id === "sns" && on && (
                    <div
                      className="mt-2 flex gap-2 pl-[4.5rem]"
                      role="radiogroup"
                      aria-label="인스타 피드 비율"
                    >
                      {(
                        [
                          ["sns", "정사각 1:1"],
                          ["sns45", "세로 4:5"],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={p.size === id}
                          onClick={() => {
                            p.onSize(id);
                            setSheet(null);
                          }}
                          className={`press h-10 rounded-btn border px-4 text-sm font-semibold ${p.size === id ? "border-brand-500 bg-brand-50 text-ink" : "border-line text-body hover:border-ink"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {soonGoods.length > 0 && (
            <p className="mt-5 text-sm text-muted">
              <span className="mr-1.5 font-semibold text-body">{GOODS_SOON_LABEL}</span>
              {soonGoods.map((x) => x.name).join(", ")}
            </p>
          )}
        </Sheet>
      )}

      {sheet === "preview" && previewGood && (
        <Sheet title={previewGood.name} compact onClose={() => setSheet(null)}>
          <GoodsPreview
            id={previewGood.id}
            name={previewGood.name}
            spec={previewGood.spec}
            industry={p.brief.industry}
            bare
          />
        </Sheet>
      )}

      {sheet === "plus" && (
        <Sheet title="사진" onClose={() => setSheet(null)}>
          <div className="space-y-6">
            <Field title={person ? "소개할 분 사진" : `${goodName}에 넣을 사진`}>
              <Thumbs
                items={p.photos}
                max={3}
                label="넣을 사진"
                onAdd={() => photoRef.current?.click()}
                onRemove={removePhoto}
              />
              {Boolean(p.shopFiles?.photos.length) && (
                <ShopFiles
                  title="이 가게 사진"
                  items={p.shopFiles?.photos ?? []}
                  full={p.photos.length >= 3}
                  onTake={(src) => void takeShopFile(src, "photo")}
                />
              )}
              {/* 사진 다듬기 (2026-11-20 P-030). 사람 소개면 사진 속 인물을 다시 그리지 않게 */}
              <PhotoTools
                photos={p.photos}
                account={p.account ?? null}
                onLogin={p.onLogin}
                noRedraw={person}
                onReplace={(i, src) => {
                  URL.revokeObjectURL(p.photos[i]);
                  p.onPhotos(p.photos.map((x, j) => (j === i ? src : x)));
                }}
              />
            </Field>
            <Field title="메뉴판·가격표·전단">
              <Thumbs
                items={p.docs}
                max={3}
                label="메뉴판·가격표·전단"
                onAdd={() => docRef.current?.click()}
                onRemove={p.onRemoveDoc}
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={p.onFill}
                  disabled={p.filling || p.photos.length + p.docs.length === 0}
                  className="press inline-flex h-11 items-center gap-2 rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {p.filling && (
                    <span
                      className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-ink"
                      aria-hidden
                    />
                  )}
                  사진으로 내용 채우기
                </button>
                {p.fillMsg && (
                  <p className="text-sm text-danger" role="alert">
                    {p.fillMsg}
                  </p>
                )}
              </div>
            </Field>
            {!web && (
              <Field title="참고 디자인">
                <RefDesign
                  account={p.account ?? null}
                  onLogin={p.onLogin}
                  wish={p.brief.wish}
                  onWish={(wish) => p.onBrief({ wish: wish.slice(0, WISH_MAX) })}
                />
              </Field>
            )}
            {p.onLogos && (
              <Field title="아래 로고 줄">
                <Thumbs
                  items={p.logos ?? []}
                  max={4}
                  label="로고"
                  contain
                  onAdd={() => logoRef.current?.click()}
                  onRemove={(i) => p.onRemoveLogo?.(i)}
                />
                {Boolean(p.shopFiles?.logos.length) && (
                  <ShopFiles
                    title="이 가게 로고"
                    items={p.shopFiles?.logos ?? []}
                    contain
                    full={(p.logos ?? []).length >= 4}
                    onTake={(src) => void takeShopFile(src, "logo")}
                  />
                )}
              </Field>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}

function withChosen(
  rows: { situation: Situation; text: string }[],
  sit: Situation | undefined,
): { situation: Situation; text: string }[] {
  const text = sit ? fillOf(sit.id).text : "";
  if (!sit || !text || rows.some((r) => r.situation.id === sit.id)) return rows;
  return [{ situation: sit, text }, ...rows].slice(0, rows.length || 1);
}

/** 상황 칩: 이번 달 추천이 앞, 적은 글로 짐작한 상황은 골라 둔 모양으로 맨 앞 (누르면 정해짐) */
function SituationPick({
  industry,
  month,
  chosen,
  guess,
  onPick,
  onNone,
}: {
  industry: IndustryId | "";
  month: number;
  chosen: string;
  guess: string | null;
  onPick: (s: Situation) => void;
  onNone: () => void;
}) {
  const chips = situationChips(industry, month);
  const mark = chosen || guess;
  const ordered = mark
    ? [
        ...chips.filter((c) => c.situation.id === mark),
        ...chips.filter((c) => c.situation.id !== mark),
      ]
    : chips;
  return (
    <div className="mt-6">
      <ul className="grid gap-2 sm:grid-cols-2" role="group" aria-label="홍보">
        {ordered.map(({ situation: x, why }) => {
          const on = x.id === mark;
          const line = fillOf(x.id).text;
          return (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => onPick(x)}
                aria-pressed={on}
                className={`press flex min-h-12 w-full flex-col justify-center rounded-btn bg-white px-4 py-2.5 text-left ${on ? "border-2 border-brand-500 px-[15px] py-[9px]" : "border border-line hover:border-ink"}`}
              >
                {why && (
                  <span className="text-xs font-semibold text-brand-700">{`${month}월 · ${why}`}</span>
                )}
                <span className="break-keep text-base font-semibold leading-snug text-ink">
                  {x.label}
                </span>
                {line && <span className="break-keep text-sm text-muted">{line}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <Chip on={false} onClick={onNone}>
          그 밖의 홍보
        </Chip>
      </div>
    </div>
  );
}

/** "이렇게 넣을까요?"의 빈칸 (물어볼 사실): 점선 알약 · muted 글자 — 바꿀 낱말 칩과 같은 꼴 */
function Blank({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-9 items-center rounded-full border border-dashed border-line bg-white px-3 text-sm font-semibold text-muted">
      {children}
    </span>
  );
}

/** 고르는 칩 (DESIGN.md 칩: 알약 · 높이 40 · 고르면 ink 바탕) */
function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`press inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body hover:border-ink"}`}
    >
      {children}
    </button>
  );
}

/** 입력창 안 설정 칩 (누르면 아래 판): 알약 · 높이 40 · 끝에 ▾ */
function ChipButton({
  onClick,
  label,
  on = false,
  children,
}: {
  onClick: () => void;
  label: string;
  /** 손님이 고른 값을 담은 칩 = 주황 테두리 (P-020 D) */ on?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-haspopup="dialog"
      className={`press inline-flex h-10 min-w-0 max-w-[11rem] items-center gap-1 rounded-full border bg-white pl-3.5 pr-2.5 text-sm font-semibold text-ink ${on ? "border-brand-500 bg-brand-50" : "border-line hover:border-ink"}`}
    >
      <span className="truncate">{children}</span>
      <svg
        width="14"
        height="14"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0 text-muted"
        aria-hidden
      >
        <path d="M5 8l5 5 5-5" />
      </svg>
    </button>
  );
}

function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink">{title}</p>
      {children}
    </div>
  );
}

function Check({ className = "" }: { className?: string }) {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white ${className}`}
      aria-hidden
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** contain = 로고처럼 잘리면 안 되는 그림 (흰 바탕 · 테두리 안에 다 보이게) */
/** 관리 가게에 올려 둔 자료: 누르면 넣음 */
function ShopFiles({
  title,
  items,
  full,
  contain = false,
  onTake,
}: {
  title: string;
  items: string[];
  full: boolean;
  contain?: boolean;
  onTake: (src: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="mb-2 text-sm font-semibold text-body">{title}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((src, i) => (
          <li key={src}>
            <button
              type="button"
              disabled={full}
              onClick={() => onTake(src)}
              aria-label={`${title} ${i + 1} 넣기`}
              className="press block rounded-btn border border-line hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 가게 자료 */}
              <img
                src={src}
                alt=""
                className={`h-16 w-16 rounded-btn ${contain ? "bg-white object-contain p-1.5" : "object-cover"}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Thumbs({
  items,
  max,
  label,
  onAdd,
  onRemove,
  contain = false,
}: {
  items: string[];
  max: number;
  label: string;
  onAdd: () => void;
  onRemove: (i: number) => void;
  contain?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((src, i) => (
        <li key={src.slice(-40) + i} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 사진 미리보기 */}
          <img
            src={src}
            alt={`${label} ${i + 1}`}
            className={`h-16 w-16 rounded-btn ${contain ? "border border-line bg-white object-contain p-1.5" : "object-cover"}`}
          />
          <button
            type="button"
            onClick={() => onRemove(i)}
            aria-label="이 사진 빼기"
            className="absolute -right-2.5 -top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-ink"
          >
            <CloseMark size={24} className="ring-2 ring-white rounded-full" />
          </button>
        </li>
      ))}
      {items.length < max && (
        <li>
          <button
            type="button"
            onClick={onAdd}
            aria-label={`${label} 올리기`}
            className="press inline-flex h-16 w-16 items-center justify-center rounded-btn border border-dashed border-line bg-white text-muted hover:border-ink hover:text-ink"
          >
            <Icon name="upload" className="h-5 w-5" />
          </button>
        </li>
      )}
    </ul>
  );
}

/**
 * 아래 판 (6장 질문 3: 휴대폰 디자인 예시 자리 = 입력창 위 한 줄 → 아래 판, 화면 높이 80%). 브라우저 dialog 라 Esc · 바깥 누르기로 닫힌다.
 * DESIGN.md 6 "아래 판": 위 모서리 rounded-panel 20 · 흰 바탕 · 머리 64 (제목 20/700 + 닫기) · 넓은 화면은 가운데 폭 720.
 */
function Sheet({
  title,
  aside,
  compact = false,
  onClose,
  children,
}: {
  title: string;
  aside?: ReactNode;
  /** 내용만큼 높이 (80% 까지) — 상품 미리보기 */ compact?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`m-0 mx-auto mt-auto w-full max-w-[720px] rounded-t-panel bg-white p-0 text-ink backdrop:bg-ink/40 ${compact ? "top-auto bottom-0 h-auto max-h-[80dvh]" : "h-[80dvh] max-h-none"}`}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line-soft px-5">
          <h2 className="text-lg font-bold">{title}</h2>
          <div className="flex items-center gap-2">
            {aside}
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="press -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:text-body"
            >
              <CloseMark size={30} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
          {children}
        </div>
      </div>
    </dialog>
  );
}
