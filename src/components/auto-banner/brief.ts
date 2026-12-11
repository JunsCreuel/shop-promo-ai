import type { AiCopy } from "./copy";
import type { CustomerLook } from "./fullEngine";
import { PURPOSES, SIZE_SHORT, type Purpose, type ShopInput } from "./options";
import {
  formFor,
  situationById,
  situationText,
  type SituationForm,
  type SituationText,
} from "./situations";
import { webEventById } from "./webEvents";

/**
 * 만들기 입력 양식 (2026-10-27 사용자 지시: 한 줄 입력 대신 후커블처럼 칸마다 나눈 양식).
 * 양식 값을 정리해 분석 AI 에게 보낼 글(briefText)로 만든다. 서버(fill.ts)와 화면이 같이 쓴다.
 */

export const INDUSTRIES = [
  { id: "skin", label: "피부·에스테틱" },
  { id: "nail", label: "네일·속눈썹·왁싱" },
  { id: "hair", label: "헤어" },
  { id: "food", label: "음식점" },
  { id: "cafe", label: "카페·디저트·베이커리" },
  { id: "fitness", label: "헬스·필라테스·요가" },
  { id: "clinic", label: "병원" },
  { id: "academy", label: "학원·교육" },
  { id: "store", label: "꽃집·옷가게·소품" },
  { id: "etc", label: "기타" },
] as const;
export type IndustryId = (typeof INDUSTRIES)[number]["id"];
/**
 * 주문서 업종 칸 (2026-11-24 사용자):
 * - "헤어, 피부, 에스테틱 이 3가지도 묶어줘" · "병원 한의원 치과는 병원 하나로" · "기타 카테고리는 아예 삭제"(주문서에서만 — 예전 디자인용 값은 남김)
 * - "네일, 속눈썹, 왁싱, 옷가게, 소품은 포스터나 홍보물을 많이 돌리는 업종이 아니니 따로 빼서 닫아 놓고 연하게 추후 업데이트" → later
 * 묶은 칸은 안쪽 업종 규칙·상황 표(skin · hair, store)는 그대로 두고 칸만 하나 — 열 때 안에서 고르게 한다. img = public/create/kinds/{img}.webp
 */
export type IndustryTile = {
  key: string;
  id: IndustryId;
  label: string;
  members: readonly IndustryId[];
  img: string;
  later?: boolean;
};
export const INDUSTRY_TILES: readonly IndustryTile[] = [
  { key: "food", id: "food", label: "음식점", members: ["food"], img: "food" },
  { key: "cafe", id: "cafe", label: "카페·디저트·베이커리", members: ["cafe"], img: "cafe" },
  {
    key: "fitness",
    id: "fitness",
    label: "헬스·필라테스·요가",
    members: ["fitness"],
    img: "fitness",
  },
  // 2026-12-04 대표 "포스터 업종에서 에스테틱도 열자" — 묶었던 헤어는 닫힌 채 따로
  { key: "skin", id: "skin", label: "에스테틱", members: ["skin"], img: "skin" },
  { key: "hair", id: "hair", label: "헤어", members: ["hair"], img: "hair" },
  { key: "clinic", id: "clinic", label: "병원", members: ["clinic"], img: "clinic" },
  { key: "academy", id: "academy", label: "학원·교육", members: ["academy"], img: "academy" },
  { key: "flower", id: "store", label: "꽃집", members: ["store"], img: "store" },
  {
    key: "nail",
    id: "nail",
    label: "네일·속눈썹·왁싱",
    members: ["nail"],
    img: "nail",
    later: true,
  },
  { key: "goods", id: "store", label: "옷가게·소품", members: ["store"], img: "etc", later: true },
];

/**
 * 홍보물에 들어갈 문구 (2026-11-19 사용자 "자동 생성 또는 직접 넣기 두 가지 조건을 줘서 선택의 폭을 넓게"):
 *   auto 자동 생성 = 알릴 내용을 보고 분석 AI 가 머리글·제목 후보·부제 후보·특징을 쓴다 (예전 그대로)
 *   own  직접 넣기 = 사장님이 적은 문구만 그대로. 비운 칸은 규칙 문구·AI 문구로 채우지 않는다
 */
