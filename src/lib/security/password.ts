/**
 * 비밀번호 규칙 (순수 함수 — 화면과 서버가 같이 쓴다).
 *
 * - 10자 이상, 128자 이하
 * - 영문과 숫자를 모두 포함
 * - 이메일 주소(또는 @ 앞부분)와 같으면 안 됨
 *
 * 비밀번호는 Firebase Authentication 이 보관한다. 우리 코드는 저장·기록(log)·응답하지 않는다.
 * 이 파일은 검사만 한다.
 */

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/** 화면에 보여 줄 규칙 설명 */
export const PASSWORD_RULE_TEXT = "10자 이상, 영문과 숫자를 함께 넣어 주세요.";

/** 문제가 있으면 원장님께 보여 줄 문장, 괜찮으면 null */
export function passwordPolicyProblem(password: string, email?: string | null): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상으로 정해 주세요.`;
  if (password.length > PASSWORD_MAX_LENGTH) return `비밀번호는 ${PASSWORD_MAX_LENGTH}자 이하로 정해 주세요.`;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "비밀번호에 영문과 숫자를 함께 넣어 주세요.";
  if (email) {
    const lowerPassword = password.trim().toLowerCase();
    const lowerEmail = email.trim().toLowerCase();
    const localPart = lowerEmail.split("@")[0] ?? "";
    if (lowerPassword === lowerEmail || (localPart.length > 0 && lowerPassword === localPart)) {
      return "이메일 주소와 다른 비밀번호를 정해 주세요.";
    }
  }
  return null;
}
