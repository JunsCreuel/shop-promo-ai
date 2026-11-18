import { INDUSTRIES } from "@/components/auto-banner/brief";
import type { CreditPlan } from "@/lib/credits/plans";

/**
 * 가입 후 질문 (2026-10-27 사용자 지시: 후커블 가입 설문을 참고해 PROMO 식으로).
 * 어떤 분(가게 사장님·개인, 2026-11-18 사용자 지시 "가게 사장님일 수도 있고 개인일 수도 있으니 선택 항목이 있으면 좋겠다") · 업종 · 가게 이름(개인은 이름·활동명) · 한 달에 필요한 양 · 알게 된 곳. 답은 onboarding/{uid} 에 두고
 * 만들기 양식에 업종·가게 이름을 미리 채우고, 필요한 양으로 요금제를 추천하고, 알게 된 곳은 관리자 통계에 쌓는다.
 */

export const WHOS = [
  { id: "owner", label: "가게 사장님", sub: "매장을 운영해요" },
  { id: "personal", label: "개인", sub: "프리랜서 · 1인 브랜드 · 개인 활동" },
] as const;
export type WhoId = (typeof WHOS)[number]["id"];

export const VOLUMES = [
  { id: "1", label: "1개 이하" },
  { id: "2-4", label: "2~4개" },
  { id: "5-10", label: "5~10개" },
  { id: "10+", label: "10개 이상" },
] as const;
export type VolumeId = (typeof VOLUMES)[number]["id"];

export const SOURCES = [
  { id: "naver", label: "네이버 검색" },
  { id: "google", label: "구글 검색" },
  { id: "instagram", label: "인스타그램" },
  { id: "youtube", label: "유튜브" },
  { id: "blog", label: "블로그·카페" },
  { id: "ai", label: "AI 챗봇", sub: "GPT · Claude 등" },
  { id: "friend", label: "지인 추천" },
  { id: "etc", label: "기타" },
] as const;
export type SourceId = (typeof SOURCES)[number]["id"];

export type Onboarding = { who: string; industry: string; shopName: string; volume: string; source: string; skipped: boolean };

export const WHO_IDS = WHOS.map((w) => w.id) as string[];
export const INDUSTRY_IDS = INDUSTRIES.map((i) => i.id) as string[];
export const VOLUME_IDS = VOLUMES.map((v) => v.id) as string[];
export const SOURCE_IDS = SOURCES.map((s) => s.id) as string[];

/** 추천 요금제: 스타터가 주력, 한 달 10개 이상이면 프로 (2026-11-18 요금제를 스타터·프로·울트라로 바꾸면서. 울트라는 문의라 추천하지 않음) */
export function recommendPlan(volume: string): Extract<CreditPlan, "starter" | "pro"> {
  return volume === "10+" ? "pro" : "starter";
}
