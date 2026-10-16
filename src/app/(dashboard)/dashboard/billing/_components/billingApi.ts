import type { PlanId } from "@/lib/types";
import type { CheckoutStart, ConfirmStatus } from "@/lib/billing/clientTypes";

/**
 * 요금제·결제 화면 → /api/billing/* 부르기 (브라우저에서 씀).
 * 결과는 언제나 { ok: true, ... } 또는 { ok: false, code, message } 모양이다 (네트워크가 끊겨도 throw 하지 않음).
 * 금액은 보내지 않는다 — 서버가 요금제 설정에서 정한다.
 */

export interface BillingFailure {
  ok: false;
  code: string;
  message: string;
}
export type BillingResult<T> = ({ ok: true } & T) | BillingFailure;

const NETWORK_FAILURE: BillingFailure = { ok: false, code: "network", message: "인터넷 연결을 확인하고 다시 시도해 주세요." };

async function post<T>(url: string, payload: unknown): Promise<BillingResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    return NETWORK_FAILURE;
  }
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "ok" in body) return body as BillingResult<T>;
  } catch {
    // JSON 이 아닌 응답
  }
  return { ok: false, code: "internal_error", message: "잠시 후 다시 시도해 주세요." };
}

export function startCheckoutRequest(shopId: string, purpose: "subscribe" | "card", plan?: PlanId) {
  return post<{ checkout: CheckoutStart }>("/api/billing/checkout", { shopId, purpose, plan });
}

export function confirmCheckoutRequest(input: { shopId: string; checkoutId: string; customerKey?: string; authKey?: string }) {
  return post<{ status: ConfirmStatus; message: string }>("/api/billing/confirm", input);
}

export function changePlanRequest(shopId: string, plan: PlanId) {
  return post<{ message: string }>("/api/billing/plan", { shopId, plan });
}

export function cancelRequest(shopId: string) {
  return post<{ message: string }>("/api/billing/cancel", { shopId });
}

export function resumeRequest(shopId: string) {
  return post<{ message: string }>("/api/billing/resume", { shopId });
}
