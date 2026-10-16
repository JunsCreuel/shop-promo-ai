/**
 * 공개 전 검사(P9, surface "landing")에 넘길 "공개될 문구" 목록 (순수 함수).
 *
 * 모듈 A 의 POST /api/ai/check 가 copy 없이 불리면 이 함수로 서버에 저장된 문구를 모은다.
 * 손님 페이지와 같은 규칙(resolvePublicCopy)을 쓰므로, 숨겨지는 칸("(확인 필요)" 짝, 모자란 블록)은 검사하지 않고
 * 공개 API(/api/landing/publish)가 확인하는 범위와 정확히 같다.
 */
import type { P9CopyItem } from "@/lib/ai/types";
import type { LandingContent, Shop } from "@/lib/types";
import { resolvePublicCopy } from "./publicCopy";
import { landingSlotsForShop } from "./view";

export function landingCheckCopy(
  shop: Pick<Shop, "templateId" | "menus" | "events">,
  landing: Pick<LandingContent, "slots"> | null,
  /** 한국 시간 오늘 "YYYY-MM-DD" (kstDate()) */
  today: string,
): P9CopyItem[] {
  const slotDefs = landingSlotsForShop(shop, today);
  return resolvePublicCopy(slotDefs, landing?.slots ?? {}).items.map(({ path, text, source }) => ({ path, text, source }));
}
