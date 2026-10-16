/**
 * 편집 화면(서버 page → 클라이언트 컴포넌트)으로 넘기는 값의 모양.
 * 가게 문서 전체를 넘기지 않고, 화면에 필요한 값만 골라 담는다 (메모·결제 정보 없음).
 */
import type { CopySource } from "@/lib/types";
import type { LandingSlotBlock } from "@/lib/templates/slots";
import type { SlotState } from "@/lib/templates/publicCopy";

export interface EditorSlot {
  slotId: string;
  label: string;
  maxChars: number;
  /** 후보 수 (AI 가 만드는 개수) */
  count: number;
  group: string;
  block: LandingSlotBlock;
  /** 지금 채택된 문구 (없으면 null) */
  adopted: { text: string; source: CopySource } | null;
  state: SlotState;
  /** 손님 페이지에서 숨겨지는지 (짝이 비었거나 블록이 모자라서) */
  hidden: boolean;
}

/** 칸 하나의 AI 후보 묶음 (P1 이나 P2 한 번의 결과) */
export interface CandidateSet {
  candidates: string[];
  generationId: string;
  /** P2: 원장님 요청 중 반영하지 못한 부분 */
  notApplied: string;
  /** P2: 원장님이 입력하면 좋은 정보 */
  missingInfo: string[];
}

export interface P1Info {
  generationId: string;
  createdAt: string;
  missingInfo: Array<{ slotId: string; needed: string }>;
  warnings: string[];
}

export type Actor = "owner" | "manager";

/** 화면 블록 이름 */
export const BLOCK_LABELS: Record<LandingSlotBlock, string> = {
  hero: "첫 화면",
  benefits: "장점 카드",
  recommend: "이런 분께 추천해요",
  menu: "메뉴 소개",
  event: "이벤트 소개",
  faq: "자주 묻는 질문",
  location: "오시는 길",
  closing: "마무리 한 줄",
};

/** 블록 안내 (숨겨지는 규칙 등) */
export const BLOCK_HELP: Partial<Record<LandingSlotBlock, string>> = {
  hero: "가게 페이지를 열면 가장 먼저 보이는 글이에요. 예약 버튼의 링크는 가게 정보에서 자동으로 연결돼요.",
  benefits: "제목과 설명이 짝이에요. 둘 다 채운 카드가 2개 이상이어야 손님 페이지에 보여요.",
  recommend: "2개 이상 채워야 손님 페이지에 보여요.",
  menu: "가격과 소요 시간은 가게 정보에서 자동으로 표시돼요. 여기는 소개 글만 써요.",
  event: "혜택·조건·기간은 가게 정보의 이벤트 내용이 그대로 옆에 표시돼요.",
  faq: "질문과 답이 짝이에요. 둘 다 채운 질문이 2개 이상이어야 손님 페이지에 보여요.",
  location: "주소·지도·영업시간·주차는 가게 정보에서 자동으로 표시돼요.",
};
