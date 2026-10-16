import { z } from "zod";
import { isoDateTimeSchema, userRoleSchema } from "./common";

/** users/{uid} — 로그인한 사람 한 명 */
export const appUserSchema = z.object({
  uid: z.string().min(1),
  role: userRoleSchema,
  name: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  createdAt: isoDateTimeSchema,
});
export type AppUser = z.infer<typeof appUserSchema>;

/** 서버가 확인한 "지금 로그인한 사람". users 문서와 같은 모양. */
export type SessionUser = AppUser;
