import "server-only";
import { cookies } from "next/headers";

/** 윈도우 프로그램(desktop/main.cjs)이 제 창의 사이트 화면에만 넣는 표시. 메뉴를 그릴지만 정하고 권한과는 관계없다 */
export const IN_STUDIO = "promo_studio";

export async function inStudio(): Promise<boolean> {
  return (await cookies()).get(IN_STUDIO)?.value === "1";
}
