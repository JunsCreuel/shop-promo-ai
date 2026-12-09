import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { LOGIN_PATH } from "@/lib/auth/constants";
import { areaOf, mayOpen, type Area } from "./areas";

/**
 * 화면 묶음의 layout 에서 부른다: 이 주소를 지금 사람이 열 수 있는지 (areas.ts 표).
 * 주소는 proxy.ts 가 넣어 준 x-pathname. 없으면 그 layout 이 정한 기본값(fallback)으로 본다.
 * 못 열면 로그인 안 한 사람은 로그인으로, 손님은 만들기 첫 화면으로.
 */
export async function gatePage(fallback: Area): Promise<void> {
  const path = (await headers()).get("x-pathname");
  const area = path ? areaOf(path) : fallback;
  if (area === "public") return;
  const user = await getSessionUser();
  if (mayOpen(area, user?.role)) return;
  if (!user) redirect(`${LOGIN_PATH}?next=${encodeURIComponent(path ?? "/create")}`);
  redirect("/create");
}
