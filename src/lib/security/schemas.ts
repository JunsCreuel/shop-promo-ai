import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "./password";
import { cleanSingleLine } from "./text";

/**
 * 로그인·계정 API 입력 검사 (zod). 화면과 서버가 같이 쓸 수 있다.
 */

/** 이메일: 정리(소문자·trim) 뒤 형식·길이 확인 */
export const emailSchema = z
  .string()
  .max(254)
  .transform((v) => cleanSingleLine(v).toLowerCase())
  .pipe(z.email());

/** 비밀번호: 정리하지 않는다 (사람이 넣은 그대로). 길이만 먼저 막고, 규칙은 passwordPolicyProblem 으로 */
export const passwordSchema = z.string().min(1).max(PASSWORD_MAX_LENGTH);

/** 이름: 1~50자 */
export const nameSchema = z
  .string()
  .max(100)
  .transform(cleanSingleLine)
  .pipe(z.string().min(1).max(50));

/** 휴대폰 번호: 비어 있어도 됨. 숫자·하이픈·공백·+ 만 */
export const phoneSchema = z
  .string()
  .max(40)
  .transform(cleanSingleLine)
  .pipe(z.string().max(20).regex(/^[0-9+\- ]*$/, "전화번호 형식"));

export const signupBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  phone: phoneSchema.default(""),
  consents: z.object({
    terms: z.literal(true),
    privacy: z.literal(true),
    marketing: z.boolean().default(false),
  }),
});
export type SignupBody = z.infer<typeof signupBodySchema>;

export const passwordResetBodySchema = z.object({ email: emailSchema });

export const changePasswordBodySchema = z.object({
  currentPassword: passwordSchema,
  newPassword: passwordSchema,
});

/** 탈퇴 확인 문구 */
export const DELETE_CONFIRM_TEXT = "탈퇴합니다";

export const deleteAccountBodySchema = z.object({
  password: passwordSchema,
  confirmText: z.literal(DELETE_CONFIRM_TEXT),
});