export const COPY_MODES = [
  { id: "auto", label: "문구 추천받기", kind: "적어 주신 내용으로 문구를 써 드려요" },
  { id: "own", label: "내가 쓴 문구", kind: "쓰신 그대로 넣어요" },
] as const;
export type CopyMode = (typeof COPY_MODES)[number]["id"];
/** 직접 넣기 문구. points 는 줄마다 하나 */
export type OwnCopy = { label: string; title: string; sub: string; points: string };
export const OWN_MAX = { label: 16, title: 24, sub: 30, points: 100 } as const;
/** 큰 제목 줄 수 · 특징 줄 수 · 특징 한 줄 글자 수 (AI 문구 한도와 같게) */
export const OWN_TITLE_LINES = 2;
export const OWN_POINTS = 4;
const POINT_MAX = 30;
export const EMPTY_OWN: OwnCopy = { label: "", title: "", sub: "", points: "" };

export type Brief = {
  industry: IndustryId | "";
  /** 알릴 내용 (이벤트·장점·대표 메뉴 등 자유롭게) */
  content: string;
  address: string;
  /** 배너에 넣고 싶은 것: 사람·동물·물건 등 (선택, 마무리 렌더가 소품 자리에 그려 넣음) */
  model: string;
  copyMode: CopyMode;
  /** 직접 넣기 문구 (자동 생성으로 바꿔도 지우지 않고 둔다) */
  own: OwnCopy;
  /** 새 엔진 상품(포스터·SNS 피드)에서 레퍼런스를 보고 고른 기법 (비우면 넷 1장씩, 2026-11-19) */
  looks: CustomerLook[];
  /** 알릴 상황 id (situations.ts, 2026-11-20 상황별 홍보물). 비우면 예전처럼 알릴 것만 */
  situation: string;
  /** 상황에만 있는 칸 값 (situations.ts formFor extras 의 key → 값, 2026-11-20 C-2). 상황을 바꿔도 지우지 않는다 */
  extra: Record<string, string>;
  /** 디자인 요청 (사장님 말 그대로, wish.ts) — 그림 지시문에만, 홍보물 문구에는 안 들어감 */
  wish: string;
};
/** 웹배너 문답 값의 brief.extra 열쇠 (P-028 C, agent/webFlow.ts) — 올릴 곳 · 파는 상품 · 조건 */
export const WEB_KEYS = { place: "webPlace", item: "webItem", cond: "webCond" } as const;
export const EMPTY_BRIEF: Brief = {
  industry: "",
  content: "",
  address: "",
  model: "",
  copyMode: "auto",
  own: EMPTY_OWN,
  looks: [],
  situation: "",
  extra: {},
  wish: "",
};
export const CONTENT_MAX = 800;
export const MODEL_MAX = 80;

const lines = (t: string) =>
  t
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** 직접 넣기 문구를 AI 문구 자리에 넣을 모양으로 (제목 두 줄·특징 네 줄까지) */
export function ownCopy(own: OwnCopy): AiCopy {
  return {
    label: own.label.trim().slice(0, OWN_MAX.label),
    titles: [lines(own.title).slice(0, OWN_TITLE_LINES).join("\n")].filter(Boolean),
    subs: [own.sub.trim().slice(0, OWN_MAX.sub)].filter(Boolean),
    points: lines(own.points)
      .slice(0, OWN_POINTS)
      .map((l) => l.slice(0, POINT_MAX)),
    own: true,
  };
}

const won = (p: string) => (/^\d[\d,]*$/.test(p.trim()) ? `${p.trim()}원` : p.trim());

/** 지금 상황의 칸 모양 */
/**
 * 지금 상황의 칸 모양. 맡기기면 상황 칸은 필수 한 칸만 (이름·쉬는 날·질환 이름 — 포스터에 반드시 들어갈 것),
 * 나머지는 직접 쓰기에서만 (2026-11-20 사용자 "맡기기하면 세부 사항을 안 물어봐야" → 선택 "필수 한 칸만").
 */
export function briefForm(b: Brief): SituationForm {
  const f = formFor(situationById(b.situation), b.industry);
  return b.copyMode === "own" ? f : { ...f, extras: f.extras.filter((x) => x.required) };
}
/** 상황 때문에 숨긴 칸(메뉴·가격, 혜택·기간)의 값을 뺀 가게 정보 — 숨긴 칸에 예전에 적은 값이 홍보물에 들어가지 않게 */
export function shopForForm(shop: ShopInput, b: Brief): ShopInput {
  const f = briefForm(b);
  return {
    ...shop,
    ...(f.menus ? {} : { menus: [] }),
    ...(f.offer ? {} : { benefit: "", period: "" }),
  };
}

