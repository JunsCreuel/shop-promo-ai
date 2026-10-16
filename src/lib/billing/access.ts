import "server-only";
import { assertCanAccessShop } from "@/lib/auth/guards";
import { HttpError } from "@/lib/http";
import type { SessionUser, Shop } from "@/lib/types";

/**
 * 결제·해지·요금제 변경은 "그 가게의 원장님 본인"만 할 수 있다.
 * (카드는 원장님 명의라서 매니저가 대신 등록·결제하지 않는다. 매니저는 수동 활성화만: manual.ts)
 *
 * assertCanAccessShop 이 가게가 있는지·주인인지 확인하고, 여기서 역할을 한 번 더 본다.
 * 화면이 보낸 shopId 는 믿지 않고 언제나 로그인한 사람과 가게 문서로 확인한다.
 */
export async function assertBillingOwner(user: SessionUser, shopId: string): Promise<Shop> {
  const shop = await assertCanAccessShop(user, shopId);
  if (user.role !== "owner" || shop.ownerUid !== user.uid) {
    throw new HttpError(403, "forbidden", "결제와 해지는 원장님 계정에서만 할 수 있어요.");
  }
  return shop;
}
