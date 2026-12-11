import { z } from "zod";

/**
 * 시안 바로 만들기의 입력 · 그림에 넣을 글 (순수 계산, 시험용으로 따로 둠).
 * 그림은 지금 엔진(fullRender "F 밑그림 없이")이 그리고, 넣은 글이 그림에 그대로 있는지 읽어서 대조한다.
 * 사장님은 확인 카드에서 아래 summary 한 줄(제목 · 가격까지)을 보고 누른다 — 가격을 두뇌가 지어내도 사장님 눈을 거친다.
 */
export const DRAFT_ASPECTS = ["4:5", "3:4", "1:1", "9:16"] as const;
export const DRAFT_ASPECT_LABEL: Record<(typeof DRAFT_ASPECTS)[number], string> = { "4:5": "인스타 게시물", "3:4": "포스터", "1:1": "정사각", "9:16": "스토리 · 세로" };
/** 가게 하나가 하루에 바로 만들 수 있는 시안 수 */
export const DRAFTS_PER_DAY = 3;

export const DraftInput = z.strictObject({
  title: z.string().trim().min(1).max(40).describe("시안 이름 (사장님 앱 시안 목록에 보임). 예: 겨울 커트 할인"),
  headline: z.string().trim().min(1).max(40).describe("그림의 큰 제목. 줄바꿈(\\n)으로 두 줄까지"),
  points: z.array(z.string().trim().min(1).max(30)).max(2).default([]).describe("특징 한 줄씩, 두 줄까지 (없으면 빈 목록)"),
  price: z.string().trim().max(14).default("").describe("판매가를 적은 그대로 (예: 15,000원). 사장님이 말했거나 가게 메뉴에 있는 값만"),
  was: z.string().trim().max(14).default("").describe("정가 (할인 전, 줄을 긋는다). 없으면 빈 글"),
  aspect: z.enum(DRAFT_ASPECTS).default("4:5").describe("4:5 인스타 게시물 · 3:4 포스터 · 1:1 정사각 · 9:16 스토리"),
  wish: z.string().trim().max(200).default("").describe("사장님이 말한 디자인 바람 그대로 (색 · 분위기). 없으면 빈 글"),
});
export type DraftSpec = z.infer<typeof DraftInput>;

/** 그림에 꼭 들어가야 하는 글 (이 순서로 대조) */
export function draftTexts(d: DraftSpec, shop: string): string[] {
  const head = d.headline
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2);
  return [...head, ...d.points, d.price, d.was, shop.trim()].filter(Boolean);
}

/** 확인 카드 한 줄: 무엇을 · 어떤 글로 · 어디용으로 */
export function draftSummary(d: DraftSpec): string {
  const words = [d.headline.replace(/\n/g, " "), ...d.points, d.was ? `${d.was} → ${d.price}` : d.price].filter(Boolean).join(" / ");
  return `시안 만들기 (${DRAFT_ASPECT_LABEL[d.aspect]}): ${words}`;
}
