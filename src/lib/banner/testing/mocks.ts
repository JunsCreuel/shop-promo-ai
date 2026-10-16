/**
 * 배너 API 테스트용 가짜 저장소·로그인 (vi.mock 과 같이 씀).
 * 실제 권한 확인 함수(guards.ts)는 그대로 돌고, 그 아래의 세션·Firestore 만 가짜로 바꾼다.
 */
import { vi } from "vitest";
import type { SessionUser } from "@/lib/types";

export const owner: SessionUser = { uid: "u1", role: "owner", name: "박지은", email: "o@example.com", phone: "", createdAt: "" };
export const otherOwner: SessionUser = { ...owner, uid: "u2", email: "o2@example.com" };
export const manager: SessionUser = { ...owner, uid: "m1", role: "manager" };

/** vi.mock 에 넘길 저장소 함수들 (각 테스트에서 mockResolvedValue 로 바꿈) */
export function dbMock() {
  return {
    getBannerEntry: vi.fn(),
    getBannersContent: vi.fn(),
    getGeneration: vi.fn(),
    getSubscription: vi.fn(),
    setBannerEntry: vi.fn(),
    updateShop: vi.fn(),
  };
}

/** 같은 사이트에서 보낸 JSON 요청 */
export function jsonRequest(url: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`http://localhost:3000${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", host: "localhost:3000", ...headers },
    body: JSON.stringify(body),
  });
}

export const activeSubscription = { status: "manual", currentPeriodEnd: null };
