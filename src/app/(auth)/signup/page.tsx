import { redirect } from "next/navigation";

/** 회원가입은 구글 로그인으로 한다 (처음 오면 로그인 화면에서 약관 동의를 받고 바로 가입) */
export default function SignupPage() {
  redirect("/login");
}
