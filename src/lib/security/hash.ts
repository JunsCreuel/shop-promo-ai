import "server-only";
import { createHash } from "node:crypto";

/** 글을 sha256 으로 바꾼다 (이메일·IP 를 그대로 저장하지 않으려고 쓴다). */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
