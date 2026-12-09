import "server-only";
import type { SessionUser } from "@/lib/types";
import type { Client } from "@/lib/clients/clients";
import { clientOfOwner } from "@/lib/clients/store";
import { pickedClient } from "@/lib/clients/picked";

/** 사장님 앱에서 볼 가게: 사장님 = 이어진 가게, 관리자 = 이어진 가게가 없으면 고른 관리 가게 (미리 보기) */
export async function appClient(user: SessionUser): Promise<Client | null> {
  const own = await clientOfOwner(user.uid).catch(() => null);
  if (own || user.role !== "manager") return own;
  return pickedClient();
}
