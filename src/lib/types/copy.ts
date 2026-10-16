import { z } from "zod";

/**
 * 글 칸 설정 (랜딩·배너 공통). engine-prompts.md "랜딩 템플릿 글 칸" 의 칸 설정 필드 그대로다.
 * AI 요청(params.slots)에 이 모양 그대로 들어간다. 값이 빠지면 서버가 짐작하지 않고 설정 오류로 본다.
 */
export const copySlotConfigSchema = z.object({
  /** 칸 id. 예: "hero.headline", "menu.m1.intro", "title" */
  slotId: z.string().min(1),
  /** 화면에 보이는 칸 이름. 예: "첫 화면 큰 제목" */
  label: z.string().min(1),
  /** 칸의 역할 설명 (AI 에게 주는 안내) */
  guide: z.string(),
  /** 최대 글자 수 (공백·문장부호 포함, 그래핌 기준) */
  maxChars: z.number().int().positive(),
  /** 후보 수 */
  count: z.number().int().positive(),
  /** 짝이 되는 칸 묶음 이름 (없으면 빈 문자열). 예: "benefit1", "faq2" */
  group: z.string(),
  /** 템플릿이 그 칸 옆에 이벤트 조건을 표시하면 true (할인·혜택 단어 허용) */
  offerAllowed: z.boolean(),
});
export type CopySlotConfig = z.infer<typeof copySlotConfigSchema>;
