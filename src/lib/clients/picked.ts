import "server-only";
import { cookies } from "next/headers";
import { type Client, CLIENT_COOKIE } from "./clients";
import { getClient } from "./store";

/** 관리자가 고른 가게 (쿠키). 없거나 지워졌으면 null */
export async function pickedClient(): Promise<Client | null> {
  const id = (await cookies()).get(CLIENT_COOKIE)?.value;
  return id ? getClient(id).catch(() => null) : null;
}
