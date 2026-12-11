import { z } from "zod";

/**
 * AI 작업 번호 (docs/design/engine-prompts.md "프롬프트 목록").
 * P5 는 출력 모양이 달라서 P5.intro(소개글)와 P5.news(소식 글)로 나눈다.
 */
export const PROMPT_IDS = [
  "P1", // 랜딩페이지 문구 전체 생성
  "P2", // 칸 하나 다시 생성
  "P3", // 배너 문구 생성
  "P3-1", // 이벤트 조건 줄 줄이기
  "P4", // 인스타그램 게시물
  "P5.intro", // 네이버 플레이스 소개글·대표 키워드
  "P5.news", // 네이버 플레이스 소식 글
  "P6", // 이벤트 아이디어 제안
  "P7", // 월간 콘텐츠 계획
  "P8", // 월간 리포트
  "P9", // 공개 전 품질 검사
  "P10", // 리뷰 답글 초안
] as const;
export const promptIdSchema = z.enum(PROMPT_IDS);
export type PromptId = z.infer<typeof promptIdSchema>;

/** output_config.effort 값 */
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
export const effortSchema = z.enum(EFFORTS);
export type Effort = z.infer<typeof effortSchema>;

/**
 * 요금제 표(plans.ts)와 생성 횟수에서 쓰는 "기능 번호".
 * 프롬프트 목록 표의 행과 같다 (P5 는 하나로 센다).
 */
export const FEATURE_IDS = [
  "P1",
  "P2",
  "P3",
  "P3-1",
  "P4",
  "P5",
  "P6",
  "P7",
  "P8",
  "P9",
  "P10",
] as const;
export const featureIdSchema = z.enum(FEATURE_IDS);
export type FeatureId = z.infer<typeof featureIdSchema>;

/** 프롬프트 번호 → 기능 번호. 예: "P5.news" → "P5" */
export function featureOfPrompt(promptId: PromptId): FeatureId {
  if (promptId === "P5.intro" || promptId === "P5.news") return "P5";
  return promptId;
}
