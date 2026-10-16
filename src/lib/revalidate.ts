import "server-only";
import { revalidatePath } from "next/cache";
import type { Shop } from "@/lib/types";

/**
 * 가게 정보·문구를 저장한 뒤 부른다. 손님용 페이지(/s/[slug])가 캐시되어 있어도 다음 요청부터 새로 그린다.
 * (mvp-spec: "페이지는 캐시해 두고, 사장님이 저장할 때만 해당 경로를 새로 만든다")
 * 주소를 바꿨다면 예전 주소도 넘겨 준다.
 */
export function revalidateShopPages(shop: Pick<Shop, "slug">, oldSlug?: string | null): void {
  if (shop.slug) revalidatePath(`/s/${shop.slug}`);
  if (oldSlug && oldSlug !== shop.slug) revalidatePath(`/s/${oldSlug}`);
  // 대시보드 위쪽(가게 이름·요금제 배지)도 새로
  revalidatePath("/dashboard", "layout");
}
