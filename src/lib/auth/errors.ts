/**
 * Firebase Auth 오류 코드 → 원장님께 보여 줄 한국어 문장.
 * 화면(클라이언트)에서 쓴다.
 */
const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "이메일 또는 비밀번호가 맞지 않아요.",
  "auth/wrong-password": "이메일 또는 비밀번호가 맞지 않아요.",
  "auth/user-not-found": "이메일 또는 비밀번호가 맞지 않아요.",
  "auth/invalid-email": "이메일 주소 형식을 확인해 주세요.",
  "auth/missing-password": "비밀번호를 입력해 주세요.",
  "auth/email-already-in-use": "이미 가입된 이메일이에요. 로그인해 주세요.",
  "auth/weak-password": "비밀번호는 10자 이상, 영문과 숫자를 함께 넣어 주세요.",
  "auth/too-many-requests": "시도가 너무 많아요. 잠시 후 다시 해 주세요.",
  "auth/network-request-failed": "인터넷 연결을 확인해 주세요.",
  "auth/user-disabled": "사용이 중지된 계정이에요. 관리자에게 문의해 주세요.",
};

export function authErrorMessage(code: string | undefined | null): string {
  if (code && MESSAGES[code]) return MESSAGES[code];
  return "로그인 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
}

/** 알 수 없는 오류 객체에서 Firebase 오류 코드를 꺼낸다. */
export function authErrorCode(err: unknown): string | null {
  if (typeof err === "object" && err !== null && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  return null;
}
