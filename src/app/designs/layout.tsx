import type { ReactNode } from "react";
import { gatePage } from "@/lib/site/gate";

/** /designs 화면 묶음: 누가 여는지는 lib/site/areas.ts 표 한 곳 */
export default async function Layout({ children }: { children: ReactNode }) {
  await gatePage("trial");
  return children;
}