/** 분석 AI 에게 보낼 글 (서버 한도 1600자 안) */
export function briefText(rawShop: ShopInput, b: Brief, purpose: Purpose, sizeId: string): string {
  const form = briefForm(b);
  const shop = shopForForm(rawShop, b);
  const lines: string[] = [];
  const add = (label: string, v: string) => v.trim() && lines.push(`${label}: ${v.trim()}`);
  // 웹배너는 업종 대신 이벤트 · 파는 상품 · 조건 (P-028 C 2026-12-01 대표 "업종 대신 이벤트 종류")
  const web = sizeId === "web";
  add("가게 이름", shop.name);
  add("업종", web ? "" : (INDUSTRIES.find((i) => i.id === b.industry)?.label ?? ""));
  add("만들 것", SIZE_SHORT[sizeId] ?? "");
  add("알릴 것", PURPOSES.find((p) => p.id === purpose)?.label ?? "");
  add(
    web ? "이벤트" : "상황",
    situationById(b.situation)?.label ?? (web ? (webEventById(b.situation)?.label ?? "") : ""),
  );
  if (web) {
    add("파는 상품", (b.extra[WEB_KEYS.item] ?? "").slice(0, 40));
    add("조건", (b.extra[WEB_KEYS.cond] ?? "").slice(0, 60));
  }
  for (const x of form.extras)
    add(
      x.label.replace(/ \(.*\)$/, ""),
      (b.extra[x.key] ?? "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .join(", ")
        .slice(0, 200),
    );
  add("알릴 내용", b.content.slice(0, CONTENT_MAX));
  if (b.copyMode === "own") {
    const c = ownCopy(b.own);
    const parts = [
      c.label && `머리글 ${c.label}`,
      c.titles[0] && `큰 제목 ${c.titles[0].replace(/\n/g, " / ")}`,
      c.subs[0] && `부제 ${c.subs[0]}`,
      c.points?.length && `특징 ${c.points.join(", ")}`,
    ].filter(Boolean);
    add("문구 (사장님이 직접 씀, 고치지 말고 이것만 그대로)", parts.join(" · "));
  }
  const menus = shop.menus
    .filter((m) => m.name.trim())
    .map((m) => [m.name.trim(), won(m.price)].filter(Boolean).join(" "));
  add(form.menus ?? "메뉴·가격", menus.join(", "));
  add("혜택", shop.benefit);
  add("기간", shop.period);
  add("전화", shop.phone);
  add("주소", b.address);
  add("배너에 넣고 싶은 것", b.model.slice(0, MODEL_MAX));
  return lines.join("\n").slice(0, 1600);
}

/** 만들기 전에 꼭 있어야 하는 칸 (없으면 그 칸 이름) */
/** personal = 개인 탭 (업종을 고르지 않는다, 2026-11-24) · web = 웹배너 (업종 대신 파는 상품, 알릴 내용은 선택 — 이벤트 · 혜택을 따로 물음, P-028 C) */
export function missingOf(
  shop: ShopInput,
  b: Brief,
  photoCount = 0,
  personal = false,
  web = false,
): string[] {
  const out: string[] = [];
  if (web) {
    if (!(b.extra[WEB_KEYS.item] ?? "").trim()) out.push("파는 상품");
    if (!shop.name.trim()) out.push("가게 이름");
    return out;
  }
  // 사람 소개는 사장님 사진 필수 (2026-11-20 사용자 결정 — 지어낸 얼굴로 실제 사람을 소개하지 않게)
  if (situationById(b.situation)?.photoRequired && photoCount === 0) out.push("사진");
  // 상황에만 있는 필수 칸 (이름·쉬는 날·질환 이름 …). 이런 칸이 있으면 알릴 내용은 선택
  const need = briefForm(b).extras.filter((x) => x.required);
  for (const x of need) if (!(b.extra[x.key] ?? "").trim()) out.push(x.label);
  if (!shop.name.trim()) out.push("가게 이름");
  if (!b.industry && !personal) out.push("업종");
  // 직접 넣기면 큰 제목이 꼭 있어야 하고, 알릴 내용은 선택 (문구가 곧 알릴 내용)
  if (b.copyMode === "own") {
    if (!b.own.title.trim()) out.push("큰 제목");
  } else if (!need.length && !b.content.trim()) out.push("알릴 내용");
  return out;
}

/** 상황 칸에 적은 값 → 포스터에 꼭 들어갈 글 (situations.ts situationText, 2026-11-20) */
export function briefSituationText(b: Brief): SituationText | null {
  return situationText(situationById(b.situation), briefForm(b), b.extra);
}
