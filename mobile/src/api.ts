import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/** 서버 주소 · 열쇠 보관. 주소 값은 .env 의 EXPO_PUBLIC_API_URL (저장소에는 이름만) */
export const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1";
const KEY = "promo_app_token";

export async function loadToken(): Promise<string | null> {
  if (Platform.OS === "web") return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}
export async function saveToken(token: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (token) globalThis.localStorage?.setItem(KEY, token);
    else globalThis.localStorage?.removeItem(KEY);
    return;
  }
  if (token) await SecureStore.setItemAsync(KEY, token);
  else await SecureStore.deleteItemAsync(KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** /api/app/* 부르기. 실패하면 서버가 준 말(message)로 ApiError */
export async function api<T>(
  token: string | null,
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  body?: object,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }).catch(() => null);
  if (!res) throw new ApiError("인터넷 연결을 확인해 주세요.", 0);
  const data = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok || !data)
    throw new ApiError(data?.message ?? "잠시 뒤 다시 시도해 주세요.", res.status);
  return data;
}

export const proofUrl = (id: string, download = false) =>
  `${BASE}/api/app/proofs/${id}/image${download ? "?dl=1" : ""}`;
