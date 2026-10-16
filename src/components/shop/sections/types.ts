import type { ShopEditorData } from "@/lib/shop/editorData";
import type { ShopSection } from "@/lib/shop/schemas";

/** 모든 구역 컴포넌트가 받는 값 */
export interface SectionProps<S extends ShopSection> {
  shopId: string;
  /** 지금 저장된 값 (그 구역 몫) */
  saved: ShopEditorData[S];
  /** 저장이 끝나면 서버가 돌려준 가게 정보 전체를 넘긴다 */
  onSaved: (shop: ShopEditorData) => void;
  /** 저장 안 된 변경이 생기거나 없어지면 알린다 (탭의 점 표시, 페이지 떠날 때 경고) */
  onDirtyChange: (section: ShopSection, dirty: boolean) => void;
}
