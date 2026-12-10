import { redirect } from "next/navigation";

/** 관리자 첫 화면 = 가게 관리 */
export default function AdminHome() {
  redirect("/admin/clients");
}
