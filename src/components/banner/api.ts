/**
 * 배너 화면에서 서버 API 를 부르는 도우미 (브라우저에서 씀).
 * - JSON 요청에는 꼭 Content-Type: application/json 을 붙인다 (없으면 서버가 415 로 거절 — CSRF 방지).
 * - 응답이 깨지거나 인터넷이 끊겨도 화면이 멈추지 않게 실패 모양으로 바꿔 돌려준다.
 */

import type { ClientBannerEntry } from "@/lib/banner/clientData";
import type { SaveBannerCopyRequest, SaveConditionsShortRequest } from "@/lib/banner/schemas";
import type { BannerSize } from "@/lib/types";
import type { BannerAiRequest, BannerAiResponse, SlotRequest, SlotResponse } from "@/lib/types/api";

const NETWORK_MESSAGE = "연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.";

async function postJson(url: string, body: unknown): Promise<{ status: number; json: unknown }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  } catch {
    return { status: 0, json: null };
  }
}

function isAiResult(value: unknown): value is { ok: boolean } {
  return typeof value === "object" && value !== null && "ok" in value;
}

/** AI 응답이 아닌 것(연결 끊김 등)을 AiResult 실패 모양으로 */
function aiFailure(status: number) {
  return {
    ok: false as const,
    reason: status === 401 ? ("unauthorized" as const) : ("internal_error" as const),
    message: status === 401 ? "다시 로그인해 주세요." : NETWORK_MESSAGE,
    remaining: null,
  };
}

/** POST /api/ai/banner — P3 배너 문구 (+ 조건이 길면 P3-1 제안) */
export async function requestBannerCopy(body: BannerAiRequest): Promise<BannerAiResponse> {
  const { status, json } = await postJson("/api/ai/banner", body);
  return isAiResult(json) ? (json as BannerAiResponse) : aiFailure(status);
}

/** POST /api/ai/slot — P2 배너 칸 하나 다시 만들기 */
export async function requestSlotCandidates(body: SlotRequest): Promise<SlotResponse> {
  const { status, json } = await postJson("/api/ai/slot", body);
  return isAiResult(json) ? (json as SlotResponse) : aiFailure(status);
}

type SaveResult<T> = ({ ok: true } & T) | { ok: false; message: string };

function saveFailure(json: unknown): { ok: false; message: string } {
  const message =
    typeof json === "object" && json !== null && "message" in json && typeof json.message === "string" ? json.message : NETWORK_MESSAGE;
  return { ok: false, message };
}

/** POST /api/banner/copy — 고른 문구 저장 */
export async function saveBannerCopy(body: SaveBannerCopyRequest): Promise<SaveResult<{ entry: ClientBannerEntry }>> {
  const { json } = await postJson("/api/banner/copy", body);
  if (isAiResult(json) && json.ok) return json as { ok: true; entry: ClientBannerEntry };
  return saveFailure(json);
}

/** POST /api/banner/conditions-short — 줄인 조건 줄 저장 */
export async function saveConditionsShort(
  body: SaveConditionsShortRequest,
): Promise<SaveResult<{ conditionsShort: Partial<Record<BannerSize, string>> }>> {
  const { json } = await postJson("/api/banner/conditions-short", body);
  if (isAiResult(json) && json.ok) return json as { ok: true; conditionsShort: Partial<Record<BannerSize, string>> };
  return saveFailure(json);
}
