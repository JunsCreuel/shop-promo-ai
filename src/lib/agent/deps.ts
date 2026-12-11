import "server-only";
import type { Client } from "@/lib/clients/clients";
import { shopFacts } from "@/lib/app/managerTalk";
import { isAiConfigured } from "@/lib/auto/analyze";
import { meterSummary, type Meter } from "@/lib/auto/costMeter";
import type { BrainDeps } from "./brain";
import { claudeModel, claudeSummarize, mockModel, mockSummarize } from "./model";
import { firestoreStore } from "./store";
import { AGENT_TOOLS } from "./tools";

/** 진짜 두뇌 재료: Firestore 기록 · 지금 도구 · 모델 (AI 키가 없으면 연습 모드). meter 는 부르는 쪽이 withMeter 로 감싼다 */
export function liveDeps(meter: Meter, role: string): BrainDeps {
  return {
    caller: role === "manager" ? "manager" : "owner",
    model: isAiConfigured() ? claudeModel : mockModel,
    summarize: isAiConfigured() ? claudeSummarize : mockSummarize,
    store: firestoreStore,
    tools: AGENT_TOOLS,
    facts: (c: Client) => shopFacts(c),
    spentWon: () => meterSummary(meter).won,
  };
}
