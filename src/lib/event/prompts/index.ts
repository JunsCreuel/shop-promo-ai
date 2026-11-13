import type { Language } from "@/lib/locale/locales";
import * as ko from "./ko";

/** 언어별 지시문 (지금은 한국어 하나). 언어를 늘릴 때 같은 모양의 파일을 더하고 여기에 한 줄 더한다 */
export type PromptPack = typeof ko;
export const PROMPTS: Record<Language, PromptPack> = { ko };
