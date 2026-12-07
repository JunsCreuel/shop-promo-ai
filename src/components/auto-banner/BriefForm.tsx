"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import { useRef, useState, type ReactNode } from "react";
import { type MenuItem, type Purpose, type ShopInput } from "./options";
import { exampleFor } from "./examples";
import { LOOK_INFO, MOODS, briefLooks, isFullSize, lookChoices, lookImage, moodLooks, moodOf, situationThumbs, type CustomerLook } from "./fullEngine";
import { CLOSED_INDUSTRIES, exampleDateClash, familyOf, kstMonth, monthPicks, situationById, situationGoods, type Situation, type SituationHero } from "./situations";
import { withJosa } from "@/lib/shop/korean";
import { LookSketch } from "./LookSketch";
import { PhotoTools } from "./PhotoTools";
import { GOODS_SOON_LABEL, INDUSTRY_SOON_LABEL } from "@/config/site";
import { Icon, type IconName } from "@/components/ui/Icon";
import { CONTENT_MAX, INDUSTRIES, INDUSTRY_TILES, MODEL_MAX, briefForm, type Brief } from "./brief";
import { StepBar } from "./StepBar";
import type { Account } from "./usage";

/** 1단계 고를 것 세 묶음. 고르면 한 줄 요약 + "바꾸기"로 접힌다 (2026-11-25 P-002) */
type Part = "industry" | "goods" | "situation";

/**
 * 만들기 고르는 화면 (2026-11-11 사용자 지시: "고르는 항목이 너무 AI 틱하다" → 인쇄 주문서처럼 그림을 보고 고르기).
 * 참고한 원리(인쇄 쇼핑몰 상품 목록)만 쓴다: 상품을 예시 그림 카드로 고르고(이름·규격·크레딧),
 * 업종은 우리 3D 소품 그림 타일, 화면은 흰색·검정·회색, 고른 것은 검정 테두리 + 체크, 주황은 "만들기" 버튼 하나.
 * 왼쪽 항목 이름 · 오른쪽 선택지를 가는 선으로 나누고, 아래 고정 띠에 고른 내용·크레딧·만들기.
 * 예시 그림: public/create/goods (우리 결과물), public/create/kinds (업종 사진 — 2026-11-19 사용자 지시로 AI 3D 소품 대신 같은 촬영 조건의 실사 정물 사진 10장, 관리자 시험 화면 "장면 사진 한 장"으로 만듦).
 * 배너에 넣을 사진은 브라우저 안 주소(blob:)로만 쓴다. 메뉴판·전단 사진은 작게 줄인 data URL (AI 가 읽음).
 */

const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none placeholder:text-faint focus:border-2 focus:border-ink aria-[invalid=true]:border-danger";
const AREA = "w-full resize-none rounded-btn border border-line bg-white px-4 py-3 text-base leading-relaxed outline-none placeholder:text-faint focus:border-2 focus:border-ink aria-[invalid=true]:border-danger";

/**
 * soon = 아직 없는 상품 (2026-11-18 주력 6가지 중 상세페이지·메뉴판·쿠폰): 보여 주되 고를 수 없게.
 * 2026-11-20 사용자 "업데이트할 것들은 버튼을 만들어 두되 클릭은 안 되게, 업데이트 예정으로 표시" → 한 줄 글 대신 다시 카드로, 이름표는 UPCOMING_LABEL (예전 "오픈 예정"·"곧 열림")
 */
type Good = {
  id: string;
  kind: string;
  name: string;
  spec: string;
  img: ReactNode;
  /** 업종을 고르면 그 업종 예시 그림 (2026-11-24 사용자 "음식점을 누르면 포스터·전단지 레퍼런스 사진을 관련된 것으로") */
  imgFor?: Partial<Record<string, ReactNode>>;
  /** 이 업종을 고르면 칸을 숨김 */
  hideFor?: readonly string[];
  soon?: boolean;
};
// 결과물 예시 = 종이 처리 (DESIGN.md 결과물 무대, P-012 묶음 3): 모서리 2 · shadow-object · 기울이지 않음
const shot = "rounded-print shadow-object";

