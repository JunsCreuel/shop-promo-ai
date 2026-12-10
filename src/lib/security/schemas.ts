import { z } from "zod";

/**
 * 계정 API 입력 검사 (zod). 화면과 서버가 같이 쓸 수 있다.
 */

/** 탈퇴 확인 문구 */
export const DELETE_CONFIRM_TEXT = "탈퇴합니다";

export const deleteAccountBodySchema = z.object({
  confirmText: z.literal(DELETE_CONFIRM_TEXT),
});