/** 아직 없는 상품 자리 그림 (가는 선 그림, 예시 그림이 생기면 바꾼다) */
function Sketch({ kind }: { kind: "detail" | "menu" | "coupon" }) {
  const line = "stroke-current text-faint";
  if (kind === "detail")
    return (
      <svg viewBox="0 0 60 100" className="h-[78%] w-auto" aria-hidden fill="none" strokeWidth="1.5">
        <rect x="6" y="2" width="48" height="96" rx="2" className={line} />
        <rect x="12" y="8" width="36" height="22" rx="1" className={line} />
        <path d="M12 36h36M12 41h24M12 50h36M12 55h28" className={line} />
        <rect x="12" y="62" width="17" height="14" rx="1" className={line} />
        <rect x="31" y="62" width="17" height="14" rx="1" className={line} />
        <path d="M12 83h36M12 88h20" className={line} />
      </svg>
    );
  if (kind === "menu")
    return (
      <svg viewBox="0 0 70 100" className="h-[72%] w-auto" aria-hidden fill="none" strokeWidth="1.5">
        <rect x="4" y="2" width="62" height="96" rx="2" className={line} />
        <path d="M22 14h26" className={line} />
        {[30, 42, 54, 66, 78].map((y) => (
          <path key={y} d={`M12 ${y}h20M36 ${y}h12M52 ${y}h6`} className={line} />
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 100 56" className="w-[78%]" aria-hidden fill="none" strokeWidth="1.5">
      <path d="M4 4h92v18a6 6 0 0 0 0 12v18H4V34a6 6 0 0 0 0-12z" className={line} />
      <path d="M70 6v44" className={line} strokeDasharray="3 3" />
      <path d="M14 18h40M14 28h30M14 38h22" className={line} />
    </svg>
  );
}

/**
 * 상품 순서 (2026-11-18 사용자 지시 "오픈 예정인 것들은 맨 뒷칸으로, 현재 기능 구현된 것만 앞으로"): 지금 만들 수 있는 것을 주력 순서대로
 * (카드뉴스 · 포스터 · 전단지 · X배너 · 현수막 · SNS 피드) 앞에, 아직 없는 상세페이지 · 메뉴판 · 쿠폰은 "업데이트 예정"으로 맨 뒤.
 * 전단지 = 엔진에 있던 A4 크기. 기본 선택은 포스터 (options.ts DEFAULT_SIZES).
 * 소개 그림 (2026-11-21 사용자 "x배너 현수막 sns피드 전단지 포스터 레퍼런스 다 바꿔줘, 그 소개사진" → "새 엔진 그림으로 그냥 교체"): 모두 새 엔진 결과물(가짜 가게).
 * 포스터·전단지 = 업종별 예시 그림(public/create/looks) 그대로, SNS 피드 1:1 펫 미용 · X배너 9:16 꽃집 · 현수막 16:9 네일 = 실제 사이트 시험 화면에서 매거진 커버로 한 장씩 그림
 * (X배너 1:3 · 현수막 10:3 은 새 엔진에 없는 비율이라 가장 가까운 9:16 · 16:9). 전단지·X배너·현수막은 아직 예전 엔진으로 만들어져 카드와 결과가 다름 (사용자 수용, 새 엔진으로 옮기는 일은 업데이트 예정).
 */
const GOODS: Good[] = [
  // 상품 목록 (2026-11-21 사용자 "포스터, 전단지, 웹 광고배너, 인스타 피드, 블로그 사진 자동제작, 카드뉴스, 상세페이지, 메뉴판, 쿠폰 — 열 것: 포스터·전단지·웹 광고배너·인스타 피드·블로그 사진·메뉴판, 닫을 것: 카드뉴스·상세페이지·쿠폰, 사진도 각 항목에 맞게").
  // X배너·현수막·스토리 배너는 목록에서 뺌 (코드·크기는 그대로). 그림은 모두 새 엔진 결과물(가짜 가게).
  {
    id: "a2",
    kind: "인쇄",
    name: "포스터",
    // 2026-11-25 컨설팅 P0-4: 바로 받는 파일은 화면용 크기라 "A2 420×594mm"는 과장 (실제 인쇄 크기는 편집기의 인쇄용 고화질) → 실제 비율만
    spec: "세로 3:4",
    // 업종을 고르기 전 · 개인 탭 그림 = 열린 업종(음식점·카페) 예시 (2026-11-24 사용자 "미리보기에 맞지 않는 사진": 꽃집·헤어·네일·펫 미용이 나왔음)
    img: <OnWall src="/create/looks/food/bleed.webp" />,
    imgFor: {
      food: <OnWall src="/create/looks/food/darktable.webp" />,
      cafe: <OnWall src="/create/looks/cafe/studio.webp" />,
      fitness: <OnWall src="/create/looks/fitness/promolist.webp" />,
      skin: <OnWall src="/create/looks/skin/estcard.webp" />,
      clinic: <OnWall src="/create/looks/clinic/mednotice.webp" />,
    },
  },
  {
    id: "a4",
    kind: "인쇄",
    name: "전단지",
    spec: "A4 · 210 × 297mm",
    img: <Pair a="/create/situations/cafe-order.webp" b="/create/situations/food-sale.webp" />,
    imgFor: {
      food: <Pair a="/create/situations/food-sale.webp" b="/create/situations/food-price.webp" />,
      cafe: <Pair a="/create/situations/cafe-order.webp" b="/create/situations/cafe-new.webp" />,
      fitness: <Pair a="/create/looks/fitness/promoband.webp" b="/create/looks/fitness/infopanel.webp" />,
      skin: <Pair a="/create/looks/skin/estprice.webp" b="/create/looks/skin/estcare.webp" />,
    },
  },
  {
    id: "web",
    kind: "온라인",
    name: "웹 광고배너",
    spec: "가로 16:9",
    img: <InBrowser src="/create/goods/web-cafe.webp" />,
    // 2026-11-24 업종별 예시 (실제 엔진, 가짜 가게): 음식점 매거진 커버 · 카페 매거진 커버 · 헬스 모델 크게
    imgFor: {
      food: <InBrowser src="/create/goods/web-food.webp" />,
      cafe: <InBrowser src="/create/goods/web-cafe.webp" />,
      fitness: <InBrowser src="/create/goods/web-fitness.webp" />,
    },
  },
  {
    id: "sns",
    kind: "온라인",
    name: "인스타 피드",
    spec: "1:1 · 4:5",
    img: <InPhone src="/create/goods/sns-food.webp" />,
    // 2026-11-24 업종별 예시: 음식점 한상 다크 · 카페 질감 접사 · 헬스 체크·가격 줄 (사용자가 고름)
    imgFor: {
      food: <InPhone src="/create/goods/sns-food.webp" />,
      cafe: <InPhone src="/create/goods/sns-cafe.webp" />,
      fitness: <InPhone src="/create/goods/sns-fitness.webp" />,
    },
  },
  // 블로그 사진 (2026-11-20 P-035): 누르면 따로 만드는 화면으로. 그림 = 실제 사이트에서 정보성 예시 글(집에서 라떼 만드는 법)로 그린 사진 두 장
  {
    id: "blogphoto",
    kind: "온라인",
    name: "블로그 사진",
    spec: "정보성 글 · 사진 3~6장",
    img: <InPhone blog src="/create/goods/blogphoto-latte.webp" />,
    // 카페는 기본 그림(라떼·그라인더) 그대로, 음식점·헬스는 정보성 글로 그린 사진 두 장
    imgFor: {
      food: <InPhone blog src="/create/goods/blogphoto-food-stew.webp" />,
      fitness: <InPhone blog src="/create/goods/blogphoto-fitness-dumbbell.webp" />,
    },
  },
  // 메뉴판 (2026-11-21 열림, productRules MENU_OPEN): 그림 = 메뉴판 시험 결과 국밥 차림표 · 카페 격자형
  {
    id: "menu",
    kind: "인쇄",
    name: "메뉴판",
    spec: "음식점 · 카페",
    soon: true,
    // 메뉴판 화면은 음식점 차림표 · 카페 메뉴판만 만듦 → 헬스를 고르면 칸을 숨김 (2026-11-24 사용자 "헬스는 메뉴판 칸 숨겨줘")
    hideFor: ["fitness", "skin", "clinic"],
    img: (
      <>
        <Img src="/create/goods/menu-food.webp" className={`absolute h-[66%] w-auto -translate-x-[16%] translate-y-[6%] ${shot}`} />
        <Img src="/create/goods/menu-cafe.webp" className={`absolute h-[66%] w-auto translate-x-[16%] -translate-y-[6%] ${shot}`} />
      </>
    ),
    imgFor: {
      food: <Img src="/create/goods/menu-food.webp" className={`h-[84%] w-auto ${shot}`} />,
      cafe: <Img src="/create/goods/menu-cafe.webp" className={`h-[84%] w-auto ${shot}`} />,
    },
  },
  // 쿠폰 (2026-11-22 열림, productRules COUPON_OPEN): 화면이 그리는 명함 크기 쿠폰, 그림 = 실제 쿠폰 화면 결과 (가짜 가게)
  {
    id: "coupon",
    kind: "인쇄",
    name: "쿠폰",
    spec: "스탬프 카드 · 할인권",
    soon: true,
    img: (
      <>
        <Img src="/create/goods/coupon-stamp.webp" className={`absolute w-[78%] -translate-x-[8%] -translate-y-[18%] ${shot}`} />
        <Img src="/create/goods/coupon-ticket.webp" className={`absolute w-[78%] translate-x-[8%] translate-y-[18%] ${shot}`} />
      </>
    ),
    imgFor: {
      food: <Img src="/create/goods/coupon-food.webp" className={`w-[88%] ${shot}`} />,
      cafe: <Img src="/create/goods/coupon-cafe.webp" className={`w-[88%] ${shot}`} />,
      fitness: <Img src="/create/goods/coupon-fitness.webp" className={`w-[88%] ${shot}`} />,
    },
  },
  // 닫힌 상품 (업데이트 예정): 카드뉴스는 예전 방식이라 (productRules CARDS_OPEN, 관리자만), 상세페이지는 아직 없음
  {
    id: "cards",
    kind: "온라인",
    name: "카드뉴스",
    spec: "한 세트 5~8장",
    soon: true,
    // 헤어(닫힌 업종) 카드는 뺌 (2026-11-24)
    img: <Img src="/create/goods/cards-chicken.webp" className={`w-[80%] ${shot}`} />,
  },
  { id: "detail", kind: "온라인", name: "상세페이지", spec: "쇼핑몰 상품 상세", img: <Sketch kind="detail" />, soon: true },
];

/**
 * 개인 탭의 만들 것 (2026-11-24 사용자 "개인일 때는 블로그 포스팅 사진, 웹 배너, 온라인 홍보물 이렇게 3개 카테고리만"):
 * 업종 칸 대신 이 셋. 그림·값은 같은 상품 카드(GOODS) 것을 쓰고 이름만 개인에 맞게.
 */
const PERSONAL_GOODS: readonly { id: string; name: string; spec: string }[] = [
  { id: "blogphoto", name: "블로그 포스팅 사진", spec: "정보성 글 · 사진 3~6장" },
  { id: "web", name: "웹 배너", spec: "가로 16:9" },
  { id: "sns", name: "온라인 홍보물", spec: "SNS 피드 1:1 · 4:5" },
];
export const PERSONAL_SIZES: readonly string[] = ["blogphoto", "web", "sns", "sns45"];

/** 직접 넣기 머리글 예시 (알릴 것마다) */
/** 상황 카드 아이콘: 무엇이 크게 들어가는지 (2026-11-22 결정 8) */
const HERO_ICON: Record<SituationHero, IconName> = { product: "image", number: "card", person: "users", info: "info" };

/** 상황 카드 아래 짧은 분류: 무엇이 크게 그려지는지 (2026-11-20 상황별 홍보물) */
const HERO_KIND: Record<SituationHero, string> = {
  product: "메뉴·상품 사진이 크게 들어가요",
  number: "가격과 혜택이 먼저 보여요",
  person: "소개할 분 사진이 꼭 필요해요",
  info: "안내 문구 위주로 만들어요",
};

/**
 * 상황 카드 아래 예시 한 줄 (2026-11-25 컨설팅: 오픈·할인·첫 방문 카드가 모두 "가격과 혜택이 먼저 보여요"라 읽지 않으면 차이가 안 보임).
 * 열린 업종만 상황마다 다른 예시, 나머지는 예전처럼 무엇이 크게 들어가는지 (HERO_KIND).
 * [ ] = 사장님이 바꿀 낱말 (메뉴 · 가격 · 날짜). 2026-11-26 대표 승인 빈칸 채우기 (P-013 묶음 D, create-flow-audit 4-4):
 * 상황을 고르면 이 줄이 2단계 "알릴 내용"에 미리 들어가고, 바꿀 낱말은 칸 아래 칩으로 보여 누르면 그 부분만 골라진다. 보일 때는 fillOf 로 [ ] 를 뺀다.
 * 빈 글("") = 카드는 상황 이름만, 미리 채우지 않음 (2026-11-27 카피·디자인 기준집 3장: 상황 이름을 풀어 읽기만 하는 줄은 삭제 —
 * 그 상황의 핵심 정보는 2단계 상황 칸(주문 방법 · 요일·시간 · 새 주소, situations.ts FORMS)이 따로 묻는다). 표에 없는 상황 = 무엇이 크게 들어가는지(HERO_KIND)
 */
const SITUATION_EXAMPLE: Record<string, string> = {
  "food-new": "[감자 닭볶음탕] 새로 나왔어요",
  "food-sale": "[신메뉴] 첫 주 [20%] 할인",
  // 2026-11-25 P-002 측정: "점심 할인"을 만들려는 사장님이 할인이라는 말이 있는 "신메뉴 할인"과 사이에서 멈칫 → 예시에 할인이 보이게
  "food-lunch": "평일 점심 [정식] [9,000원] → [8,000원]",
  "food-group": "회식 [20명]까지 예약 받아요",
  "food-open": "[11월 30일] 새로 열어요",
  "food-season": "겨울 한정 [굴국밥]",
  "food-delivery": "",
  "food-price": "",
  "food-holiday": "[12월 24일~26일] 쉬어요",
  "cafe-new": "겨울 한정 [유자 에이드]",
  "cafe-limited": "주말에만 굽는 [치즈케이크]",
  "cafe-sale": "[아메리카노] 1+1",
  "cafe-open": "[12월 1일] 새로 열어요",
  "cafe-order": "[크리스마스 케이크] 예약",
  "cafe-goods": "[원두 200g] 판매해요",
  "cafe-stamp": "[10잔] 마시면 [1잔] 무료",
  "cafe-price": "",
  "cafe-holiday": "[12월 24일~26일] 쉬어요",
  "fitness-membership": "[3개월] 회원권 할인",
  // 사람 소개는 예시 대신 "소개할 분 사진이 꼭 필요해요"(HERO_KIND) — 누르기 전에 알아야 할 조건이라
  "fitness-class": "저녁 [필라테스반] 열어요",
  "fitness-trial": "체험 수업 [1회] 무료",
  "fitness-timetable": "",
  "fitness-pt": "PT [10회] 첫 달 할인",
  "fitness-challenge": "[30일] 챌린지 모집",
  "fitness-holiday": "[12월 24일~26일] 쉬어요",
  "fitness-move": "",
};

/** 예시 한 줄 → 보이는 글(text)과 바꿀 낱말(words). 예시가 없는 상황이면 빈 글 */
function fillOf(id: string | undefined): { text: string; words: string[] } {
  const raw = (id && SITUATION_EXAMPLE[id]) || "";
  return { text: raw.replace(/[[\]]/g, ""), words: Array.from(raw.matchAll(/\[([^\]]+)\]/g), (m) => m[1]) };
}

/** 예시 표에 있는 상황인가 (빈 글 "" 이어도 표에 있으면 true — 열린 업종) */
const inExamples = (id: string | undefined) => id !== undefined && Object.prototype.hasOwnProperty.call(SITUATION_EXAMPLE, id);

/** 상황 카드 둘째 줄: 예시 표에 있으면 예시(빈 글이면 줄 없음), 없으면 무엇이 크게 들어가는지 */
function situationLine(s: Situation): string {
  return inExamples(s.id) ? fillOf(s.id).text : HERO_KIND[s.hero];
}

/**
 * 2단계 "알릴 내용"에 미리 넣을 예시. 예시 날짜가 필수 날짜 칸(오픈 날짜 · 쉬는 날)과 겹치는 상황만 넣지 않는다 —
 * 한쪽만 고치면 다른 날짜 둘이 홍보물에 들어가서 (2026-11-27 P-014 #8 팀장 결정, situations.ts exampleDateClash).
 * 그런 상황도 카드 둘째 줄과 자리 글에는 예시가 그대로 보인다.
 */
function prefillOf(s: Situation): string {
  const f = fillOf(s.id);
  return exampleDateClash(s, f.words) ? "" : f.text;
}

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
  /** 메뉴판 카드를 열지 (손님에게 열렸거나 관리자) */
  menuOpen?: boolean;
  couponOpen?: boolean;
  /** 카드뉴스 카드를 열지 (손님에게 열렸거나 관리자) */
  cardsOpen?: boolean;
  /** 관리자: 닫힌 업종(CLOSED_INDUSTRIES)도 고를 수 있음 */
  staff?: boolean;
  photos: string[];
  onPhotos: (p: string[]) => void;
  docs: string[];
  onDocs: (files: FileList | null) => void;
  onRemoveDoc: (i: number) => void;
  onFill: () => void;
  filling: boolean;
  fillMsg: string | null;
  optionsOpen: boolean;
  onToggleOptions: () => void;
  options: ReactNode;
  onSubmit: () => void;
  busy: boolean;
  missing: string[];
  /** 2단계 만들기 옆 "새 홍보물 1건 사용" (관리자 null). 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, usage.ts) */
  useLabel: string | null;
  /** 2단계 만들기를 누르기 전에 잠금 (무료 체험을 다 쓴 계정, useLabel = "유료 전용") */
  locked?: boolean;
  /** 사진 다듬기 버튼 꼬리 · 체험 잠금 (usage.ts) */
  account?: Account | null;
  /** 로그인 전 (P-013 ①): 서버가 필요한 사진 다듬기를 누르면 적은 것을 남기고 로그인으로 */
  onLogin?: () => void;
  /** 가입 후 질문에서 "개인"을 골랐으면 가게 칸을 이름·활동명으로 보여 준다 (2026-11-18 사용자 선택, 저장되는 칸은 같음) */
  personal?: boolean;
  /** 가게 ↔ 개인 전환 탭 (2026-11-24 사용자 "가게를 하지만 개인으로 만들고 싶은 사람도 있다") */
  onMode?: (personal: boolean) => void;
  /** 새 엔진 상품에서 한 번에 그리는 장수 = 고를 수 있는 기법 수 (무료 체험 2) */
  maxLooks?: number;
  /** 1 무엇을 만들까요 · 2 무엇을 알릴까요 (2026-11-25 3단계) */
  step: 1 | 2;
  onStep: (step: 1 | 2) => void;
};

export function BriefForm(p: Props) {
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const bad = (label: string) => p.missing.includes(label);
  // 개인이면 "가게 이름" 대신 "이름·활동명" (빠진 칸 이름은 brief.ts missingOf 의 "가게 이름" 그대로 받고 보여 줄 때만 바꾼다)
  const nameLabel = p.personal ? "이름·활동명" : "가게 이름";
  const shown = (label: string) => (label === "가게 이름" ? nameLabel : label);
  // 회색 예시글은 고른 업종·알릴 것에 맞춰 바뀐다
  const ex = exampleFor(p.brief.industry, p.purpose);
  const maxLooks = p.maxLooks ?? 4;
  const toggleLook = (id: CustomerLook) => {
    const on = p.brief.looks.includes(id);
    if (on) return p.onBrief({ looks: p.brief.looks.filter((x) => x !== id) });
    p.onBrief({ looks: [...p.brief.looks, id].slice(-maxLooks) });
  };
  const setMenu = (i: number, patch: Partial<MenuItem>) => p.onShop({ menus: p.shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const good = GOODS.find((g) => (g.id === p.size || (g.id === "sns" && p.size === "sns45")) && !g.soon) ?? GOODS[0];
  const industry = INDUSTRIES.find((i) => i.id === p.brief.industry)?.label;
  const sit = situationById(p.brief.situation);
  // 하단 요약은 고른 상황만 (2026-11-22 점검: 상황을 안 골랐는데 기본 용도 "시즌 이벤트"가 나옴)
  const purpose = sit?.label;
  const person = sit?.hero === "person";
  // 상황에 맞는 칸만 (2026-11-20 C-2): 그 상황에만 있는 칸 · 메뉴 칸 이름 · 숨길 칸
  const form = briefForm(p.brief);
  const needExtra = form.extras.some((x) => x.required);
  const setExtra = (key: string, v: string) => p.onBrief({ extra: { ...p.brief.extra, [key]: v } });
  // 디자인은 "직접 고르기"로 접어 둔다 (상황에 맞춰 넷을 고르므로). 이미 고른 게 있으면 펴서 보여 준다
  const [lookOpen, setLookOpen] = useState(false);
  // 2단계 "더 넣기" (전화·주소 · 사진 · 크게 그릴 것 · 느낌)
  const [more, setMore] = useState(false);
  // 1단계: 고른 묶음은 한 줄로 접고 다음 묶음을 연다 (2026-11-25 P-002 측정: 한 화면에 세 묶음을 쌓아 휴대폰 3.2화면, 고른 뒤 어디로 가는지 안 보였음).
  // 가입 질문에서 고른 업종·이어 쓰던 상황은 처음부터 접어 둔다. 상품은 포스터가 미리 골라져 있어도 사장님이 누르기 전까지 펴 둔다
  // 2026-11-26 상황 먼저 (P-013 묶음 D): 가게 탭은 상황을 고르면 상품이 "이렇게 만들어요" 한 줄로 골라져 접혀 있다 (이어 쓰던 상황이 있으면 처음부터 접힘)
  const [folded, setFolded] = useState<Record<Part, boolean>>(() => ({ industry: Boolean(p.brief.industry), goods: !p.personal && Boolean(p.brief.situation), situation: Boolean(p.brief.situation) }));
  // 손님이 상품 칸을 직접 고른 적이 있으면 상황을 바꿔도 상품을 다시 골라 두지 않는다
  const [goodsTouched, setGoodsTouched] = useState(false);
  // 빈칸 채우기: 바꿀 낱말을 하나도 안 고치고 "만들기"를 누르면 알릴 내용 칸을 한 번 짚는다 (안내 문장 없이 빨간 테두리)
  const [nudged, setNudged] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  // 1단계 마지막 묶음을 고르면 고른 표시를 잠깐 보인 뒤 2단계로 (AutoCreate submit 이 업종 확인 · 맨 위로)
  const advance = () => window.setTimeout(p.onSubmit, 250);
  const fold = (part: Part, on: boolean) => {
    setFolded((f) => ({ ...f, [part]: on }));
    if (!on) return;
    // 접혀서 화면이 줄면 다음 묶음이 화면 위로 올라가 있을 수 있다 → 다음 묶음 첫머리로
    window.setTimeout(() => {
      const next = document.querySelector<HTMLElement>(`[data-part="${part}"] ~ [data-part]`);
      if (next && next.getBoundingClientRect().top < 0) next.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };
  // 분위기 단어로 고른 묶음이면 단어 줄을 그대로 보여 주고, 기법을 하나씩 고른 경우에만 기법 칸을 편다 (2026-11-22 결정 14)
  const medical = familyOf(p.brief.industry) === "medical";
  const mood = moodOf(p.brief.looks, p.brief.industry, sit);
  const showLooks = lookOpen || (p.brief.looks.length > 0 && (medical || mood === null));
  // 업종은 모두 보인다 (2026-11-20 사용자 "그 밖의 업종으로 숨겨 놓은 것 다시 꺼내 줘"). 열린 업종은 이번 달 추천에만 쓴다
  // 이번 달 만들 것 (해자 2): 그 달 추천 상황을 맨 앞에, "○월 · 까닭" 표시
  const month = kstMonth();
  const picks = monthPicks(p.brief.industry, month);
  const thumbs = [...situationThumbs(p.brief.industry)].sort((a, b) => Number(picks.some((k) => k.id === b.s.id)) - Number(picks.some((k) => k.id === a.s.id)));

  // 메뉴판·쿠폰·카드뉴스는 만들어 두었지만 닫힐 수 있음 (productRules): 관리자에게만 열린 카드
  const isSoon = (g: Good) => Boolean(g.soon) && !((g.id === "menu" && p.menuOpen) || (g.id === "cards" && p.cardsOpen) || (g.id === "coupon" && p.couponOpen));
  // 상품 카드 하나 (가게 탭 · 개인 탭 "무엇을 만들까요?"가 같이 씀, 2026-11-26 P-012 묶음 3 에서 가게 탭도 같은 질문으로)
  // 휴대폰은 2칸 격자 (2026-11-25 P-002 측정: 옆으로 넘기는 줄에서 포스터·전단지 두 칸만 보이고 나머지는 밀어야 보였음)
  const goodCard = (g: Good, name = g.name, spec = g.spec) => {
    // 인스타 피드는 카드 하나에 비율 둘 (1:1 · 4:5, 2026-11-22)
    const on = p.size === g.id || (g.id === "sns" && p.size === "sns45");
    const lock = p.sizeLock(g.id);
    return (
      <button
        key={g.id}
        type="button"
        onClick={() => {
          p.onSize(g.id);
          if (!p.personal) setGoodsTouched(true);
          // 고르면 한 줄로 접는다. 인스타 피드는 접힌 줄 바로 아래 비율(1:1·4:5)을 보여 주고 거기서 마저 고름
          // (P-013 점검: 예전엔 칸 격자 맨 아래에 비율 버튼이 나와 휴대폰에서 아래 띠 뒤에 숨어 안 보였음)
          fold("goods", true);
          // 개인 탭은 상품이 마지막 묶음 → 바로 2단계로 (인스타는 비율을 고르면 넘어감)
          if (p.personal && g.id !== "sns") advance();
        }}
        disabled={Boolean(lock)}
        aria-pressed={on}
        aria-label={lock ? `${name} ${lock}` : name}
        className="group min-w-0 self-start text-left disabled:cursor-not-allowed"
      >
        {/* 4:5 타일 = 회색 무대 위 예시 결과물 (P-012 묶음 3, 예전 = 정사각 안 작은 그림). 고르면 ink 2px + 체크 */}
        <span className={`relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-card border-2 bg-subtle transition-colors duration-150 ${on ? "border-ink" : "border-transparent group-enabled:group-hover:border-line"} ${lock ? "opacity-40" : ""}`}>
          {(p.brief.industry && g.imgFor?.[p.brief.industry]) || g.img}
          {on && <Check className="absolute right-2.5 top-2.5" />}
        </span>
        <span className={`mt-2.5 block text-base font-semibold ${lock ? "text-muted" : "text-ink"}`}>{name}</span>
        <span className="block break-keep text-sm tabular-nums text-muted">{spec}</span>
        {/* 크레딧 숫자는 뺌 (2026-11-25 팀장 결정: 손님 화면은 이용 횟수, 상품마다 모두 "1건"이라 칸에는 숫자 없이). 잠긴 칸만 "○○ 전용" */}
        {lock && <span className="mt-1 block text-sm text-muted">{lock}</span>}
      </button>
    );
  };
  const GOODS_GRID = "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-4 xl:grid-cols-3 2xl:grid-cols-4";
  const snsRatio = (p.size === "sns" || p.size === "sns45") && (
    <div className="mt-4 flex gap-2" role="radiogroup" aria-label="인스타 피드 비율">
      {([["sns", "정사각 1:1"], ["sns45", "세로 4:5"]] as const).map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={p.size === id}
          onClick={() => {
            p.onSize(id);
            fold("goods", true);
            if (p.personal) advance();
          }}
          className={`press h-10 rounded-btn border px-4 text-sm font-semibold ${p.size === id ? "border-ink text-ink" : "border-line text-body hover:border-ink"}`}>
          {label}
        </button>
      ))}
    </div>
  );

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const urls = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 3 - p.photos.length)
      .map((f) => URL.createObjectURL(f));
    p.onPhotos([...p.photos, ...urls]);
  }

  // 2026-11-25 사용자 "지금은 너무 뒤죽박죽 어려워" → "지금 바로 3단계로": 1 무엇을 만들까요 (업종·상품·상황) → 2 무엇을 알릴까요 (가게 이름·알릴 내용·메뉴, 나머지는 "더 넣기") → 3 만들기 뒤 사진·글 확인 (PhotoFirst)
  // "누가 쓸까요?"는 뺌: 문구는 늘 추천받고 3단계 "이 글로 만들까요?"에서 고친다
  const goodName = (p.personal && PERSONAL_GOODS.find((x) => x.id === good.id)?.name) || good.name;
  const goodSpec = p.size === "sns45" ? "4:5" : p.size === "sns" ? "1:1" : ((p.personal && PERSONAL_GOODS.find((x) => x.id === good.id)?.spec) || good.spec);
  const summary = [industry, goodName, purpose].filter(Boolean).join(" · ");
  // 아래 띠: 상품을 고른 뒤(1단계에서 접힘 · 2단계)에만 상품 이름 · 업종을 고르기 전 1단계는 "다음" 잠금
  const goodsChosen = p.step === 2 || folded.goods;
  const needIndustry = p.step === 1 && !p.personal && !p.brief.industry;
  const goodValue = (
    <span className="min-w-0 break-keep text-base font-semibold text-ink">
      {goodName} <span className="font-semibold tabular-nums text-muted">{goodSpec}</span>
    </span>
  );
  // 업종 칸: 열린 업종(OPEN) 크게, 닫힌 업종은 이름만
  const isClosedTile = (i: (typeof INDUSTRY_TILES)[number]) => Boolean(i.later) || i.members.every((m) => CLOSED_INDUSTRIES.has(m));
  const openTiles = INDUSTRY_TILES.filter((i) => !isClosedTile(i));
  const soonTiles = INDUSTRY_TILES.filter(isClosedTile);
  // 고른 업종의 칸 (가입 질문에서 닫힌 업종을 골랐어도 예전처럼 그 업종으로 이어 간다)
  const tile = INDUSTRY_TILES.find((i) => !i.later && (i.members as readonly string[]).includes(p.brief.industry));
  const soonGoods = GOODS.filter((g) => isSoon(g) && !g.hideFor?.includes(p.brief.industry));
  // 빈칸 채우기 (P-013 묶음 D): 고른 상황 예시의 바꿀 낱말 · 알릴 내용에 아직 남은 낱말 · 하나도 안 고쳤는지
  const fill = fillOf(sit?.id);
  const leftWords = fill.words.filter((w) => p.brief.content.includes(w));
  const untouchedFill = fill.words.length > 0 && leftWords.length === fill.words.length;
  /** 칩을 누르면 알릴 내용 칸에서 그 낱말만 골라진다 (바로 덮어 적게) */
  const selectWord = (w: string | undefined) => {
    const el = contentRef.current;
    const i = w && el ? el.value.indexOf(w) : -1;
    if (!el || !w || i < 0) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(i, i + w.length);
  };
  // 상품 "메뉴판"(따로 만드는 화면)은 "메뉴판·가격표" 상황에서만 (상황과 상품이 겹치지 않게 하나로, P-013 묶음 D)
  const menuHere = Boolean(sit?.id.endsWith("-price"));
  /**
   * 상황 고르기: 접고 · 어울리는 상품 하나를 골라 두고(직접 고른 적 없으면, 잠긴 상품이면 포스터) · 알릴 내용에 예시를 넣는다(비었거나 예전 예시 그대로일 때만 — 첫 화면에서 적어 온 글·손님이 쓴 글은 덮지 않음).
   * 예시가 없는(또는 미리 넣지 않는) 상황으로 바꾸면 손대지 않은 예전 예시는 비운다 (다른 상황의 예시가 홍보물에 들어가지 않게, P-014)
   */
  const pickSituation = (x: Situation, on: boolean) => {
    const before = sit ? prefillOf(sit) : "";
    const fill = prefillOf(x);
    const canFill = !on && (!p.brief.content.trim() || p.brief.content === before);
    p.onBrief({ situation: on ? "" : x.id, ...(canFill ? { content: fill } : {}) });
    fold("situation", !on);
    if (on) return;
    p.onPurpose(x.purpose);
    if (!goodsTouched) {
      const rec = situationGoods(x.id);
      p.onSize(p.sizeLock(rec) ? "a2" : rec);
    }
    fold("goods", true);
  };
  // 고른 업종 = 맨 위 칩 하나 (예전 = "어떤 가게인가요?" 한 줄 묶음 + 바꾸기). 고르는 칩이라 알약 (DESIGN.md 칩)
  const industryChip =
    !p.personal && folded.industry && tile && !bad("업종") ? (
      <button
        type="button"
        onClick={() => fold("industry", false)}
        aria-label={`업종 ${tile.label} 바꾸기`}
        className="press inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white pl-1.5 pr-3.5 text-sm font-semibold text-ink hover:border-ink"
      >
        <Img src={`/create/kinds/${tile.img}.webp`} className="h-7 w-7 shrink-0 rounded-full object-cover" />
        {tile.label}
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden>
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>
    ) : null;
  // 사진 칸 조각 (P-013 점검: 사장님 사진이 "더 넣기" 안 2화면 아래에 숨어 있었음 → 넣을 사진은 "무엇을 알릴까요?" 바로 아래, 메뉴판·전단 사진과 "사진으로 내용 채우기"는 더 넣기)
  const ownPhotoGroup = (
    <PhotoGroup title={person ? "소개할 분 사진" : `${goodName}에 넣을 사진`} items={p.photos} max={3} onAdd={() => photoRef.current?.click()} onRemove={(i) => {
      URL.revokeObjectURL(p.photos[i]);
      p.onPhotos(p.photos.filter((_, j) => j !== i));
    }} />
  );
  const docPhotoGroup = <PhotoGroup title="메뉴판·가격표·전단" items={p.docs} max={3} onAdd={() => docRef.current?.click()} onRemove={p.onRemoveDoc} />;
  // 사진 편집기 (2026-11-20 P-030). 사람 소개면 사진 속 인물을 다시 그리지 않게 스튜디오 사진은 뺌. 사진을 넣어야 보인다
  const photoTools = (
    <PhotoTools photos={p.photos} account={p.account ?? null} onLogin={p.onLogin} noRedraw={person} onReplace={(i, src) => {
      URL.revokeObjectURL(p.photos[i]);
      p.onPhotos(p.photos.map((x, j) => (j === i ? src : x)));
    }} />
  );
  const fillRow = (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={p.onFill}
        disabled={p.filling || p.photos.length + p.docs.length === 0}
        className="press inline-flex h-10 items-center gap-2 rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        {p.filling && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-ink" aria-hidden />}
        사진으로 내용 채우기
      </button>
      {p.fillMsg && (
        <p className="text-sm text-danger" role="alert">
          {p.fillMsg}
        </p>
      )}
    </div>
  );
  // 파일 고르기 칸은 늘 하나씩 (사진 칸이 더 넣기에 접혀 있어도 버튼이 동작하게)
  const fileInputs = (
    <>
      <input ref={photoRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addPhotos(e.target.files)} />
      <input ref={docRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => p.onDocs(e.target.files)} />
    </>
  );
  // 사람 소개(사진 꼭 필요)는 예전처럼 한 묶음
  const photoRow = (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {ownPhotoGroup}
        {docPhotoGroup}
      </div>
      {photoTools}
      {fillRow}
    </>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // 1단계: "다른 것으로"로 상품 칸을 펴 둔 채 "다음"이면 골라 둔 상품으로 다시 접기 (상황 먼저, P-013 묶음 D)
        if (p.step === 1 && !p.personal && sit && !folded.goods) return fold("goods", true);
        // 2단계: 예시의 바꿀 낱말을 하나도 안 고쳤으면 한 번만 그 칸을 짚는다 (예시 그대로 홍보물이 나가지 않게, 두 번째는 그대로 만든다)
        if (p.step === 2 && untouchedFill && !nudged) {
          setNudged(true);
          contentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          selectWord(fill.words[0]);
          return;
        }
        p.onSubmit();
      }}
      noValidate
    >
      <div className="mb-8">
        <StepBar now={p.step} total={isFullSize(p.size) ? 3 : 2} />
      </div>
      {p.step === 1 ? (
        <>
          {/* 맨 위 한 줄: 가게 ↔ 개인 (2026-11-24 사용자: 가게 = 업종 칸 · 상황 · 상품, 개인 = 블로그 포스팅 사진 · 웹 배너 · 온라인 홍보물)
              + 고른 업종 칩 (P-012 묶음 3: 업종은 가입 질문에서 대부분 정해져 큰 묶음 대신 칩 하나, 누르면 업종 칸이 다시 열림) */}
          {(p.onMode || industryChip) && (
            <div className="mb-8 flex flex-wrap items-center gap-3">
              {p.onMode && (
                <div className="inline-flex gap-1 rounded-btn border border-line p-1" role="radiogroup" aria-label="만드는 사람">
                  {([[false, "가게"], [true, "개인"]] as const).map(([v, label]) => (
                    <button key={label} type="button" role="radio" aria-checked={Boolean(p.personal) === v} onClick={() => p.onMode?.(v)} className={`press h-10 rounded-btn px-6 text-sm font-semibold ${Boolean(p.personal) === v ? "bg-ink text-white" : "text-body hover:bg-subtle"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {industryChip}
            </div>
          )}

          {p.personal ? (
            folded.goods ? (
              <Picked part="goods" title="무엇을 만들까요?" value={goodValue} onChange={() => fold("goods", false)}>
                {snsRatio}
              </Picked>
            ) : (
              <Row part="goods" title="무엇을 만들까요?" required big>
                <div className={GOODS_GRID} role="group" aria-label="만들 것">
                  {PERSONAL_GOODS.map((x) => {
                    const g = GOODS.find((y) => y.id === x.id);
                    return g ? goodCard(g, x.name, x.spec) : null;
                  })}
                </div>
              </Row>
            )
          ) : (
            <>
              {industryChip ? null : (
                <Row part="industry" title="어떤 가게인가요?" required big error={bad("업종")}>
                  {/* 열린 업종만 크게 (2026-11-25 P-002 측정: 9칸 중 6칸이 닫힌 칸으로 같은 크기로 섞여 열린 3개를 찾는 데 눈이 감). 닫힌 업종은 아래 한 줄 */}
                  <div className="grid max-w-[520px] grid-cols-3 gap-3" role="group" aria-label="업종">
                    {openTiles.map((i) => {
                      const on = (i.members as readonly string[]).includes(p.brief.industry);
                      return (
                        <button
                          key={i.key}
                          type="button"
                          onClick={() => {
                            p.onBrief({ industry: i.id, ...(situationById(p.brief.situation)?.industry === i.id ? {} : { situation: "" }) });
                            fold("industry", true);
                          }}
                          aria-pressed={on}
                          className="group min-w-0 self-start text-center"
                        >
                          <span className={`relative block aspect-square overflow-hidden rounded-card border-2 transition-colors duration-150 ${on ? "border-ink bg-white" : bad("업종") ? "border-danger/40 bg-subtle" : "border-transparent bg-subtle group-hover:border-line"}`}>
                            <Img src={`/create/kinds/${i.img}.webp`} className="h-full w-full object-cover" />
                            {on && <Check small className="absolute right-1.5 top-1.5" />}
                          </span>
                          <span className={`mt-2 block break-keep text-sm leading-snug ${on ? "font-semibold text-ink" : "font-normal text-body"}`}>{i.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {/* 닫힌 업종 한 줄 (2026-11-27 카피·디자인 기준집: 예전 "업데이트 예정" · "추후 업데이트" 두 줄 → "준비 중인 업종") */}
                  {soonTiles.length > 0 && (
                    <p className="mt-5 break-keep text-sm text-muted">
                      <span className="mr-1.5 font-semibold text-body">{INDUSTRY_SOON_LABEL}</span>
                      {soonTiles.map((i) => i.label).join(", ")}
                    </p>
                  )}
                </Row>
              )}

              {/* 어떤 홍보 = 업종별 상황 (2026-11-20 사용자 "사장님의 니즈에 맞게", docs/agents/situations.md).
                  2026-11-26 대표 승인 "상황 먼저" (P-013 묶음 D, create-flow-audit 4-2): 업종 → 상황 → 어울리는 상품 하나가 골라져 있음. 이번 달 추천이 위 */}
              {p.brief.industry &&
                (folded.situation && sit ? (
                  <Picked
                    part="situation"
                    title="어떤 홍보인가요?"
                    value={
                      <span className="min-w-0">
                        <span className="block break-keep text-base font-semibold text-ink">{sit.label}</span>
                        {situationLine(sit) && <span className="block truncate text-sm text-muted">{situationLine(sit)}</span>}
                      </span>
                    }
                    onChange={() => fold("situation", false)}
                  />
                ) : (
                  <Row part="situation" title="어떤 홍보인가요?" big>
                    {/* 휴대폰은 한 줄에 하나 (같은 측정: 2칸에 글이 3~4줄로 끊겨 읽기 힘들었음) */}
                    <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3" role="group" aria-label="홍보">
                      {thumbs.map(({ s: x }) => {
                        const on = p.brief.situation === x.id;
                        const why = picks.find((k) => k.id === x.id)?.why;
                        return (
                          <button
                            key={x.id}
                            type="button"
                            onClick={() => pickSituation(x, on)}
                            aria-pressed={on}
                            className={`relative flex items-center gap-3 rounded-btn text-left transition-colors duration-150 ${on ? "border-2 border-ink px-[11px] py-[9px]" : "border border-line px-3 py-2.5 hover:border-ink"}`}
                          >
                            {/* 상황 카드는 그림 대신 무엇이 크게 들어가는지 아이콘 (2026-11-22 사용자 결정 8 ②) */}
                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${on ? "bg-ink text-white" : "bg-subtle text-body"}`}>
                              <Icon name={HERO_ICON[x.hero]} />
                            </span>
                            <span className="min-w-0 flex-1 pr-6">
                              {/* 이번 달 만들 것 (해자 2) */}
                              {why && <span className="block text-xs font-semibold text-brand-700">{`${month}월 · ${why}`}</span>}
                              <span className="block break-keep text-base font-semibold leading-snug text-ink">{x.label}</span>
                              {situationLine(x) && <span className="block break-keep text-sm text-muted">{situationLine(x)}</span>}
                            </span>
                            {on && <Check small className="absolute right-3 top-1/2 -translate-y-1/2" />}
                          </button>
                        );
                      })}
                    </div>
                  </Row>
                ))}

              {/* 이렇게 만들어요 = 상황에 어울리는 상품 하나 (쓰이는 틀 표지). "다른 것으로"를 누르면 상품 칸 격자 */}
              {p.brief.industry &&
                sit &&
                (folded.goods ? (
                  <section data-part="goods" className="scroll-mt-20 border-t border-line-soft py-7 2xl:grid 2xl:grid-cols-[140px_1fr] 2xl:gap-8">
                    <h2 className="text-lg font-bold text-ink">이렇게 만들어요</h2>
                    <div className="min-w-0">
                      <div className="mt-4 flex items-start gap-4 2xl:mt-0">
                        <span className="relative flex aspect-[4/5] w-[42%] max-w-[180px] shrink-0 items-center justify-center overflow-hidden rounded-card bg-subtle">
                          {(p.brief.industry && good.imgFor?.[p.brief.industry]) || good.img}
                        </span>
                        <div className="min-w-0 pt-1">
                          <p className="break-keep text-base font-semibold text-ink">{goodName}</p>
                          <p className="break-keep text-sm tabular-nums text-muted">{goodSpec}</p>
                          <button type="button" onClick={() => fold("goods", false)} className="press mt-3 inline-flex h-10 items-center gap-1.5 rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink">
                            다른 것으로
                            <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden>
                              <path d="M5 8l5 5 5-5" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      {snsRatio}
                    </div>
                  </section>
                ) : (
                  <Row part="goods" title="무엇을 만들까요?" big>
                    <div className={GOODS_GRID} role="group" aria-label="만들 것">
                      {GOODS.filter((g) => !g.hideFor?.includes(p.brief.industry) && !isSoon(g) && (g.id !== "menu" || menuHere)).map((g) => goodCard(g))}
                    </div>
                    {soonGoods.length > 0 && (
                      <p className="mt-5 text-sm text-muted">
                        <span className="mr-1.5 font-semibold text-body">{GOODS_SOON_LABEL}</span>
                        {soonGoods.map((g) => g.name).join(", ")}
                      </p>
                    )}
                  </Row>
                ))}
            </>
          )}
        </>
      ) : (
        <>
          {/* 1단계에서 고른 것 + 바꾸기 (2026-11-25 P-002: 작은 "‹ 글씨"는 되돌아가는 길로 잘 안 보였음) */}
          <div className="mb-6 flex items-center justify-between gap-3 rounded-card bg-subtle px-4 py-3">
            <p className="min-w-0 break-keep text-sm font-semibold text-ink">{summary}</p>
            <button type="button" onClick={() => p.onStep(1)} className="press h-10 shrink-0 rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink">
              바꾸기
            </button>
          </div>

          {/* 고른 상황에만 있는 칸 (디자이너 소개 = 이름·경력·잘하는 시술, 휴무 = 쉬는 날 …) */}
          {sit && form.extras.length > 0 && (
            <Row title={sit.label} required={needExtra} error={form.extras.some((x) => bad(x.label))}>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
                {form.extras.map((x) => {
                  const v = p.brief.extra[x.key] ?? "";
                  const err = bad(x.label);
                  return (
                    <div key={x.key} className={x.lines ? "sm:col-span-2" : undefined}>
                      <Label text={`${x.label}${x.required ? " *" : ""}`} error={err}>
                        {x.lines ? (
                          <textarea value={v} maxLength={200} rows={x.lines} onChange={(e) => setExtra(x.key, e.target.value.split(/\r?\n/).slice(0, x.lines).join("\n"))} placeholder={x.placeholder} aria-label={x.label} aria-invalid={err} className={AREA} />
                        ) : (
                          <input className={INPUT} value={v} maxLength={60} onChange={(e) => setExtra(x.key, e.target.value)} placeholder={x.placeholder} aria-label={x.label} aria-invalid={err} />
                        )}
                      </Label>
                    </div>
                  );
                })}
              </div>
            </Row>
          )}

          <Row title={nameLabel} required error={bad("가게 이름")} count={`${p.shop.name.length}/40`}>
            <input className={INPUT} value={p.shop.name} maxLength={40} onChange={(e) => p.onShop({ name: e.target.value })} placeholder={p.personal ? "예) 김지은 · 활동명" : `예) ${ex.name}`} aria-label={nameLabel} aria-invalid={bad("가게 이름")} />
          </Row>

          <Row title={needExtra ? "더 알릴 내용이 있나요?" : "무엇을 알릴까요?"} required={!needExtra} optional={needExtra} error={bad("알릴 내용")} count={`${p.brief.content.length}/${CONTENT_MAX}`}>
            <textarea
              ref={contentRef}
              value={p.brief.content}
              maxLength={CONTENT_MAX}
              onChange={(e) => p.onBrief({ content: e.target.value })}
              rows={4}
              // 자리 글 = 1단계에서 고른 상황의 예시 (P-013 점검: 업종 공통 예시라 "신메뉴 출시"를 골라도 "얼큰 순두부 정식"이 보였음).
              // 예시를 비운 상황(배달·가격표·시간표·이전)은 자리 글도 없음 — 업종 공통 예시(신메뉴)가 엉뚱하게 보였음 (P-014 다음 묶음)
              placeholder={fill.text ? `예) ${fill.text}` : inExamples(sit?.id) ? undefined : ex.content}
              aria-label="알릴 내용"
              aria-invalid={bad("알릴 내용") || (nudged && untouchedFill)}
              className="w-full resize-y rounded-btn border border-line bg-white px-4 py-3 text-base leading-relaxed outline-none placeholder:text-faint focus:border-2 focus:border-ink aria-[invalid=true]:border-danger"
            />
            {/* 바꿀 낱말 (메뉴 · 가격 · 날짜): 아직 칸에 남아 있는 것만 칩으로, 누르면 그 부분만 골라짐 (안내 문장 없음) */}
            {leftWords.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="바꿀 낱말">
                {leftWords.map((w) => (
                  <button key={w} type="button" onClick={() => selectWord(w)} className="press inline-flex h-10 items-center rounded-full border border-dashed border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink">
                    {w}
                  </button>
                ))}
              </div>
            )}
          </Row>

          {/* 넣을 사진은 알릴 내용 바로 아래 (P-013). 사람 소개는 아래 필수 사진 묶음으로 */}
          {!person && (
            <Row title="사진" optional count={`${p.photos.length}/3`}>
              <div className="grid gap-3 sm:grid-cols-2">{ownPhotoGroup}</div>
              {photoTools}
            </Row>
          )}

          {form.menus && (
            <Row title={form.menus} count={`${p.shop.menus.filter((m) => m.name.trim()).length}/8`}>
              <div className="space-y-2">
                {p.shop.menus.map((m, i) => (
                  <div key={i} className="flex gap-2">
                    <input className={`${INPUT} min-w-0 flex-1`} value={m.name} onChange={(e) => setMenu(i, { name: e.target.value })} placeholder={`예) ${ex.menuName}`} aria-label={`메뉴 ${i + 1} 이름`} />
                    <input className={`${INPUT} !w-32 shrink-0 sm:!w-40`} value={m.price} onChange={(e) => setMenu(i, { price: e.target.value })} placeholder={ex.menuPrice} inputMode="numeric" aria-label={`메뉴 ${i + 1} 가격`} />
                    {p.shop.menus.length > 1 && (
                      <button type="button" onClick={() => p.onShop({ menus: p.shop.menus.filter((_, j) => j !== i) })} className="press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-btn text-ink hover:text-body" aria-label="이 줄 지우기">
                        <CloseMark size={26} />
                      </button>
                    )}
                  </div>
                ))}
                {p.shop.menus.length < 8 && (
                  <button type="button" onClick={() => p.onShop({ menus: [...p.shop.menus, { name: "", price: "" }] })} className="press h-10 rounded-btn px-1 text-sm font-semibold text-body hover:text-ink">
                    + 추가
                  </button>
                )}
              </div>
            </Row>
          )}

          {/* 사람 소개는 사진이 꼭 있어야 해서 접지 않는다 */}
          {person && (
            <Row title="사진" required error={bad("사진")} count={`${p.photos.length + p.docs.length}/6`}>
              {photoRow}
            </Row>
          )}

          {/* 혜택·기간은 접지 않는다 (2026-11-25 P-002 측정: 점심 할인 포스터의 핵심인 할인 칸이 "더 넣기" 안에 숨어 있었음) */}
          {form.offer && (
            <Row title="혜택과 기간" optional>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
                <Label text="혜택">
                  <input className={INPUT} value={p.shop.benefit} maxLength={60} onChange={(e) => p.onShop({ benefit: e.target.value })} placeholder={ex.benefit ? `예) ${ex.benefit}` : undefined} aria-label="혜택" />
                </Label>
                <Label text="기간">
                  <input className={INPUT} value={p.shop.period} maxLength={40} onChange={(e) => p.onShop({ period: e.target.value })} placeholder={`예) ${ex.period}`} aria-label="기간" />
                </Label>
              </div>
            </Row>
          )}

          {fileInputs}
          {/* 나머지는 접어 둔다 (2026-11-25 컨설팅 "필요할 때 연다") */}
          <section className="border-t border-line-soft py-5">
            <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="press flex h-12 w-full items-center justify-between rounded-btn border border-line bg-white px-4 text-left text-sm font-semibold text-body hover:border-ink">
              <span className="truncate">더 넣기</span>
              <span className={`ml-3 text-lg leading-none text-muted transition-transform duration-200 ease-out ${more ? "rotate-45" : ""}`} aria-hidden>
                +
              </span>
            </button>
          </section>
          {more && (
            <>
              <Row title="전화·주소" optional>
                <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
                  <Label text="전화">
                    <input className={INPUT} value={p.shop.phone} maxLength={30} onChange={(e) => p.onShop({ phone: e.target.value })} placeholder="예) 02-123-4567" inputMode="tel" aria-label="전화" />
                  </Label>
                  <Label text="주소">
                    <input className={INPUT} value={p.brief.address} maxLength={80} onChange={(e) => p.onBrief({ address: e.target.value })} placeholder="예) 강남구 테헤란로 12, 2층" aria-label="주소" />
                  </Label>
                </div>
              </Row>
              {!person && (
                <Row title="메뉴판·가격표·전단" optional count={`${p.docs.length}/3`}>
                  <div className="grid gap-3 sm:grid-cols-2">{docPhotoGroup}</div>
                  {fillRow}
                </Row>
              )}
              <Row title="크게 그릴 것" optional count={`${p.brief.model.length}/${MODEL_MAX}`}>
                <input className={INPUT} value={p.brief.model} maxLength={MODEL_MAX} onChange={(e) => p.onBrief({ model: e.target.value })} placeholder={`예) ${ex.model}`} aria-label="크게 그릴 것" />
              </Row>
              {/* 디자인: 상황에 맞춰 고르고, 원하는 사람만 "직접 선택" (2026-11-20) */}
              {isFullSize(p.size) && (
                <Row title="어떤 느낌으로 만들까요?" optional count={showLooks ? `${p.brief.looks.length}/${maxLooks}` : undefined}>
                  {!showLooks ? (
                    <div className="space-y-3">
                      {/* 분위기 단어 (2026-11-22 결정 14 ③): 기법 이름 대신 느낌으로. 의료는 의료 디자인만이라 단어 없음 */}
                      {!medical && (
                        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="느낌">
                          {[{ id: null, name: "추천 디자인" }, ...MOODS].map((m) => {
                            const on = mood === m.id;
                            return (
                              <button
                                key={m.id ?? "auto"}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => p.onBrief({ looks: m.id ? moodLooks(m.id, p.brief.industry, sit).slice(0, maxLooks) : [] })}
                                className={`press h-10 rounded-full border px-4 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-body hover:border-ink"}`}
                              >
                                {m.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <p className="text-sm text-muted">{briefLooks(p.brief.looks, maxLooks, p.brief.industry, sit).map((l) => LOOK_INFO[l].name).join(" · ")}</p>
                        <button type="button" onClick={() => setLookOpen(true)} className="press h-10 rounded-btn px-2 text-sm font-semibold text-body underline underline-offset-4 hover:text-ink">
                          직접 선택
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4" role="group" aria-label="디자인">
                      {lookChoices(p.brief.industry, sit).map((id) => {
                        const on = p.brief.looks.includes(id);
                        return (
                          <button key={id} type="button" onClick={() => toggleLook(id)} aria-pressed={on} className="group text-left">
                            <span className={`relative block overflow-hidden rounded-card bg-subtle ${on ? "ring-2 ring-ink ring-offset-2" : "ring-1 ring-line group-hover:ring-ink"}`}>
                              {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 기법 레퍼런스 (가짜 가게) */}
                              {lookImage(id, p.brief.industry) ? <img src={lookImage(id, p.brief.industry) ?? ""} alt="" width={536} height={665} loading="lazy" className="block aspect-[4/5] w-full object-cover" /> : <LookSketch look={id} />}
                              {on && <Check small className="absolute right-2.5 top-2.5" />}
                            </span>
                            <span className={`mt-2 block text-sm ${on ? "font-semibold text-ink" : "font-normal text-body"}`}>{LOOK_INFO[id].name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </Row>
              )}
              {/* 세부 설정(사진 느낌·색·말투…)은 예전 방식(전단지·X배너·현수막)에만 */}
              {!isFullSize(p.size) && (
                <Row title="세부 설정" optional>
                  <button type="button" onClick={p.onToggleOptions} aria-expanded={p.optionsOpen} className="press flex h-12 w-full items-center justify-between rounded-btn border border-line bg-white px-4 text-left text-sm text-body hover:border-ink">
                    <span className="truncate">사진 느낌 · 주 색 · 손님층 · 말투 · 글자 크기 · 장식</span>
                    <span className={`ml-3 text-lg leading-none text-muted transition-transform duration-200 ease-out ${p.optionsOpen ? "rotate-45" : ""}`} aria-hidden>
                      +
                    </span>
                  </button>
                  {p.optionsOpen && <div className="mt-3">{p.options}</div>}
                </Row>
              )}
            </>
          )}
        </>
      )}

      {/* 아래 고정 주문 띠: 고른 내용 · 크레딧 · 다음/만들기 (주황은 이 버튼 하나).
          휴대폰은 늘 화면 바닥 (P-012 C: sticky 는 내용이 짧으면 내용 바로 밑에 떠 있었음). 띠에 가리는 자리는 AutoCreate 의 아래 여백(pt-14 · pb-24)이 받음 */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:sticky md:-mx-5 md:py-4 xl:hidden">
        {p.missing.length > 0 && (
          <p className="mb-2 text-sm text-danger" role="alert">
            {withJosa(p.missing.map(shown).join(" · "), "을/를")} 채워 주세요
          </p>
        )}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            {/* 상품을 고르기 전에는 미리 골라 둔 "포스터"를 보이지 않는다 (P-013 점검: 업종을 묻는 첫 화면부터 띠에 포스터가 보여 헷갈렸음) */}
            <p className="truncate text-base font-semibold text-ink">
              {goodsChosen ? (
                <>
                  {goodName} <span className="hidden font-semibold tabular-nums sm:inline">{goodSpec}</span>
                </>
              ) : (
                industry
              )}
            </p>
            {/* 1단계 = 고른 업종·홍보, 2단계 = "만들기"로 무엇이 한 번 줄어드는지 (P-003 M10: "다음"은 쓰지 않는데 650크레딧이 보였음 · 단위는 이용 횟수) */}
            <p className="truncate text-sm text-muted">{p.step === 2 && p.useLabel ? p.useLabel : [goodsChosen ? industry : null, purpose].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-4 sm:gap-5">
            <button
              type="submit"
              // 업종을 고르기 전에는 "다음"을 누를 수 없다 (P-013 점검: 눌리고 나서 오류가 났음)
              disabled={(p.step === 2 && p.locked) || needIndustry}
              aria-busy={p.busy}
              aria-label={p.busy ? "만드는 중인 결과 보기" : undefined}
              className="press inline-flex h-12 items-center justify-center gap-2 rounded-btn bg-brand-700 px-7 text-base font-bold text-white hover:bg-brand-800 active:bg-brand-900 disabled:cursor-not-allowed disabled:bg-brand-300 sm:px-11"
            >
              {p.busy && <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
              {p.busy ? "제작 중" : p.step === 1 ? "다음" : "만들기"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

/**
 * 1단계에서 고른 묶음 한 줄: 무엇을 골랐는지 + "바꾸기" (2026-11-25 P-002 "고른 값이 보이고 바꿀 수 있게").
 * children = 접힌 뒤에도 바로 고칠 작은 선택 (인스타 피드 비율)
 */
function Picked({ part, title, value, onChange, children }: { part: Part; title: string; value: ReactNode; onChange: () => void; children?: ReactNode }) {
  return (
    <section data-part={part} className="scroll-mt-20 border-t border-line-soft py-5 first:border-t-0 first:pt-0 2xl:grid 2xl:grid-cols-[140px_1fr] 2xl:gap-8">
      <h2 className="text-sm font-semibold text-muted 2xl:pt-3">{title}</h2>
      <div className="min-w-0">
        <div className="mt-2 flex items-center justify-between gap-3 2xl:mt-0">
          <div className="flex min-w-0 items-center gap-3">{value}</div>
          <button type="button" onClick={onChange} className="press h-10 shrink-0 rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink">
            바꾸기
          </button>
        </div>
        {children}
      </div>
    </section>
  );
}

/** 한 줄: 왼쪽 항목 이름, 오른쪽 선택지 (넓은 화면). 좁은 화면은 이름이 위 */
// big = 1단계에서 지금 고르는 묶음의 질문: 휴대폰·태블릿은 큰 질문 하나 32/700 (P-012 묶음 3), 넓은 화면(xl, 묶음을 다 펼쳐 보여 줌)은 20
function Row({ part, title, required, optional, error, count, big, className = "", children }: { part?: Part; title: string; required?: boolean; optional?: boolean; error?: boolean; count?: string; big?: boolean; className?: string; children: ReactNode }) {
  return (
    // data-missing: 만들기를 눌렀을 때 첫 빠진 칸으로 옮겨 가는 표시 (AutoCreate submit, 2026-11-25 컨설팅)
    <section data-part={part} data-missing={error ? "" : undefined} className={`grid scroll-mt-20 gap-4 border-t border-line-soft py-7 first:border-t-0 first:pt-0 2xl:grid-cols-[140px_1fr] 2xl:gap-8 2xl:py-8 2xl:first:pt-0 ${className}`}>
      <div className="flex items-baseline justify-between gap-2 2xl:block">
        {/* 묶음 제목 20/700 (P-012 G: 16 이면 입력칸 글자와 같아 위계가 약했음) */}
        <h2 className={`${big ? "text-2xl xl:text-lg" : "text-lg"} font-bold ${error ? "text-danger" : "text-ink"}`}>
          {title}
          {required && <span className="ml-0.5 text-muted">*</span>}
          {optional && <span className="ml-1.5 text-xs font-normal text-muted"> (선택)</span>}
        </h2>
        {count && <p className="text-xs tabular-nums text-faint 2xl:mt-1">{count}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Label({ text, count, error, children }: { text: string; count?: string; error?: boolean; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className={`text-sm ${error ? "text-danger" : "text-muted"}`}>{text}</span>
        {count && <span className="text-xs tabular-nums text-faint">{count}</span>}
      </div>
      {children}
    </div>
  );
}

function Check({ small = false, className = "" }: { small?: boolean; className?: string }) {
  return (
    <span className={`flex items-center justify-center rounded-full bg-ink text-white ${small ? "h-5 w-5" : "h-6 w-6"} ${className}`} aria-hidden>
      <svg width={small ? 11 : 13} height={small ? 11 : 13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** 두 장을 살짝 기울여 겹친 상품 칸 그림 (전단지 등) */
function Pair({ a, b }: { a: string; b: string }) {
  return (
    <>
      <Img src={a} className={`absolute h-[64%] w-auto -translate-x-[16%] translate-y-[6%] ${shot}`} />
      <Img src={b} className={`absolute h-[64%] w-auto translate-x-[16%] -translate-y-[6%] ${shot}`} />
    </>
  );
}

/*
 * 상품 칸 표지 = "쓰이는 모습" 틀 (P-013 점검 4-3 A안, 그림 0장): 지금 업종 예시 그림을 화면 코드로 벽·휴대폰·브라우저 틀에 넣는다.
 * 무엇이 나오는지(우리 결과물)와 어디에 쓰는지(벽·휴대폰·노트북)를 한 칸에. 틀은 모두 ink·line 무채색, 기울이지 않음.
 */
/** 포스터 = 벽에 붙인 종이 (위 가운데 테이프 한 줄) */
function OnWall({ src }: { src: string }) {
  return (
    <span className="relative block h-[82%]">
      <Img src={src} className={`h-full w-auto ${shot}`} />
      <span className="absolute -top-1.5 left-1/2 h-3 w-10 -translate-x-1/2 border border-line-soft bg-white/80" aria-hidden />
    </span>
  );
}

/** 인스타 피드 · 블로그 = 휴대폰 화면 (아래는 칸 밖으로 잘림). feed = 프로필 줄 + 정사각 그림 + 아이콘 줄, blog = 글 줄 + 그림 + 글 줄 */
function InPhone({ src, blog = false }: { src: string; blog?: boolean }) {
  const line = (w: string) => <span className={`block h-1.5 rounded-full bg-line ${w}`} />;
  return (
    <span className="absolute left-1/2 top-[7%] block w-[72%] -translate-x-1/2 overflow-hidden rounded-panel border-4 border-ink bg-white">
      {blog ? (
        <span className="block space-y-1.5 px-2.5 pb-2 pt-3">
          {line("w-4/5 bg-ink/70")}
          {line("w-full")}
          {line("w-3/4")}
        </span>
      ) : (
        <span className="flex items-center gap-1.5 px-2 py-1.5">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-line" />
          {line("w-10")}
        </span>
      )}
      <Img src={src} className={`block w-full object-cover ${blog ? "aspect-[4/3]" : "aspect-square"}`} />
      {blog ? (
        <span className="block space-y-1.5 px-2.5 pb-10 pt-2">
          {line("w-full")}
          {line("w-5/6")}
          {line("w-2/3")}
        </span>
      ) : (
        <span className="flex gap-2 px-2 pb-10 pt-1.5 text-ink" aria-hidden>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z" /></svg>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" /></svg>
        </span>
      )}
    </span>
  );
}

/** 웹 광고배너 = 브라우저 창 (위 점 세 개 막대 + 배너 + 아래 글 줄) */
function InBrowser({ src }: { src: string }) {
  return (
    <span className="block w-[92%] overflow-hidden rounded-btn border border-line bg-white shadow-object">
      <span className="flex items-center gap-1 border-b border-line-soft px-2 py-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-line" />
        <span className="h-1.5 w-1.5 rounded-full bg-line" />
        <span className="h-1.5 w-1.5 rounded-full bg-line" />
        <span className="ml-1.5 h-2 flex-1 rounded-full bg-subtle" />
      </span>
      <Img src={src} className="block w-full" />
      <span className="block space-y-1.5 p-2.5">
        <span className="block h-1.5 w-2/3 rounded-full bg-line-soft" />
        <span className="block h-1.5 w-1/2 rounded-full bg-line-soft" />
      </span>
    </span>
  );
}

function Img({ src, className }: { src: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 작은 예시 그림 (public 안 고정 파일)
  return <img src={src} alt="" className={className} loading="lazy" decoding="async" draggable={false} />;
}

function PhotoGroup({ title, items, max, onAdd, onRemove }: { title: string; items: string[]; max: number; onAdd: () => void; onRemove: (i: number) => void }) {
  return (
    <div className="rounded-card border border-line-soft bg-subtle p-3">
      <p className="text-sm text-body">{title}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((src, i) => (
          <li key={src.slice(-40) + i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 사진 미리보기 */}
            <img src={src} alt={`${title} ${i + 1}`} className="h-14 w-14 rounded-btn object-cover" />
            <button type="button" onClick={() => onRemove(i)} aria-label="이 사진 빼기" className="absolute -right-2.5 -top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-ink">
              <CloseMark size={24} className="rounded-full ring-2 ring-white" />
            </button>
          </li>
        ))}
        {items.length < max && (
          <li>
            <button type="button" onClick={onAdd} aria-label={`${title} 올리기`} className="press inline-flex h-14 w-14 items-center justify-center rounded-btn border border-dashed border-line bg-white text-muted hover:border-ink hover:text-ink">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="5" width="15" height="14" rx="2" />
                <circle cx="8.5" cy="10" r="1.5" />
                <path d="m18 15-4-4-8 8M19 2v6M16 5h6" />
              </svg>
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
